export async function fanoutNote(text: string) {
  await fetch("/api/integrations/notify", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ type: "kpi.checkin", text }),
  }).catch(() => undefined);
}
