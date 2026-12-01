import { STALE_MS, PRIORITY_RANK } from "./constants";
import { todayKST } from "./format";
import type { Issue, IssueFilters, IssueView, Person, SortKey, Status, Workspace } from "./types";
import { EMPTY_FILTERS } from "./types";

const STATUS_SET = new Set<Status>(["backlog", "todo", "in_progress", "in_review", "done", "canceled"]);

export function isOpen(issue: Issue): boolean {
  return issue.status !== "done" && issue.status !== "canceled";
}

export function isStalled(issue: Issue, now = Date.now()): boolean {
  if (!issue.agentId || issue.status !== "in_progress") return false;
  return now - new Date(issue.updatedAt).getTime() > STALE_MS;
}

export function isOverdue(issue: Issue, today = todayKST()): boolean {
  return !!issue.due && isOpen(issue) && issue.due < today;
}

export function triageReason(issue: Issue, now = Date.now()): string | null {
  if (!isOpen(issue)) return null;
  const reasons: string[] = [];
  if (!issue.assigneeId) reasons.push("담당 없음");
  if (issue.question && !issue.question.answer) reasons.push("사람 확인");
  if (isStalled(issue, now)) reasons.push("방치");
  if (issue.priority === "urgent") reasons.push("Urgent");
  return reasons.length ? reasons.join(" · ") : null;
}

export function isAgentWork(issue: Issue, ws: Workspace): boolean {
  if (issue.agentId) return true;
  if (issue.labelIds.some((id) => id === "duet" || id === "grokbot")) return true;
  const agents = new Set(ws.people.filter((person) => person.kind === "agent").map((person) => person.id));
  return ws.comments.some((comment) => comment.issueId === issue.id && agents.has(comment.authorId));
}

export function personById(ws: Workspace, id: string | null): Person | null {
  if (!id) return null;
  return ws.people.find((person) => person.id === id) ?? null;
}

export function personName(ws: Workspace, id: string | null): string {
  return personById(ws, id)?.name ?? "미지정";
}

export function filterIssues(issues: Issue[], filters: IssueFilters, now = Date.now()): Issue[] {
  const q = filters.q.trim().toLowerCase();
  return issues.filter((issue) => {
    if (filters.team !== "all" && issue.teamId !== filters.team) return false;
    if (filters.status.length && !filters.status.includes(issue.status)) return false;
    if (filters.assignee === "none" && issue.assigneeId) return false;
    if (filters.assignee !== "all" && filters.assignee !== "none" && issue.assigneeId !== filters.assignee) return false;
    if (filters.label !== "all" && !issue.labelIds.includes(filters.label)) return false;
    if (filters.project !== "all" && issue.projectId !== filters.project) return false;
    if (filters.priority !== "all" && issue.priority !== filters.priority) return false;
    if (filters.cycle === "none" && issue.cycleId) return false;
    if (filters.cycle !== "all" && filters.cycle !== "none" && issue.cycleId !== filters.cycle) return false;
    if (filters.agent === "none" && issue.agentId) return false;
    if (filters.agent !== "all" && filters.agent !== "none" && issue.agentId !== filters.agent) return false;
    if (filters.stalled && !isStalled(issue, now)) return false;
    if (filters.hideClosed && !isOpen(issue)) return false;
    if (filters.mine && issue.assigneeId !== filters.mine) return false;
    if (q && !`${issue.id} ${issue.title} ${issue.description}`.toLowerCase().includes(q)) return false;
    return true;
  });
}

export function sortIssues(issues: Issue[], sort: SortKey): Issue[] {
  const copy = [...issues];
  if (sort === "updated") copy.sort((a, b) => b.updatedAt.localeCompare(a.updatedAt));
  if (sort === "due") copy.sort((a, b) => (a.due ?? "9999-99-99").localeCompare(b.due ?? "9999-99-99"));
  if (sort === "priority") copy.sort((a, b) => PRIORITY_RANK[a.priority] - PRIORITY_RANK[b.priority] || a.due?.localeCompare(b.due ?? "") || 0);
  if (sort === "id") copy.sort((a, b) => a.id.localeCompare(b.id, undefined, { numeric: true }));
  return copy;
}

export function queryToFilters(params: URLSearchParams): IssueFilters {
  const status = (params.get("status") ?? "").split(",").filter((item): item is Status => STATUS_SET.has(item as Status));
  const view = params.get("view");
  const sort = params.get("sort");
  const views: IssueView[] = ["board", "list", "timeline", "table"];
  const sorts: SortKey[] = ["updated", "due", "priority", "id"];
  return {
    ...EMPTY_FILTERS,
    q: params.get("q") ?? "",
    team: params.get("team") ?? "all",
    status,
    assignee: params.get("assignee") ?? "all",
    label: params.get("label") ?? "all",
    project: params.get("project") ?? "all",
    priority: params.get("priority") ?? "all",
    cycle: params.get("cycle") ?? "all",
    agent: params.get("agent") ?? "all",
    stalled: params.get("stalled") === "1",
    hideClosed: params.get("hide") === "1",
    sort: sorts.includes(sort as SortKey) ? (sort as SortKey) : "updated",
    view: views.includes(view as IssueView) ? (view as IssueView) : "board",
  };
}

export function filtersToParams(filters: IssueFilters, current?: URLSearchParams): URLSearchParams {
  const params = new URLSearchParams(current);
  const set = (key: string, value: string, skip: string) => {
    if (!value || value === skip) params.delete(key);
    else params.set(key, value);
  };
  set("q", filters.q.trim(), "");
  set("team", filters.team, "all");
  set("status", filters.status.join(","), "");
  set("assignee", filters.assignee, "all");
  set("label", filters.label, "all");
  set("project", filters.project, "all");
  set("priority", filters.priority, "all");
  set("cycle", filters.cycle, "all");
  set("agent", filters.agent, "all");
  if (filters.stalled) params.set("stalled", "1");
  else params.delete("stalled");
  if (filters.hideClosed) params.set("hide", "1");
  else params.delete("hide");
  set("sort", filters.sort, "updated");
  set("view", filters.view, "board");
  return params;
}

export function projectProgress(ws: Workspace): { id: string; name: string; color: string; done: number; total: number; pct: number }[] {
  return ws.projects
    .map((project) => {
      const issues = ws.issues.filter((issue) => issue.projectId === project.id && issue.status !== "canceled");
      const done = issues.filter((issue) => issue.status === "done").length;
      return { id: project.id, name: project.name, color: project.color, done, total: issues.length, pct: issues.length ? Math.round((done / issues.length) * 100) : 0 };
    })
    .filter((item) => item.total > 0)
    .sort((a, b) => b.pct - a.pct || b.total - a.total);
}

export function cyclePhase(cycle: { start: string; end: string }, today = todayKST()): "upcoming" | "active" | "completed" {
  if (today < cycle.start) return "upcoming";
  if (today > cycle.end) return "completed";
  return "active";
}

export function activeCycle(ws: Workspace, today = todayKST()) {
  return ws.cycles.find((cycle) => cyclePhase(cycle, today) === "active") ?? null;
}
