export type Status = "backlog" | "todo" | "in_progress" | "in_review" | "done" | "canceled";
export type Priority = "urgent" | "high" | "medium" | "low";
export type TeamId = "dev" | "ops" | "fin" | "edu";
export type CommentIntent = "note" | "start" | "update" | "ask" | "done" | "handback" | "claim";
export type PropertyType = "text" | "number" | "select" | "date" | "checkbox";
export type SortKey = "updated" | "due" | "priority" | "id";
export type IssueView = "board" | "list" | "timeline" | "table";

export interface RichNode {
  type: string;
  attrs?: Record<string, unknown>;
  text?: string;
  marks?: { type: string; attrs?: Record<string, unknown> }[];
  content?: RichNode[];
}

export interface RichTextDoc {
  type: "doc";
  content?: RichNode[];
}

export interface Person {
  id: string;
  name: string;
  role: string;
  focus: string;
  teamId: TeamId;
  kind: "human" | "agent";
  color: string;
}

export interface Team {
  id: TeamId;
  name: string;
  en: string;
  description: string;
}

export interface Project {
  id: string;
  name: string;
  description: string;
  teamId: TeamId;
  status: "planned" | "active" | "paused" | "done";
  leadId: string | null;
  color: string;
}

export interface Cycle {
  id: string;
  name: string;
  goal: string;
  start: string;
  end: string;
}

export interface Label {
  id: string;
  name: string;
  color: string;
}

export interface Question {
  toId: string;
  text: string;
  options: string[];
  answer?: string;
}

export interface Issue {
  id: string;
  title: string;
  description: string;
  status: Status;
  priority: Priority;
  teamId: TeamId;
  assigneeId: string | null;
  projectId: string | null;
  cycleId: string | null;
  labelIds: string[];
  due: string | null;
  estimate: number | null;
  agentId: string | null;
  parentId: string | null;
  question: Question | null;
  handoff: string | null;
  inferred: boolean;
  source: string;
  linearUrl: string | null;
  notionPageId: string | null;
  notionSyncedAt: string | null;
  keyResultId: string | null;
  kpiContribution: number | null;
  kpiApplied: boolean;
  createdAt: string;
  updatedAt: string;
  sort: number;
}

export type GoalLevel = "company" | "team" | "person";
export type KpiStatus = "on_track" | "at_risk" | "off_track";

export interface Goal {
  id: string;
  title: string;
  description: string;
  level: GoalLevel;
  parentId: string | null;
  ownerId: string | null;
  teamId: TeamId | null;
  due: string | null;
}

export interface KeyResult {
  id: string;
  goalId: string;
  title: string;
  ownerId: string;
  unit: string;
  start: number;
  current: number;
  target: number;
  due: string | null;
  status: KpiStatus;
  statusLock: boolean;
  createdAt: string;
  notionPageId: string | null;
}

export interface CheckIn {
  id: string;
  keyResultId: string;
  actorId: string;
  value: number;
  comment: string;
  createdAt: string;
  issueId: string | null;
  period: string;
  notionPageId: string | null;
}

export interface Comment {
  id: string;
  issueId: string;
  authorId: string;
  body: string;
  intent: CommentIntent;
  createdAt: string;
  mentionIds: string[];
}

export interface Activity {
  id: string;
  issueId: string | null;
  docId: string | null;
  actorId: string;
  message: string;
  createdAt: string;
}

export interface ChecklistItem {
  id: string;
  issueId: string;
  title: string;
  done: boolean;
  position: number;
}

export interface Doc {
  id: string;
  title: string;
  icon: string;
  parentId: string | null;
  content: RichTextDoc;
  authorId: string;
  createdAt: string;
  updatedAt: string;
  notionPageId: string | null;
}

export interface DocLink {
  docId: string;
  issueId: string;
}

export interface IssueTemplateBody {
  description: string;
  teamId: TeamId;
  priority: Priority;
  checklist: string[];
  labelIds?: string[];
}

export interface Template {
  id: string;
  name: string;
  kind: "doc" | "issue";
  description: string;
  title: string;
  content: RichTextDoc | IssueTemplateBody;
}

export interface PropertyDef {
  id: string;
  name: string;
  propType: PropertyType;
  options: string[];
}

export interface PropertyValue {
  propertyId: string;
  entityId: string;
  value: string;
}

export interface SavedView {
  id: string;
  name: string;
  params: string;
}

export interface Integration {
  issuesDatabaseId: string | null;
  docsParentPageId: string | null;
  kpisDatabaseId: string | null;
  kpiReadingsDatabaseId: string | null;
}

export interface Workspace {
  updatedAt: string;
  counter: number;
  people: Person[];
  teams: Team[];
  projects: Project[];
  cycles: Cycle[];
  labels: Label[];
  issues: Issue[];
  comments: Comment[];
  activities: Activity[];
  checklist: ChecklistItem[];
  documents: Doc[];
  links: DocLink[];
  templates: Template[];
  properties: PropertyDef[];
  propertyValues: PropertyValue[];
  views: SavedView[];
  integration: Integration;
  goals: Goal[];
  keyResults: KeyResult[];
  checkIns: CheckIn[];
}

export interface IssueFilters {
  q: string;
  team: string;
  status: Status[];
  assignee: string;
  label: string;
  project: string;
  priority: string;
  cycle: string;
  agent: string;
  stalled: boolean;
  hideClosed: boolean;
  mine: string | null;
  sort: SortKey;
  view: IssueView;
}

export const EMPTY_FILTERS: IssueFilters = {
  q: "",
  team: "all",
  status: [],
  assignee: "all",
  label: "all",
  project: "all",
  priority: "all",
  cycle: "all",
  agent: "all",
  stalled: false,
  hideClosed: false,
  mine: null,
  sort: "updated",
  view: "board",
};
