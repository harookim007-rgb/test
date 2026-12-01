import type { Person } from "./types";

export function parseMentions(body: string, people: Person[]): string[] {
  const ids: string[] = [];
  for (const person of people) {
    if (body.includes(`@${person.name}`)) ids.push(person.id);
  }
  return ids;
}

export function isWorkspaceShape(value: unknown): value is { issues: unknown[]; people: unknown[]; documents: unknown[]; counter: number } {
  if (!value || typeof value !== "object") return false;
  const v = value as Record<string, unknown>;
  return Array.isArray(v.issues) && Array.isArray(v.people) && Array.isArray(v.documents) && typeof v.counter === "number";
}
