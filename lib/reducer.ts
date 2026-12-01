import { uid } from "./constants";
import { todayKST } from "./format";
import { monthKey, suggestStatus } from "./kpi";
import { parseMentions } from "./text";
import type {
  Activity,
  CheckIn,
  Comment,
  CommentIntent,
  Goal,
  Issue,
  KeyResult,
  KpiStatus,
  Person,
  Priority,
  Status,
  TeamId,
  Workspace,
} from "./types";

export interface IssueDraft {
  title: string;
  description?: string;
  status?: Status;
  priority?: Priority;
  teamId?: TeamId;
  assigneeId?: string | null;
  projectId?: string | null;
  cycleId?: string | null;
  labelIds?: string[];
  due?: string | null;
  estimate?: number | null;
  parentId?: string | null;
  agentId?: string | null;
  keyResultId?: string | null;
  kpiContribution?: number | null;
}

export type IssuePatch = Partial<
  Pick<
    Issue,
    | "title"
    | "description"
    | "status"
    | "priority"
    | "teamId"
    | "assigneeId"
    | "projectId"
    | "cycleId"
    | "labelIds"
    | "due"
    | "estimate"
    | "parentId"
    | "inferred"
    | "keyResultId"
    | "kpiContribution"
  >
>;

export type Action =
  | { type: "replace"; state: Workspace; persist?: boolean }
  | { type: "createIssue"; draft: IssueDraft; checklist?: string[]; actorId: string }
  | { type: "updateIssue"; id: string; patch: IssuePatch; actorId: string }
  | { type: "deleteIssue"; id: string; actorId: string }
  | { type: "comment"; issueId: string; body: string; actorId: string; intent?: CommentIntent }
  | { type: "claim"; id: string; agentId: string; actorId: string }
  | { type: "handback"; id: string; note: string; actorId: string }
  | { type: "ask"; id: string; toId: string; text: string; options: string[]; actorId: string }
  | { type: "answer"; id: string; option: string; actorId: string }
  | { type: "addCheck"; issueId: string; title: string }
  | { type: "toggleCheck"; id: string }
  | { type: "deleteCheck"; id: string }
  | { type: "createProject"; id?: string; name: string; teamId: TeamId; description: string; actorId: string }
  | { type: "updateProject"; id: string; patch: Partial<Workspace["projects"][number]> }
  | { type: "createCycle"; id?: string; name: string; goal: string; start: string; end: string }
  | { type: "createLabel"; name: string; color: string }
  | { type: "createDoc"; id?: string; title: string; parentId: string | null; icon: string; content: Workspace["documents"][number]["content"]; actorId: string }
  | { type: "updateDoc"; id: string; patch: Partial<Pick<Workspace["documents"][number], "title" | "icon" | "parentId" | "content">> }
  | { type: "deleteDoc"; id: string }
  | { type: "linkDoc"; docId: string; issueId: string }
  | { type: "unlinkDoc"; docId: string; issueId: string }
  | { type: "createProperty"; name: string; propType: Workspace["properties"][number]["propType"]; options: string[] }
  | { type: "deleteProperty"; id: string }
  | { type: "setProperty"; propertyId: string; entityId: string; value: string }
  | { type: "saveView"; name: string; params: string }
  | { type: "deleteView"; id: string }
  | { type: "setIntegration"; patch: Partial<Workspace["integration"]> }
  | { type: "checkIn"; keyResultId: string; value: number; comment: string; actorId: string; status?: KpiStatus }
  | { type: "createGoal"; goal: Omit<Goal, "id"> & { id?: string }; actorId: string }
  | { type: "updateGoal"; id: string; patch: Partial<Omit<Goal, "id">> }
  | { type: "createKeyResult"; keyResult: Omit<KeyResult, "id" | "createdAt" | "status" | "statusLock" | "notionPageId"> & { id?: string; status?: KpiStatus }; actorId: string }
  | { type: "updateKeyResult"; id: string; patch: Partial<Omit<KeyResult, "id">> }
  | { type: "updatePerson"; id: string; patch: Partial<Pick<Person, "name" | "role" | "focus" | "teamId" | "color">> }
  | { type: "createPerson"; person: Pick<Person, "name" | "role" | "focus" | "teamId"> & { id?: string } };

function applyKpi(state: Workspace, issue: Issue, previous: Status, at: string, actorId: string): { issue: Issue; keyResults: KeyResult[]; checkIns: CheckIn[] } {
  if (!issue.keyResultId || !issue.kpiContribution) return { issue, keyResults: state.keyResults, checkIns: state.checkIns };
  const kr = state.keyResults.find((item) => item.id === issue.keyResultId);
  if (!kr) return { issue, keyResults: state.keyResults, checkIns: state.checkIns };
  const doneNow = issue.status === "done" && previous !== "done" && !issue.kpiApplied;
  const undone = previous === "done" && issue.status !== "done" && issue.kpiApplied;
  if (!doneNow && !undone) return { issue, keyResults: state.keyResults, checkIns: state.checkIns };
  const delta = doneNow ? issue.kpiContribution : -issue.kpiContribution;
  const current = Math.round((kr.current + delta) * 10) / 10;
  const nextKr: KeyResult = {
    ...kr,
    current,
    status: kr.statusLock ? kr.status : suggestStatus({ ...kr, current }, todayKST()),
  };
  const note: CheckIn = {
    id: uid("ci"),
    keyResultId: kr.id,
    actorId,
    value: current,
    comment: doneNow ? `${issue.id} 완료로 ${issue.kpiContribution}${kr.unit}을 반영했어요.` : `${issue.id}이 완료에서 빠져 반영을 되돌렸어요.`,
    createdAt: at,
    issueId: issue.id,
    period: monthKey(todayKST()),
    notionPageId: null,
  };
  return {
    issue: { ...issue, kpiApplied: doneNow },
    keyResults: state.keyResults.map((item) => (item.id === kr.id ? nextKr : item)),
    checkIns: [...state.checkIns, note],
  };
}

function nowIso(): string {
  return new Date().toISOString();
}

function activity(partial: Omit<Activity, "id" | "createdAt"> & { createdAt?: string }, at: string): Activity {
  return { id: uid("act"), createdAt: partial.createdAt ?? at, issueId: partial.issueId, docId: partial.docId, actorId: partial.actorId, message: partial.message };
}

function commentOf(issueId: string, authorId: string, body: string, intent: CommentIntent, people: Workspace["people"], at: string): Comment {
  return { id: uid("cmt"), issueId, authorId, body, intent, createdAt: at, mentionIds: parseMentions(body, people) };
}

function withIssue(state: Workspace, id: string, map: (issue: Issue) => Issue, at: string): Workspace {
  return { ...state, updatedAt: at, issues: state.issues.map((issue) => (issue.id === id ? map(issue) : issue)) };
}

export function reducer(state: Workspace, action: Action): Workspace {
  if (action.type === "replace") return action.state;
  const at = nowIso();

  switch (action.type) {
    case "createIssue": {
      const title = action.draft.title.trim();
      if (!title) return state;
      const id = `ARK-${state.counter}`;
      const issue: Issue = {
        id,
        title,
        description: action.draft.description?.trim() ?? "",
        status: action.draft.status ?? "todo",
        priority: action.draft.priority ?? "medium",
        teamId: action.draft.teamId ?? "ops",
        assigneeId: action.draft.assigneeId ?? null,
        projectId: action.draft.projectId ?? null,
        cycleId: action.draft.cycleId ?? null,
        labelIds: action.draft.labelIds ?? [],
        due: action.draft.due || null,
        estimate: action.draft.estimate ?? null,
        agentId: action.draft.agentId ?? null,
        parentId: action.draft.parentId ?? null,
        keyResultId: action.draft.keyResultId ?? null,
        kpiContribution: action.draft.kpiContribution ?? (action.draft.keyResultId ? 1 : null),
        kpiApplied: false,
        question: null,
        handoff: null,
        inferred: false,
        source: "Ark Desk",
        linearUrl: null,
        notionPageId: null,
        notionSyncedAt: null,
        createdAt: at,
        updatedAt: at,
        sort: state.issues.length + 1,
      };
      const checks = (action.checklist ?? []).filter((item) => item.trim()).map((item, index) => ({
        id: uid("chk"),
        issueId: id,
        title: item.trim(),
        done: false,
        position: index,
      }));
      const note = commentOf(id, action.actorId, "이슈를 만들었어요.", "note", state.people, at);
      return {
        ...state,
        updatedAt: at,
        counter: state.counter + 1,
        issues: [issue, ...state.issues],
        checklist: [...state.checklist, ...checks],
        comments: [...state.comments, note],
        activities: [...state.activities, activity({ issueId: id, docId: null, actorId: action.actorId, message: `${id}을 만들었어요.` }, at)],
      };
    }
    case "updateIssue": {
      const current = state.issues.find((issue) => issue.id === action.id);
      if (!current) return state;
      const next = { ...current, ...action.patch, updatedAt: at };
      if (action.patch.status && action.patch.status !== current.status) next.inferred = false;
      const messages: string[] = [];
      if (action.patch.status && action.patch.status !== current.status) messages.push(`상태를 ${action.patch.status}로 바꿨어요.`);
      if (action.patch.assigneeId !== undefined && action.patch.assigneeId !== current.assigneeId) {
        const name = state.people.find((person) => person.id === action.patch.assigneeId)?.name ?? "미지정";
        messages.push(`담당자를 ${name}로 바꿨어요.`);
      }
      if (action.patch.priority && action.patch.priority !== current.priority) messages.push(`우선순위를 ${action.patch.priority}로 바꿨어요.`);
      if (action.patch.due !== undefined && action.patch.due !== current.due) messages.push(action.patch.due ? `마감을 ${action.patch.due}로 바꿨어요.` : "마감을 지웠어요.");
      if (action.patch.title && action.patch.title !== current.title) messages.push("제목을 바꿨어요.");
      const extra = messages.map((message) => activity({ issueId: action.id, docId: null, actorId: action.actorId, message }, at));
      const rolled = applyKpi(state, next, current.status, at, action.actorId);
      return {
        ...state,
        updatedAt: at,
        issues: state.issues.map((issue) => (issue.id === action.id ? rolled.issue : issue)),
        keyResults: rolled.keyResults,
        checkIns: rolled.checkIns,
        activities: extra.length ? [...state.activities, ...extra] : state.activities,
      };
    }
    case "deleteIssue": {
      const ids = new Set([action.id, ...state.issues.filter((issue) => issue.parentId === action.id).map((issue) => issue.id)]);
      return {
        ...state,
        updatedAt: at,
        issues: state.issues.filter((issue) => !ids.has(issue.id)),
        comments: state.comments.filter((item) => !ids.has(item.issueId)),
        checklist: state.checklist.filter((item) => !ids.has(item.issueId)),
        links: state.links.filter((item) => !ids.has(item.issueId)),
        propertyValues: state.propertyValues.filter((item) => !ids.has(item.entityId)),
        activities: [
          ...state.activities.filter((item) => !item.issueId || !ids.has(item.issueId)),
          activity({ issueId: null, docId: null, actorId: action.actorId, message: `${action.id}을 삭제했어요.` }, at),
        ],
      };
    }
    case "comment": {
      const body = action.body.trim();
      if (!body) return state;
      const intent = action.intent ?? "update";
      const note = commentOf(action.issueId, action.actorId, body, intent, state.people, at);
      let status: Status | null = null;
      if (intent === "start") status = "in_progress";
      if (intent === "done") status = "in_review";
      if (intent === "handback") status = "todo";
      return {
        ...withIssue(state, action.issueId, (issue) => ({
          ...issue,
          status: status ?? issue.status,
          agentId: intent === "handback" ? null : issue.agentId,
          inferred: status ? false : issue.inferred,
          updatedAt: at,
        }), at),
        comments: [...state.comments, note],
        activities: [...state.activities, activity({ issueId: action.issueId, docId: null, actorId: action.actorId, message: body }, at)],
      };
    }
    case "claim": {
      const agent = state.people.find((person) => person.id === action.agentId);
      const name = agent?.name ?? action.agentId;
      const note = commentOf(action.id, action.agentId, `${name}가 맡았어요.`, "claim", state.people, at);
      return {
        ...withIssue(state, action.id, (issue) => ({
          ...issue,
          agentId: action.agentId,
          status: "in_progress",
          inferred: false,
          labelIds: issue.labelIds.includes(action.agentId) ? issue.labelIds : [...issue.labelIds, action.agentId],
          updatedAt: at,
        }), at),
        comments: [...state.comments, note],
        activities: [...state.activities, activity({ issueId: action.id, docId: null, actorId: action.actorId, message: `${name}가 맡았어요.` }, at)],
      };
    }
    case "handback": {
      const noteText = action.note.trim() || "남은 일 없음";
      const current = state.issues.find((issue) => issue.id === action.id);
      const author = current?.agentId || action.actorId;
      const note = commentOf(action.id, author, `반납: ${noteText}`, "handback", state.people, at);
      return {
        ...withIssue(state, action.id, (issue) => ({ ...issue, status: "todo", agentId: null, handoff: noteText, inferred: false, updatedAt: at }), at),
        comments: [...state.comments, note],
        activities: [...state.activities, activity({ issueId: action.id, docId: null, actorId: action.actorId, message: `반납: ${noteText}` }, at)],
      };
    }
    case "ask": {
      const text = action.text.trim();
      if (!text) return state;
      const options = action.options.map((option) => option.trim()).filter(Boolean);
      const who = state.people.find((person) => person.id === action.toId)?.name ?? action.toId;
      const current = state.issues.find((issue) => issue.id === action.id);
      const author = current?.agentId || action.actorId;
      const note = commentOf(action.id, author, `${who}에게 질문: ${text}`, "ask", state.people, at);
      const labelIds = current && current.labelIds.includes("needs-human") ? current.labelIds : [...(current?.labelIds ?? []), "needs-human"];
      return {
        ...withIssue(
          state,
          action.id,
          (issue) => ({ ...issue, status: "todo", question: { toId: action.toId, text, options }, labelIds, inferred: false, updatedAt: at }),
          at,
        ),
        comments: [...state.comments, note],
        activities: [...state.activities, activity({ issueId: action.id, docId: null, actorId: action.actorId, message: `${who}에게 질문했어요.` }, at)],
      };
    }
    case "answer": {
      const current = state.issues.find((issue) => issue.id === action.id);
      if (!current?.question) return state;
      const note = commentOf(action.id, action.actorId, `답변: ${action.option}`, "update", state.people, at);
      return {
        ...withIssue(
          state,
          action.id,
          (issue) => ({
            ...issue,
            question: issue.question ? { ...issue.question, answer: action.option } : null,
            status: issue.agentId ? "in_progress" : issue.status,
            updatedAt: at,
          }),
          at,
        ),
        comments: [...state.comments, note],
        activities: [...state.activities, activity({ issueId: action.id, docId: null, actorId: action.actorId, message: `답변: ${action.option}` }, at)],
      };
    }
    case "addCheck": {
      const title = action.title.trim();
      if (!title) return state;
      const position = state.checklist.filter((item) => item.issueId === action.issueId).length;
      return { ...state, updatedAt: at, checklist: [...state.checklist, { id: uid("chk"), issueId: action.issueId, title, done: false, position }] };
    }
    case "toggleCheck":
      return { ...state, updatedAt: at, checklist: state.checklist.map((item) => (item.id === action.id ? { ...item, done: !item.done } : item)) };
    case "deleteCheck":
      return { ...state, updatedAt: at, checklist: state.checklist.filter((item) => item.id !== action.id) };
    case "createProject": {
      const name = action.name.trim();
      if (!name) return state;
      return {
        ...state,
        updatedAt: at,
        projects: [...state.projects, { id: action.id || uid("prj"), name, description: action.description.trim(), teamId: action.teamId, status: "active", leadId: action.actorId, color: "#9f3d2c" }],
      };
    }
    case "updateProject":
      return { ...state, updatedAt: at, projects: state.projects.map((project) => (project.id === action.id ? { ...project, ...action.patch, id: project.id } : project)) };
    case "createCycle": {
      if (!action.name.trim() || !action.start || !action.end) return state;
      return { ...state, updatedAt: at, cycles: [...state.cycles, { id: action.id || uid("cyc"), name: action.name.trim(), goal: action.goal.trim(), start: action.start, end: action.end }] };
    }
    case "createLabel": {
      const name = action.name.trim();
      if (!name) return state;
      const id = name.toLowerCase().replace(/\s+/g, "-").replace(/[^a-z0-9가-힣_-]/g, "").slice(0, 32) || uid("lab");
      if (state.labels.some((label) => label.id === id || label.name === name)) return state;
      return { ...state, updatedAt: at, labels: [...state.labels, { id, name, color: action.color || "#57534e" }] };
    }
    case "createDoc": {
      const title = action.title.trim() || "제목 없는 문서";
      const id = action.id || uid("doc");
      return {
        ...state,
        updatedAt: at,
        documents: [{ id, title, icon: action.icon || "📄", parentId: action.parentId, content: action.content, authorId: action.actorId, createdAt: at, updatedAt: at, notionPageId: null }, ...state.documents],
        activities: [...state.activities, activity({ issueId: null, docId: id, actorId: action.actorId, message: `문서 「${title}」을 만들었어요.` }, at)],
      };
    }
    case "updateDoc":
      return {
        ...state,
        updatedAt: at,
        documents: state.documents.map((doc) => (doc.id === action.id ? { ...doc, ...action.patch, updatedAt: at } : doc)),
      };
    case "deleteDoc": {
      const victim = state.documents.find((doc) => doc.id === action.id);
      if (!victim) return state;
      return {
        ...state,
        updatedAt: at,
        documents: state.documents.filter((doc) => doc.id !== action.id).map((doc) => (doc.parentId === action.id ? { ...doc, parentId: victim.parentId } : doc)),
        links: state.links.filter((link) => link.docId !== action.id),
      };
    }
    case "linkDoc":
      if (state.links.some((link) => link.docId === action.docId && link.issueId === action.issueId)) return state;
      return { ...state, updatedAt: at, links: [...state.links, { docId: action.docId, issueId: action.issueId }] };
    case "unlinkDoc":
      return { ...state, updatedAt: at, links: state.links.filter((link) => !(link.docId === action.docId && link.issueId === action.issueId)) };
    case "createProperty": {
      const name = action.name.trim();
      if (!name) return state;
      return { ...state, updatedAt: at, properties: [...state.properties, { id: uid("prop"), name, propType: action.propType, options: action.options }] };
    }
    case "deleteProperty":
      return {
        ...state,
        updatedAt: at,
        properties: state.properties.filter((property) => property.id !== action.id),
        propertyValues: state.propertyValues.filter((value) => value.propertyId !== action.id),
      };
    case "setProperty": {
      const others = state.propertyValues.filter((value) => !(value.propertyId === action.propertyId && value.entityId === action.entityId));
      return { ...state, updatedAt: at, propertyValues: action.value === "" ? others : [...others, { propertyId: action.propertyId, entityId: action.entityId, value: action.value }] };
    }
    case "saveView": {
      const name = action.name.trim();
      if (!name) return state;
      return { ...state, updatedAt: at, views: [...state.views, { id: uid("view"), name, params: action.params }] };
    }
    case "deleteView":
      return { ...state, updatedAt: at, views: state.views.filter((view) => view.id !== action.id) };
    case "setIntegration":
      return { ...state, updatedAt: at, integration: { ...state.integration, ...action.patch } };
    case "checkIn": {
      const kr = state.keyResults.find((item) => item.id === action.keyResultId);
      if (!kr || Number.isNaN(action.value)) return state;
      const status = action.status ?? (kr.statusLock ? kr.status : suggestStatus({ ...kr, current: action.value }, todayKST()));
      const next: KeyResult = { ...kr, current: action.value, status, statusLock: action.status ? true : kr.statusLock };
      const note: CheckIn = {
        id: uid("ci"),
        keyResultId: kr.id,
        actorId: action.actorId,
        value: action.value,
        comment: action.comment.trim() || "체크인",
        createdAt: at,
        issueId: null,
        period: monthKey(todayKST()),
        notionPageId: null,
      };
      return {
        ...state,
        updatedAt: at,
        keyResults: state.keyResults.map((item) => (item.id === kr.id ? next : item)),
        checkIns: [...state.checkIns, note],
        activities: [...state.activities, activity({ issueId: null, docId: null, actorId: action.actorId, message: `${kr.title}: ${action.value}${kr.unit}` }, at)],
      };
    }
    case "createGoal": {
      const title = action.goal.title.trim();
      if (!title) return state;
      const goal: Goal = { ...action.goal, id: action.goal.id || uid("goal"), title };
      return { ...state, updatedAt: at, goals: [...state.goals, goal] };
    }
    case "updateGoal":
      return { ...state, updatedAt: at, goals: state.goals.map((goal) => (goal.id === action.id ? { ...goal, ...action.patch, id: goal.id } : goal)) };
    case "createKeyResult": {
      const title = action.keyResult.title.trim();
      if (!title) return state;
      const kr: KeyResult = {
        ...action.keyResult,
        id: action.keyResult.id || uid("kr"),
        title,
        createdAt: at,
        status: action.keyResult.status ?? "on_track",
        statusLock: false,
        notionPageId: null,
      };
      kr.status = suggestStatus(kr, todayKST());
      return { ...state, updatedAt: at, keyResults: [...state.keyResults, kr] };
    }
    case "updateKeyResult":
      return { ...state, updatedAt: at, keyResults: state.keyResults.map((kr) => (kr.id === action.id ? { ...kr, ...action.patch, id: kr.id } : kr)) };
    case "updatePerson": {
      const name = action.patch.name?.trim();
      return {
        ...state,
        updatedAt: at,
        people: state.people.map((person) => (person.id === action.id ? { ...person, ...action.patch, name: name || person.name } : person)),
      };
    }
    case "createPerson": {
      const name = action.person.name.trim();
      if (!name) return state;
      const person: Person = {
        id: action.person.id || uid("person"),
        name,
        role: action.person.role.trim() || "멤버",
        focus: action.person.focus.trim(),
        teamId: action.person.teamId,
        kind: "human",
        color: "#0f766e",
      };
      return { ...state, updatedAt: at, people: [...state.people, person] };
    }
    default:
      return state;
  }
}
