import type { CommentIntent, Priority, Status } from "./types";

export const STATUSES: Status[] = ["backlog", "todo", "in_progress", "in_review", "done", "canceled"];

export const STATUS_META: Record<Status, { en: string; ko: string; tone: string }> = {
  backlog: { en: "Backlog", ko: "백로그", tone: "slate" },
  todo: { en: "Todo", ko: "할 일", tone: "blue" },
  in_progress: { en: "In Progress", ko: "진행 중", tone: "amber" },
  in_review: { en: "In Review", ko: "검토", tone: "violet" },
  done: { en: "Done", ko: "완료", tone: "green" },
  canceled: { en: "Canceled", ko: "취소", tone: "gray" },
};

export const PRIORITIES: Priority[] = ["urgent", "high", "medium", "low"];

export const PRIORITY_META: Record<Priority, { en: string; ko: string }> = {
  urgent: { en: "Urgent", ko: "긴급" },
  high: { en: "High", ko: "높음" },
  medium: { en: "Medium", ko: "보통" },
  low: { en: "Low", ko: "낮음" },
};

export const PRIORITY_RANK: Record<Priority, number> = { urgent: 0, high: 1, medium: 2, low: 3 };

export const INTENT_META: Record<CommentIntent, { en: string; ko: string; mark: string }> = {
  note: { en: "Note", ko: "메모", mark: "📝" },
  start: { en: "Start", ko: "시작", mark: "▶️" },
  update: { en: "Update", ko: "업데이트", mark: "💬" },
  ask: { en: "Ask", ko: "질문", mark: "❓" },
  done: { en: "Done", ko: "완료", mark: "✅" },
  handback: { en: "Handback", ko: "반납", mark: "↩️" },
  claim: { en: "Claim", ko: "맡음", mark: "📌" },
};

export const STALE_MS = 24 * 60 * 60 * 1000;

export function uid(prefix: string): string {
  return `${prefix}_${Date.now().toString(36)}_${Math.random().toString(36).slice(2, 8)}`;
}
