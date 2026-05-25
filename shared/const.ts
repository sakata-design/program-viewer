import { Course, Track } from "./types";
import {
  Smartphone,
  Monitor,
  Coffee,
  TestTube,
  GitBranch,
  Briefcase,
  Brain,
} from "lucide-react";

export const COOKIE_NAME = "app_session_id";
export const ONE_YEAR_MS = 1000 * 60 * 60 * 24 * 365;
export const AXIOS_TIMEOUT_MS = 30_000;
export const UNAUTHED_ERR_MSG = "Please login (10001)";
export const NOT_ADMIN_ERR_MSG = "You do not have required permission (10002)";
export const FOUNDATION_TRACK_ID = "foundation-track";

export const COURSES: Course[] = [
  {
    id: "ai",
    title: "AIと問いから始める学び方",
    icon: "brain",
    color: "#0ea5e9",
    desc: "課題分解 / 仮説検証 / 設計力",
    owner: "sakata-design",
    repo: "ai-curriculum",
    branch: "main",
  },
  {
    id: "git",
    title: "Git / GitHub",
    icon: "git",
    color: "#f97316",
    desc: "バージョン管理 / ブランチ戦略 / チーム開発",
    owner: "sakata-design",
    repo: "git-curriculum",
    branch: "main",
  },
  {
    id: "android",
    title: "Android開発",
    icon: "phone",
    color: "#22c55e",
    desc: "Kotlin / Jetpack Compose",
    owner: "sakata-design",
    repo: "android-curriculum",
    branch: "main",
  },
  {
    id: "java",
    title: "Java Web開発",
    icon: "coffee",
    color: "#ef4444",
    desc: "Spring Boot / JPA / REST API",
    owner: "sakata-design",
    repo: "java-curriculum",
    branch: "main",
  },
  {
    id: "test",
    title: "テスト基礎",
    icon: "test",
    color: "#a855f7",
    desc: "品質の見方 / テスト実施 / テスト設計",
    owner: "sakata-design",
    repo: "test-curriculum",
    branch: "main",
  },
];

export const TRACKS: Track[] = [
  {
    id: FOUNDATION_TRACK_ID,
    title: "共通基礎コース",
    description:
      "AIで学び方を整え、Git/GitHubで提出運用を身につけ、テスト基礎で品質の見方とテストの流れを学びます。",
    icon: "briefcase",
    color: "#0f766e",
    courseIds: ["ai", "git", "test"],
  },
];

export const getIconComponent = (iconName: string) => {
  switch (iconName) {
    case "brain":
      return Brain;
    case "phone":
      return Smartphone;
    case "monitor":
      return Monitor;
    case "coffee":
      return Coffee;
    case "test":
      return TestTube;
    case "git":
      return GitBranch;
    case "briefcase":
      return Briefcase;
    default:
      return Monitor;
  }
};

export function getLoginUrl() {
  const portalUrl = import.meta.env.VITE_OAUTH_PORTAL_URL || "";
  const appId = import.meta.env.VITE_APP_ID || "";
  const redirectUri = `${window.location.origin}/`;

  const params = new URLSearchParams({
    client_id: appId,
    redirect_uri: redirectUri,
    response_type: "code",
    scope: "openid profile email",
  });

  return `${portalUrl}?${params.toString()}`;
}
