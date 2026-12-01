export function aiEnabled(): boolean {
  return Boolean(process.env.AI_GATEWAY_API_KEY || process.env.OPENAI_API_KEY);
}

export function aiModelName(): string {
  if (process.env.AI_MODEL) return process.env.AI_MODEL;
  return process.env.AI_GATEWAY_API_KEY ? "openai/gpt-4.1-mini" : "gpt-4.1-mini";
}
