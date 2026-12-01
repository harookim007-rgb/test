import { googleConfigured } from "./google";

export type ProviderId = "gmail" | "gcal" | "gchat" | "notion" | "slack";

export interface ProviderStatus {
  id: ProviderId;
  name: string;
  purpose: string;
  connected: boolean;
  env: string[];
}

export function integrationStatus(): ProviderStatus[] {
  const notion = Boolean(process.env.NOTION_TOKEN);
  const chat = Boolean(process.env.GOOGLE_CHAT_WEBHOOK_URL);
  const slack = Boolean(process.env.SLACK_BOT_TOKEN || process.env.SLACK_WEBHOOK_URL);
  const google = googleConfigured();
  return [
    { id: "gcal", name: "Google Calendar", purpose: "이번 주 일정", connected: google, env: ["GOOGLE_ACCESS_TOKEN", "GOOGLE_REFRESH_TOKEN", "GOOGLE_CLIENT_ID", "GOOGLE_CLIENT_SECRET", "GOOGLE_CALENDAR_ID"] },
    { id: "gmail", name: "Gmail", purpose: "라벨이 붙은 안 읽은 메일", connected: google, env: ["GOOGLE_ACCESS_TOKEN", "GMAIL_LABEL"] },
    { id: "gchat", name: "Google Chat", purpose: "체크인 알림", connected: chat, env: ["GOOGLE_CHAT_WEBHOOK_URL", "GOOGLE_CHAT_INBOUND_TOKEN"] },
    { id: "notion", name: "Notion", purpose: "이슈와 KPI 데이터베이스", connected: notion, env: ["NOTION_TOKEN", "NOTION_PARENT_PAGE_ID", "NOTION_KPIS_DATABASE_ID", "NOTION_KPI_READINGS_DATABASE_ID"] },
    { id: "slack", name: "Slack", purpose: "같은 알림을 슬랙으로", connected: slack, env: ["SLACK_WEBHOOK_URL", "SLACK_BOT_TOKEN"] },
  ];
}
