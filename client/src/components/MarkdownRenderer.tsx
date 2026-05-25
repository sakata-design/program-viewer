import React, { useState, useEffect, useRef, useCallback } from "react";
import { Course } from "@/../../shared/types";
import { resolveImageUrl } from "@/lib/github";
import {
  Check,
  Copy,
  ExternalLink,
  ChevronRight,
  Link as LinkIcon,
  Play,
  X,
  ZoomIn,
} from "lucide-react";

interface MarkdownRendererProps {
  content: string;
  course?: Course;
  currentPath?: string;
  onLinkClick?: (url: string) => void;
  isChat?: boolean;
}

const ImagePreview: React.FC<{
  src: string;
  alt: string;
  onClose: () => void;
}> = ({ src, alt, onClose }) => {
  // useRefでonCloseの最新値を保持し、イベントリスナーの再登録を防止
  const onCloseRef = useRef(onClose);
  onCloseRef.current = onClose;

  useEffect(() => {
    const handleEsc = (e: KeyboardEvent) => {
      if (e.key === "Escape") onCloseRef.current();
    };
    window.addEventListener("keydown", handleEsc);
    document.body.style.overflow = "hidden";
    return () => {
      window.removeEventListener("keydown", handleEsc);
      document.body.style.overflow = "";
    };
  }, []); // 依存配列を空にして一度だけ登録

  return (
    <div
      className="fixed inset-0 z-[100] flex items-center justify-center bg-black/90 backdrop-blur-sm animate-fade-in p-4 md:p-10"
      onClick={onClose}
    >
      <button
        onClick={onClose}
        className="absolute top-6 right-6 p-2 text-white/70 hover:text-white hover:bg-white/10 rounded-full transition-all z-10"
        aria-label="閉じる"
      >
        <X size={32} />
      </button>
      <div
        className="relative w-full h-full flex items-center justify-center"
        onClick={e => e.stopPropagation()}
      >
        <img
          src={src}
          alt={alt}
          className="max-w-full max-h-full object-contain rounded-lg shadow-2xl animate-zoom-in-95"
        />
        {alt && (
          <div className="absolute bottom-[-40px] left-0 right-0 text-center">
            <p className="text-white/80 text-sm font-medium">{alt}</p>
          </div>
        )}
      </div>
    </div>
  );
};

const YouTubeEmbed: React.FC<{ videoId: string }> = ({ videoId }) => {
  const thumbnailUrl = `https://i.ytimg.com/vi/${videoId}/hqdefault.jpg`;
  const videoUrl = `https://www.youtube.com/watch?v=${videoId}`;

  return (
    <div className="my-8 w-full max-w-2xl mx-auto">
      <a
        href={videoUrl}
        target="_blank"
        rel="noopener noreferrer"
        className="block relative w-full aspect-video rounded-xl overflow-hidden shadow-lg border border-gray-200 dark:border-gray-700 bg-black group"
        title="YouTubeで動画を再生"
      >
        <img
          src={thumbnailUrl}
          alt="YouTube Video Thumbnail"
          className="w-full h-full object-cover opacity-80 group-hover:opacity-100 transition-opacity duration-300"
          loading="lazy"
          onError={e => {
            const target = e.currentTarget;
            // Fallback to default quality if maxresdefault is not available
            if (target.src.includes("maxresdefault")) {
              target.src = target.src.replace("maxresdefault", "hqdefault");
            }
          }}
        />
        <div className="absolute inset-0 flex items-center justify-center">
          <div className="w-14 h-14 md:w-16 md:h-16 bg-red-600/90 rounded-full flex items-center justify-center shadow-xl group-hover:bg-red-600 group-hover:scale-110 transition-all duration-300">
            <Play size={24} className="text-white fill-white ml-1" />
          </div>
        </div>
        <div className="absolute bottom-3 right-3 bg-black/60 backdrop-blur-md text-white text-xs px-3 py-1.5 rounded-full flex items-center gap-1.5 border border-white/10 group-hover:bg-black/80 transition-colors">
          <span className="font-medium">YouTubeで見る</span>
          <ExternalLink size={12} />
        </div>
      </a>
    </div>
  );
};

const LinkCard: React.FC<{
  text: string;
  url: string;
  onLinkClick?: (url: string) => void;
}> = ({ text, url, onLinkClick }) => {
  let domain = "";
  try {
    domain = new URL(url).hostname;
  } catch (e) {
    domain = url;
  }

  const isExternal = url.startsWith("http") || url.startsWith("mailto:");

  return (
    <a
      href={url}
      target={isExternal ? "_blank" : undefined}
      rel={isExternal ? "noopener noreferrer" : undefined}
      onClick={e => {
        if (!isExternal && onLinkClick) {
          e.preventDefault();
          onLinkClick(url);
        }
      }}
      className="my-6 p-4 flex items-center gap-4 border border-gray-300 dark:border-gray-700 rounded-xl hover:bg-gray-50 dark:hover:bg-gray-800/50 hover:border-blue-400 dark:hover:border-blue-700 transition-all group no-underline bg-white dark:bg-gray-800/30"
    >
      <div className="p-3 bg-gray-100 dark:bg-gray-800 rounded-lg text-gray-500 dark:text-gray-400 group-hover:text-blue-500 dark:group-hover:text-blue-400 transition-colors flex-shrink-0">
        <LinkIcon size={24} />
      </div>
      <div className="flex-1 min-w-0">
        <div className="text-base font-bold text-gray-800 dark:text-gray-200 truncate group-hover:text-blue-600 dark:group-hover:text-blue-400 transition-colors mb-0.5">
          {text}
        </div>
        <div className="text-xs text-gray-400 dark:text-gray-500 truncate flex items-center gap-1">
          <ExternalLink size={10} />
          {domain}
        </div>
      </div>
    </a>
  );
};

const CodeBlock: React.FC<{ language: string; code: string }> = ({
  language,
  code,
}) => {
  const [isCopied, setIsCopied] = useState(false);

  const handleCopy = async () => {
    try {
      await navigator.clipboard.writeText(code);
      setIsCopied(true);
      setTimeout(() => setIsCopied(false), 2000);
    } catch (err) {
      console.error("Failed to copy text: ", err);
    }
  };

  return (
    <div className="my-6 rounded-lg overflow-hidden bg-gray-900 shadow-md border border-gray-700 font-sans">
      <div className="flex items-center justify-between px-4 py-2 bg-gray-800 border-b border-gray-700">
        <span className="text-xs text-gray-400 font-bold uppercase tracking-wider select-none">
          {language || "TEXT"}
        </span>
        <button
          onClick={handleCopy}
          className="flex items-center gap-1.5 text-xs text-gray-400 hover:text-white transition-colors p-1 rounded hover:bg-gray-700"
          title="コードをコピー"
        >
          {isCopied ? (
            <>
              <Check size={14} className="text-green-400" />
              <span className="text-green-400">Copied!</span>
            </>
          ) : (
            <>
              <Copy size={14} />
              <span>Copy</span>
            </>
          )}
        </button>
      </div>
      <div className="p-4 overflow-x-auto">
        <pre className="text-gray-100 text-sm font-mono leading-relaxed">
          <code>{code}</code>
        </pre>
      </div>
    </div>
  );
};

const Table: React.FC<{
  lines: string[];
  parseInline: (text: string) => React.ReactNode;
}> = ({ lines, parseInline }) => {
  if (lines.length < 2) return null;

  const parseRow = (row: string) => {
    return row
      .replace(/^\||\|$/g, "")
      .split("|")
      .map(cell => cell.trim());
  };

  const headers = parseRow(lines[0]);
  const alignments = parseRow(lines[1]).map(align => {
    if (align.startsWith(":") && align.endsWith(":")) return "center";
    if (align.endsWith(":")) return "right";
    return "left";
  });
  const bodyRows = lines.slice(2).map(parseRow);

  return (
    <div className="my-6 overflow-x-auto rounded-lg border border-gray-300 dark:border-gray-600 shadow-sm">
      <table className="min-w-full divide-y divide-gray-200 dark:divide-gray-600 bg-white dark:bg-gray-800 text-sm">
        <thead className="bg-gray-50 dark:bg-gray-900/50">
          <tr>
            {headers.map((header, i) => (
              <th
                key={i}
                className="px-3 py-2 font-semibold text-gray-900 dark:text-gray-100 uppercase tracking-wider text-xs border-b border-gray-200 dark:border-gray-600"
                style={{
                  textAlign: (alignments[i] ||
                    "left") as React.CSSProperties["textAlign"],
                }}
              >
                {parseInline(header)}
              </th>
            ))}
          </tr>
        </thead>
        <tbody className="divide-y divide-gray-200 dark:divide-gray-600">
          {bodyRows.map((row, i) => (
            <tr
              key={i}
              className="hover:bg-gray-50 dark:hover:bg-gray-700/50 transition-colors"
            >
              {row.map((cell, j) => (
                <td
                  key={j}
                  className="px-3 py-2 text-gray-700 dark:text-gray-300 whitespace-pre-wrap"
                  style={{
                    textAlign: (alignments[j] ||
                      "left") as React.CSSProperties["textAlign"],
                  }}
                >
                  {parseInline(cell)}
                </td>
              ))}
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
};

export default function MarkdownRenderer({
  content,
  course,
  currentPath,
  onLinkClick,
  isChat,
}: MarkdownRendererProps) {
  const [isCopied, setIsCopied] = useState(false);
  const [previewImage, setPreviewImage] = useState<{
    src: string;
    alt: string;
  } | null>(null);

  // onLinkClickの参照を安定化してメモリリークを防止
  const onLinkClickRef = useRef(onLinkClick);
  onLinkClickRef.current = onLinkClick;

  const handleCopyMarkdown = useCallback(async () => {
    try {
      await navigator.clipboard.writeText(content);
      setIsCopied(true);
      setTimeout(() => setIsCopied(false), 2000);
    } catch (err) {
      console.error("Failed to copy markdown:", err);
    }
  }, [content]);

  const normalizeTrailingUrlPunctuation = useCallback((rawUrl: string) => {
    let url = rawUrl;
    let trailing = "";

    while (url.length > 0) {
      const lastChar = url[url.length - 1];
      const shouldStrip =
        lastChar === ">" ||
        lastChar === "." ||
        lastChar === "," ||
        lastChar === "!" ||
        lastChar === "?" ||
        lastChar === ";" ||
        lastChar === ":" ||
        (lastChar === ")" &&
          (url.match(/\(/g)?.length || 0) < (url.match(/\)/g)?.length || 0)) ||
        (lastChar === "]" &&
          (url.match(/\[/g)?.length || 0) < (url.match(/\]/g)?.length || 0));

      if (!shouldStrip) break;

      trailing = lastChar + trailing;
      url = url.slice(0, -1);
    }

    return { url, trailing };
  }, []);

  // parseInline関数をメモ化して不要な再生成を防止
  const parseInline = useCallback(
    (text: string): React.ReactNode => {
      const parts = text.split(
        /(!\[.*?\]\(.*?\)|\[.*?\]\(.*?\)|<https?:\/\/[^>\s]+>|`.*?`|\*\*.*?\*\*)/g
      );

      return parts.map((part, i) => {
        const imgMatch = part.match(/^!\[(.*?)\]\((.*?)\)$/);
        if (imgMatch) {
          const alt = imgMatch[1];
          const url = imgMatch[2];
          const fullUrl = course
            ? resolveImageUrl(course, url, currentPath)
            : url;

          return (
            <span key={i} className="block my-4">
              <div className="relative group/img cursor-zoom-in inline-block max-w-full">
                <img
                  src={fullUrl}
                  alt={alt}
                  onClick={() => setPreviewImage({ src: fullUrl, alt })}
                  className="rounded-lg shadow-sm border border-gray-200 dark:border-gray-600 max-w-full mx-auto transition-transform hover:scale-[1.01]"
                  loading="lazy"
                />
                <div className="absolute top-2 right-2 p-1.5 bg-black/50 backdrop-blur-md rounded-lg text-white opacity-0 group-hover/img:opacity-100 transition-opacity pointer-events-none">
                  <ZoomIn size={16} />
                </div>
              </div>
              {alt && (
                <span className="block text-center text-sm text-gray-500 dark:text-gray-400 mt-2">
                  {alt}
                </span>
              )}
            </span>
          );
        }

        const linkMatch = part.match(/^\[(.*?)\]\((.*?)\)$/);
        if (linkMatch) {
          const linkText = linkMatch[1];
          const url = linkMatch[2];
          const isExternal =
            url.startsWith("http") || url.startsWith("mailto:");
          return (
            <a
              key={i}
              href={url}
              target={isExternal ? "_blank" : undefined}
              rel={isExternal ? "noopener noreferrer" : undefined}
              onClick={e => {
                if (!isExternal && onLinkClickRef.current) {
                  e.preventDefault();
                  onLinkClickRef.current(url);
                }
              }}
              className="text-blue-600 dark:text-blue-400 hover:text-blue-800 dark:hover:text-blue-300 hover:underline inline-flex items-center gap-0.5 break-all cursor-pointer"
            >
              {linkText}
              {isExternal && (
                <ExternalLink size={12} className="inline opacity-70" />
              )}
            </a>
          );
        }

        const autoLinkMatch = part.match(/^<(https?:\/\/[^>\s]+)>$/);
        if (autoLinkMatch) {
          const url = autoLinkMatch[1];
          return (
            <a
              key={i}
              href={url}
              target="_blank"
              rel="noopener noreferrer"
              className="text-blue-600 dark:text-blue-400 hover:text-blue-800 dark:hover:text-blue-300 hover:underline inline-flex items-center gap-0.5 break-all"
            >
              {url}
            </a>
          );
        }

        if (part.startsWith("`") && part.endsWith("`")) {
          return (
            <code
              key={i}
              className="bg-gray-100 dark:bg-gray-800 text-red-600 dark:text-red-400 px-1.5 py-0.5 rounded text-sm font-mono mx-0.5 break-all border border-gray-200 dark:border-gray-700"
            >
              {part.slice(1, -1)}
            </code>
          );
        }

        if (part.startsWith("**") && part.endsWith("**")) {
          return (
            <strong key={i} className="font-bold text-gray-900 dark:text-white">
              {part.slice(2, -2)}
            </strong>
          );
        }

        if (typeof part === "string" && part.trim() !== "") {
          const urlRegex = /(https?:\/\/[^\s<]+)/g;
          const urlParts = part.split(urlRegex);
          if (urlParts.length > 1) {
            return urlParts.map((subPart, j) => {
              if (subPart.match(/^https?:\/\//)) {
                const { url, trailing } =
                  normalizeTrailingUrlPunctuation(subPart);
                if (!url) return subPart;

                return (
                  <React.Fragment key={`${i}-${j}`}>
                    <a
                      href={url}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="text-blue-600 dark:text-blue-400 hover:text-blue-800 dark:hover:text-blue-300 hover:underline inline-flex items-center gap-0.5 break-all"
                    >
                      {url}
                    </a>
                    {trailing}
                  </React.Fragment>
                );
              }
              return subPart;
            });
          }
        }

        return part;
      });
    },
    [course, currentPath, normalizeTrailingUrlPunctuation]
  ); // onLinkClickはrefで管理するため依存配列から除外

  const renderBlock = (text: string, blockId: string | number) => {
    const lines = text.split("\n");
    const nodes: React.ReactNode[] = [];
    let i = 0;

    while (i < lines.length) {
      const line = lines[i];
      const trimmedLine = line.trim();

      if (!trimmedLine) {
        i++;
        continue;
      }

      // Code Block
      if (trimmedLine.startsWith("```")) {
        const lang = trimmedLine.replace(/^```/, "").trim();
        const codeLines = [];
        i++;
        while (i < lines.length && !lines[i].trim().startsWith("```")) {
          codeLines.push(lines[i]);
          i++;
        }
        i++;
        nodes.push(
          <CodeBlock
            key={`${blockId}-code-${i}`}
            language={lang}
            code={codeLines.join("\n")}
          />
        );
        continue;
      }

      // Details
      if (trimmedLine.startsWith("<details>")) {
        const detailsLines = [];
        let depth = 1;
        i++;

        while (i < lines.length) {
          const l = lines[i];
          const t = l.trim();
          if (t.startsWith("<details>")) depth++;
          else if (t.startsWith("</details>")) depth--;

          if (depth === 0) {
            i++;
            break;
          }
          detailsLines.push(l);
          i++;
        }

        let summaryText = "詳細";
        const contentLines = [...detailsLines];
        let summaryIndex = -1;

        for (let j = 0; j < contentLines.length; j++) {
          if (contentLines[j].trim().startsWith("<summary>")) {
            summaryIndex = j;
            break;
          }
        }

        if (summaryIndex !== -1) {
          const rawSum = contentLines[summaryIndex];
          const match = rawSum.match(/<summary>(.*?)<\/summary>/);
          if (match) {
            summaryText = match[1];
          } else {
            summaryText = rawSum
              .replace("<summary>", "")
              .replace("</summary>", "");
          }
          contentLines.splice(summaryIndex, 1);
        }

        const innerContent = contentLines.join("\n");

        nodes.push(
          <details
            key={`${blockId}-details-${i}`}
            className="my-6 group bg-gray-50 dark:bg-gray-800/50 rounded-lg border border-gray-300 dark:border-gray-700 overflow-hidden"
          >
            <summary className="cursor-pointer p-3 font-semibold text-gray-700 dark:text-gray-200 hover:bg-gray-100 dark:hover:bg-gray-700/50 transition-colors list-none flex items-center gap-2 select-none outline-none focus:bg-gray-100 dark:focus:bg-gray-700 [&::-webkit-details-marker]:hidden">
              <ChevronRight
                size={18}
                className="transform group-open:rotate-90 transition-transform text-gray-400"
              />
              {parseInline(summaryText)}
            </summary>
            <div className="p-4 border-t border-gray-200 dark:border-gray-700 bg-white dark:bg-gray-900 text-gray-700 dark:text-gray-300">
              {renderBlock(innerContent, `${blockId}-details-inner-${i}`)}
            </div>
          </details>
        );
        continue;
      }

      // Horizontal Rule
      if (/^ ?(\*|-|_){3,} ?$/.test(trimmedLine)) {
        nodes.push(
          <hr
            key={`${blockId}-${i}`}
            className="my-8 border-t border-gray-200 dark:border-gray-600"
          />
        );
        i++;
        continue;
      }

      // Headers
      if (line.startsWith("#")) {
        const level = line.match(/^#+/)?.[0].length || 0;
        const headerText = line.replace(/^#+\s*/, "");

        if (level === 1)
          nodes.push(
            <h1
              key={`${blockId}-${i}`}
              className="text-3xl font-bold text-gray-900 dark:text-gray-100 mt-10 mb-6 pb-2 border-b border-gray-200 dark:border-gray-700"
            >
              {parseInline(headerText)}
            </h1>
          );
        else if (level === 2)
          nodes.push(
            <h2
              key={`${blockId}-${i}`}
              className="text-2xl font-bold text-gray-800 dark:text-gray-200 mt-8 mb-4"
            >
              {parseInline(headerText)}
            </h2>
          );
        else if (level === 3)
          nodes.push(
            <h3
              key={`${blockId}-${i}`}
              className="text-xl font-bold text-gray-800 dark:text-gray-200 mt-6 mb-3 flex items-center before:content-[''] before:w-1 before:h-6 before:bg-blue-500 before:mr-2 before:rounded-full"
            >
              {parseInline(headerText)}
            </h3>
          );
        else
          nodes.push(
            <h4
              key={`${blockId}-${i}`}
              className="text-lg font-bold text-gray-800 dark:text-gray-200 mt-4 mb-2"
            >
              {parseInline(headerText)}
            </h4>
          );
        i++;
        continue;
      }

      // Blockquote
      if (line.startsWith("> ")) {
        const quoteLines = [];
        while (i < lines.length && lines[i].startsWith("> ")) {
          quoteLines.push(lines[i].replace(/^> /, ""));
          i++;
        }
        nodes.push(
          <blockquote
            key={`${blockId}-${i}`}
            className="my-6 pl-4 py-2 border-l-4 border-gray-300 dark:border-gray-500 italic text-gray-600 dark:text-gray-400 bg-gray-50 dark:bg-gray-800/50 pr-2 rounded-r"
          >
            {quoteLines.map((l, idx) => (
              <div key={idx} className={idx > 0 ? "mt-1" : ""}>
                {parseInline(l)}
              </div>
            ))}
          </blockquote>
        );
        continue;
      }

      // Unordered List / Task List (supports nested lists)
      if (/^( *)[-*] /.test(line)) {
        interface ListNode {
          content: string;
          children: ListNode[];
        }

        // Collect all list lines with their indent levels
        const rawItems: { indent: number; content: string }[] = [];
        while (i < lines.length && /^( *)[-*] /.test(lines[i])) {
          const match = lines[i].match(/^( *)[-*] (.*)/)!;
          rawItems.push({ indent: match[1].length, content: match[2] });
          i++;
        }

        // Build nested tree from flat indent list
        const buildListTree = (
          items: { indent: number; content: string }[]
        ): ListNode[] => {
          const root: ListNode[] = [];
          const stack: { indent: number; node: ListNode }[] = [];

          for (const { indent, content } of items) {
            const node: ListNode = { content, children: [] };

            while (
              stack.length > 0 &&
              stack[stack.length - 1].indent >= indent
            ) {
              stack.pop();
            }

            if (stack.length === 0) {
              root.push(node);
            } else {
              stack[stack.length - 1].node.children.push(node);
            }

            stack.push({ indent, node });
          }

          return root;
        };

        const tree = buildListTree(rawItems);
        const isTaskList =
          tree.length > 0 && /^\[( |x)\] /.test(tree[0].content);

        if (isTaskList) {
          // Render task list (flat, same as before)
          const flatItems = rawItems.map(r => r.content);
          nodes.push(
            <ul
              key={`${blockId}-${i}`}
              className="list-none pl-1 my-4 space-y-2 text-gray-700 dark:text-gray-300"
            >
              {flatItems.map((item, idx) => {
                const taskMatch = item.match(/^\[([ x])\] (.*)/);
                const isChecked = taskMatch ? taskMatch[1] === "x" : false;
                const taskContent = taskMatch ? taskMatch[2] : item;

                return (
                  <li key={idx} className="flex items-start gap-3 leading-7">
                    <input
                      type="checkbox"
                      checked={isChecked}
                      readOnly
                      className="mt-1.5 h-4 w-4 rounded border-gray-300 text-blue-600 focus:ring-blue-500 dark:border-gray-600 dark:bg-gray-700 dark:ring-offset-gray-800 pointer-events-none flex-shrink-0"
                    />
                    <div
                      className={
                        isChecked
                          ? "text-gray-500 dark:text-gray-500 line-through"
                          : ""
                      }
                    >
                      {parseInline(taskContent)}
                    </div>
                  </li>
                );
              })}
            </ul>
          );
        } else {
          // Render nested list recursively
          const renderListNodes = (
            items: ListNode[],
            keyPrefix: string,
            isRoot: boolean
          ): React.ReactElement => (
            <ul
              className={`list-disc list-outside ml-6 ${isRoot ? "my-4" : "mt-1"} space-y-1 text-gray-700 dark:text-gray-300`}
            >
              {items.map((item, idx) => (
                <li key={`${keyPrefix}-${idx}`} className="pl-1 leading-7">
                  {parseInline(item.content)}
                  {item.children.length > 0 &&
                    renderListNodes(
                      item.children,
                      `${keyPrefix}-${idx}`,
                      false
                    )}
                </li>
              ))}
            </ul>
          );

          nodes.push(
            <React.Fragment key={`${blockId}-${i}`}>
              {renderListNodes(tree, `${blockId}-${i}`, true)}
            </React.Fragment>
          );
        }
        continue;
      }

      // Ordered List
      if (/^\d+\. /.test(trimmedLine)) {
        const listItems = [];
        while (i < lines.length && /^\d+\. /.test(lines[i].trim())) {
          listItems.push(lines[i].trim().replace(/^\d+\. /, ""));
          i++;
        }
        nodes.push(
          <ol
            key={`${blockId}-ol-${i}`}
            className="list-decimal list-outside ml-6 my-4 space-y-1 text-gray-700 dark:text-gray-300"
          >
            {listItems.map((item, idx) => (
              <li key={idx} className="pl-1 leading-7">
                {parseInline(item)}
              </li>
            ))}
          </ol>
        );
        continue;
      }

      // Table
      if (trimmedLine.startsWith("|")) {
        const tableLines = [];
        while (i < lines.length && lines[i].trim().startsWith("|")) {
          tableLines.push(lines[i]);
          i++;
        }
        nodes.push(
          <Table
            key={`${blockId}-${i}`}
            lines={tableLines}
            parseInline={parseInline}
          />
        );
        continue;
      }

      // YouTube
      const youtubeMatch = trimmedLine.match(
        /^https?:\/\/(www\.)?(youtube\.com\/watch\?v=|youtu\.be\/)([\w-]{11})(&\S*)?$/
      );
      if (youtubeMatch) {
        const videoId = youtubeMatch[3];
        nodes.push(
          <YouTubeEmbed key={`${blockId}-youtube-${i}`} videoId={videoId} />
        );
        i++;
        continue;
      }

      // Link Card
      const linkCardMatch = trimmedLine.match(
        /^\[(.*?)\]\((https?:\/\/.*?)\)$/
      );
      if (linkCardMatch) {
        const linkText = linkCardMatch[1];
        const url = linkCardMatch[2];
        nodes.push(
          <LinkCard
            key={`${blockId}-linkcard-${i}`}
            text={linkText}
            url={url}
            onLinkClick={onLinkClickRef.current}
          />
        );
        i++;
        continue;
      }

      // Default Paragraph
      const pLines = [];
      while (
        i < lines.length &&
        lines[i].trim() !== "" &&
        !lines[i].trim().startsWith("```") &&
        !lines[i].trim().startsWith("<details>") &&
        !lines[i].startsWith("#") &&
        !lines[i].startsWith("> ") &&
        !lines[i].trim().startsWith("|") &&
        !/^ ?[-*] /.test(lines[i]) &&
        !/^\d+\. /.test(lines[i].trim()) &&
        !/^ ?(\*|-|_){3,} ?$/.test(lines[i]) &&
        !lines[i]
          .trim()
          .match(
            /^https?:\/\/(www\.)?(youtube\.com\/watch\?v=|youtu\.be\/)([\w-]{11})(&\S*)?$/
          ) &&
        !lines[i].trim().match(/^\[(.*?)\]\((https?:\/\/.*?)\)$/)
      ) {
        pLines.push(lines[i]);
        i++;
      }

      if (pLines.length > 0) {
        nodes.push(
          <p
            key={`${blockId}-${i}`}
            className="text-gray-700 dark:text-gray-300 leading-7 mb-4 whitespace-pre-wrap"
          >
            {pLines.map((l, idx) => (
              <React.Fragment key={idx}>
                {parseInline(l)}
                {idx < pLines.length - 1 && <br />}
              </React.Fragment>
            ))}
          </p>
        );
      } else {
        i++;
      }
    }
    return nodes;
  };

  if (isChat) {
    return (
      <div className="prose prose-sm prose-blue max-w-none w-full">
        {renderBlock(content, 0)}
        {previewImage && (
          <ImagePreview
            src={previewImage.src}
            alt={previewImage.alt}
            onClose={() => setPreviewImage(null)}
          />
        )}
      </div>
    );
  }

  return (
    <div className="relative w-full bg-white dark:bg-gray-800 rounded-xl shadow border border-gray-300 dark:border-gray-700 transition-colors overflow-hidden">
      <div className="absolute top-3 right-3 z-10 md:top-6 md:right-6">
        <button
          onClick={handleCopyMarkdown}
          className="flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-gray-100 dark:bg-gray-700 text-gray-500 dark:text-gray-400 hover:bg-gray-200 dark:hover:bg-gray-600 transition-colors text-xs font-medium border border-gray-200 dark:border-gray-600"
          title="Markdownをコピー"
        >
          {isCopied ? (
            <>
              <Check size={14} className="text-green-500" />
              <span className="text-green-600 dark:text-green-400">Copied</span>
            </>
          ) : (
            <>
              <Copy size={14} />
              <span>Markdown</span>
            </>
          )}
        </button>
      </div>
      <div className="prose prose-blue max-w-none w-full p-6 md:p-12">
        {renderBlock(content, 0)}
      </div>

      {previewImage && (
        <ImagePreview
          src={previewImage.src}
          alt={previewImage.alt}
          onClose={() => setPreviewImage(null)}
        />
      )}
    </div>
  );
}
