import { daysBetween, todayKST } from "./format";
import type { CheckIn, Goal, KeyResult, KpiStatus, Workspace } from "./types";

export function krProgress(kr: Pick<KeyResult, "start" | "current" | "target">): number {
  const span = kr.target - kr.start;
  if (span === 0) return kr.current >= kr.target ? 100 : 0;
  return Math.max(0, Math.min(100, Math.round(((kr.current - kr.start) / span) * 100)));
}

export function suggestStatus(kr: Pick<KeyResult, "start" | "current" | "target" | "due" | "createdAt">, today = todayKST()): KpiStatus {
  const progress = krProgress(kr);
  if (progress >= 100) return "on_track";
  if (!kr.due) return progress >= 60 ? "on_track" : progress >= 30 ? "at_risk" : "off_track";
  const startDay = kr.createdAt.slice(0, 10);
  const total = Math.max(1, daysBetween(startDay, kr.due));
  const elapsed = Math.min(total, Math.max(0, daysBetween(startDay, today)));
  const expected = (elapsed / total) * 100;
  if (progress + 12 >= expected) return "on_track";
  if (progress + 28 >= expected) return "at_risk";
  return "off_track";
}

export function krStatus(kr: KeyResult, today = todayKST()): KpiStatus {
  return kr.statusLock ? kr.status : suggestStatus(kr, today);
}

export function goalKeyResults(ws: Workspace, goalId: string): KeyResult[] {
  return ws.keyResults.filter((kr) => kr.goalId === goalId);
}

export function goalProgress(ws: Workspace, goal: Goal): number {
  const own = goalKeyResults(ws, goal.id);
  const children = ws.goals.filter((item) => item.parentId === goal.id);
  const parts = [
    ...own.map((kr) => krProgress(kr)),
    ...children.map((child) => goalProgress(ws, child)),
  ];
  if (!parts.length) return 0;
  return Math.round(parts.reduce((sum, value) => sum + value, 0) / parts.length);
}

export function companyGoals(ws: Workspace): Goal[] {
  return ws.goals.filter((goal) => goal.level === "company");
}

export function overallProgress(ws: Workspace): number {
  const top = companyGoals(ws);
  if (!top.length) return 0;
  return Math.round(top.reduce((sum, goal) => sum + goalProgress(ws, goal), 0) / top.length);
}

export function attentionCount(ws: Workspace, today = todayKST()): number {
  return ws.keyResults.filter((kr) => krStatus(kr, today) !== "on_track").length;
}

export const KPI_STATUS_KO: Record<KpiStatus, string> = {
  on_track: "순항",
  at_risk: "주의",
  off_track: "이탈",
};

export function monthKey(isoOrDate: string): string {
  if (/^\d{4}-\d{2}$/.test(isoOrDate)) return isoOrDate;
  if (/^\d{4}-\d{2}-\d{2}/.test(isoOrDate)) return isoOrDate.slice(0, 7);
  return todayKST().slice(0, 7);
}

export function trendPoints(checkIns: CheckIn[], keyResultId: string): { period: string; value: number }[] {
  const rows = checkIns
    .filter((item) => item.keyResultId === keyResultId)
    .slice()
    .sort((a, b) => a.period.localeCompare(b.period) || a.createdAt.localeCompare(b.createdAt));
  const latest = new Map<string, number>();
  for (const row of rows) latest.set(row.period || monthKey(row.createdAt), row.value);
  return [...latest.entries()].map(([period, value]) => ({ period, value }));
}
