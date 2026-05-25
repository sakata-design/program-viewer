import { ENV } from "./env";

interface GroqMessage {
  role: "user" | "assistant" | "system";
  content: string;
}

interface GroqChatCompletionParams {
  messages: GroqMessage[];
  model?: string;
  temperature?: number;
  max_tokens?: number;
  stream?: boolean;
}

/**
 * Groq APIを使用してチャット補完を実行
 * Llama 3.1 8Bモデルを使用してAIメンター機能を提供
 */
export async function invokeGroqChat(
  params: GroqChatCompletionParams
): Promise<string> {
  const {
    messages,
    model = "llama-3.1-8b-instant",
    temperature = 0.7,
    max_tokens = 1024,
    stream = false,
  } = params;

  if (!ENV.groqApiKey) {
    throw new Error("GROQ_API_KEY is not configured");
  }

  const response = await fetch(
    "https://api.groq.com/openai/v1/chat/completions",
    {
      method: "POST",
      headers: {
        Authorization: `Bearer ${ENV.groqApiKey}`,
        "Content-Type": "application/json",
      },
      body: JSON.stringify({
        model,
        messages,
        temperature,
        max_tokens,
        stream,
      }),
    }
  );

  if (!response.ok) {
    const error = await response.json();
    throw new Error(
      `Groq API error: ${error.error?.message || "Unknown error"}`
    );
  }

  if (stream) {
    // ストリーミング応答の処理
    return handleStreamingResponse(response);
  }

  const data = await response.json();
  return data.choices[0]?.message?.content || "";
}

/**
 * ストリーミング応答を処理
 */
async function handleStreamingResponse(response: Response): Promise<string> {
  const reader = response.body?.getReader();
  if (!reader) {
    throw new Error("Response body is not readable");
  }

  let result = "";
  const decoder = new TextDecoder();

  try {
    while (true) {
      const { done, value } = await reader.read();
      if (done) break;

      const chunk = decoder.decode(value);
      const lines = chunk.split("\n");

      for (const line of lines) {
        if (line.startsWith("data: ")) {
          const data = line.slice(6);
          if (data === "[DONE]") continue;

          try {
            const parsed = JSON.parse(data);
            const content = parsed.choices[0]?.delta?.content;
            if (content) {
              result += content;
            }
          } catch {
            // パースエラーはスキップ
          }
        }
      }
    }
  } finally {
    reader.releaseLock();
  }

  return result;
}

/**
 * プログラムコンテキストに基づいたシステムプロンプトを生成
 */
export function generateMentorSystemPrompt(
  courseName: string,
  currentTopic: string
): string {
  return `あなたは優秀な教育メンターです。以下の学習コンテキストに基づいて、ユーザーの質問に丁寧かつ分かりやすく答えてください。

【学習コンテキスト】
- コース名: ${courseName}
- 現在のトピック: ${currentTopic}

【指示】
1. ユーザーの質問に対して、明確で分かりやすい説明を提供してください
2. 具体例やコード例を交えて説明してください
3. ユーザーが理解できるまで、段階的に説明してください
4. 関連する概念や応用例も紹介してください
5. 質問がコースの範囲外の場合は、丁寧に説明してください

回答は日本語で、Markdown形式で提供してください。`;
}
