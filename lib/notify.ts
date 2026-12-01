export interface OutboundEvent {
  type: string;
  text: string;
  data?: unknown;
}

export function notifyTargets(): { webhook: boolean; chat: boolean; slack: boolean } {
  return {
    webhook: Boolean(process.env.WEBHOOK_URL),
    chat: Boolean(process.env.GOOGLE_CHAT_WEBHOOK_URL),
    slack: Boolean(process.env.SLACK_WEBHOOK_URL),
  };
}

export async function fanout(event: OutboundEvent): Promise<{ sent: string[]; failed: string[] }> {
  const sent: string[] = [];
  const failed: string[] = [];
  const jobs: { name: string; url: string; body: string }[] = [];
  if (process.env.WEBHOOK_URL) {
    jobs.push({
      name: "webhook",
      url: process.env.WEBHOOK_URL,
      body: JSON.stringify({ type: event.type, text: event.text, data: event.data ?? null, at: new Date().toISOString() }),
    });
  }
  const chat = JSON.stringify({ text: event.text });
  if (process.env.GOOGLE_CHAT_WEBHOOK_URL) jobs.push({ name: "google-chat", url: process.env.GOOGLE_CHAT_WEBHOOK_URL, body: chat });
  if (process.env.SLACK_WEBHOOK_URL) jobs.push({ name: "slack", url: process.env.SLACK_WEBHOOK_URL, body: chat });
  await Promise.all(
    jobs.map(async (job) => {
      try {
        const res = await fetch(job.url, { method: "POST", headers: { "Content-Type": "application/json" }, body: job.body });
        if (res.ok) sent.push(job.name);
        else failed.push(job.name);
      } catch {
        failed.push(job.name);
      }
    }),
  );
  return { sent, failed };
}
