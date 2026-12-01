export interface CalendarEvent {
  id: string;
  title: string;
  start: string;
  end: string;
  preview?: boolean;
}

export interface MailThread {
  id: string;
  subject: string;
  from: string;
  snippet: string;
  preview?: boolean;
}

const PREVIEW_EVENTS: CalendarEvent[] = [
  { id: "preview-1", title: "예시 · 주간 운영 회의", start: "2026-12-02T10:00:00+09:00", end: "2026-12-02T10:30:00+09:00", preview: true },
  { id: "preview-2", title: "예시 · 개강 점검", start: "2026-12-04T16:00:00+09:00", end: "2026-12-04T16:30:00+09:00", preview: true },
];

const PREVIEW_MAIL: MailThread[] = [
  { id: "preview-mail-1", subject: "예시 · 문의 스레드", from: "학부모", snippet: "연결 전 미리보기예요. 실제 메일은 가져오지 않아요.", preview: true },
];

export function googleConfigured(): boolean {
  return Boolean(process.env.GOOGLE_ACCESS_TOKEN || (process.env.GOOGLE_REFRESH_TOKEN && process.env.GOOGLE_CLIENT_ID && process.env.GOOGLE_CLIENT_SECRET));
}

export async function googleAccessToken(): Promise<string | null> {
  if (process.env.GOOGLE_ACCESS_TOKEN) return process.env.GOOGLE_ACCESS_TOKEN;
  const refresh = process.env.GOOGLE_REFRESH_TOKEN;
  const clientId = process.env.GOOGLE_CLIENT_ID;
  const clientSecret = process.env.GOOGLE_CLIENT_SECRET;
  if (!refresh || !clientId || !clientSecret) return null;
  const res = await fetch("https://oauth2.googleapis.com/token", {
    method: "POST",
    headers: { "Content-Type": "application/x-www-form-urlencoded" },
    body: new URLSearchParams({
      client_id: clientId,
      client_secret: clientSecret,
      refresh_token: refresh,
      grant_type: "refresh_token",
    }),
  });
  if (!res.ok) return null;
  const data = (await res.json()) as { access_token?: string };
  return data.access_token ?? null;
}

export async function weekEvents(): Promise<{ connected: boolean; preview: boolean; events: CalendarEvent[]; error?: string }> {
  const token = await googleAccessToken();
  const calendarId = process.env.GOOGLE_CALENDAR_ID || "primary";
  if (!token) return { connected: false, preview: true, events: PREVIEW_EVENTS };
  const start = new Date();
  const end = new Date(start.getTime() + 7 * 86400000);
  const url = new URL(`https://www.googleapis.com/calendar/v3/calendars/${encodeURIComponent(calendarId)}/events`);
  url.searchParams.set("timeMin", start.toISOString());
  url.searchParams.set("timeMax", end.toISOString());
  url.searchParams.set("singleEvents", "true");
  url.searchParams.set("orderBy", "startTime");
  url.searchParams.set("maxResults", "8");
  const res = await fetch(url, { headers: { Authorization: `Bearer ${token}` } });
  if (!res.ok) return { connected: false, preview: false, events: [], error: "캘린더를 읽지 못했어요." };
  const data = (await res.json()) as { items?: { id: string; summary?: string; start?: { dateTime?: string; date?: string }; end?: { dateTime?: string; date?: string } }[] };
  const events = (data.items ?? []).map((item) => ({
    id: item.id,
    title: item.summary || "제목 없음",
    start: item.start?.dateTime || item.start?.date || "",
    end: item.end?.dateTime || item.end?.date || "",
  }));
  return { connected: true, preview: false, events };
}

export async function labeledThreads(): Promise<{ connected: boolean; preview: boolean; threads: MailThread[]; error?: string }> {
  const token = await googleAccessToken();
  if (!token) return { connected: false, preview: true, threads: PREVIEW_MAIL };
  const label = process.env.GMAIL_LABEL || "ARK";
  const q = `is:unread label:${label}`;
  const list = await fetch(`https://gmail.googleapis.com/gmail/v1/users/me/threads?maxResults=6&q=${encodeURIComponent(q)}`, {
    headers: { Authorization: `Bearer ${token}` },
  });
  if (!list.ok) return { connected: false, preview: false, threads: [], error: "메일을 읽지 못했어요." };
  const data = (await list.json()) as { threads?: { id: string }[] };
  const threads = await Promise.all(
    (data.threads ?? []).slice(0, 6).map(async (thread) => {
      const res = await fetch(`https://gmail.googleapis.com/gmail/v1/users/me/threads/${thread.id}?format=metadata&metadataHeaders=Subject&metadataHeaders=From`, {
        headers: { Authorization: `Bearer ${token}` },
      });
      if (!res.ok) return { id: thread.id, subject: "제목을 읽지 못했어요", from: "", snippet: "" };
      const body = (await res.json()) as { snippet?: string; messages?: { payload?: { headers?: { name: string; value: string }[] } }[] };
      const headers = body.messages?.[0]?.payload?.headers ?? [];
      const header = (name: string) => headers.find((item) => item.name.toLowerCase() === name.toLowerCase())?.value ?? "";
      return { id: thread.id, subject: header("Subject") || "(제목 없음)", from: header("From"), snippet: body.snippet ?? "" };
    }),
  );
  return { connected: true, preview: false, threads };
}
