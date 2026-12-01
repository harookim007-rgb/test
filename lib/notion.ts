import { DATABASE_TITLE, issueDatabaseProperties } from "./notionSchema.mjs";
import { notionId } from "./session";
import type { Doc, Issue, RichNode, RichTextDoc, Workspace } from "./types";

const TEAM_TO_NOTION: Record<string, string> = { dev: "Dev", ops: "Operations", fin: "Finance", edu: "Education" };
const NOTION_TO_TEAM: Record<string, Issue["teamId"]> = { Dev: "dev", Operations: "ops", Finance: "fin", Education: "edu" };
const STATUSES = new Set(["Backlog", "Todo", "In Progress", "In Review", "Done", "Canceled"]);
const STATUS_TO_LOCAL: Record<string, Issue["status"]> = {
  Backlog: "backlog",
  Todo: "todo",
  "In Progress": "in_progress",
  "In Review": "in_review",
  Done: "done",
  Canceled: "canceled",
};
const LOCAL_TO_STATUS: Record<Issue["status"], string> = {
  backlog: "Backlog",
  todo: "Todo",
  in_progress: "In Progress",
  in_review: "In Review",
  done: "Done",
  canceled: "Canceled",
};
const PRIORITY_TO_NOTION: Record<Issue["priority"], string> = { urgent: "Urgent", high: "High", medium: "Medium", low: "Low" };
const NOTION_TO_PRIORITY: Record<string, Issue["priority"]> = { Urgent: "urgent", High: "high", Medium: "medium", Low: "low" };

export interface SyncReport {
  created: number;
  updated: number;
  pulled: number;
  unchanged: number;
  errors: string[];
}

function token(): string {
  const value = process.env.NOTION_TOKEN;
  if (!value) throw new Error("NOTION_TOKEN이 설정되지 않았어요.");
  return value;
}

async function notion(path: string, init?: { method?: string; body?: unknown }, attempt = 0): Promise<any> {
  const res = await fetch(`https://api.notion.com/v1${path}`, {
    method: init?.method ?? "GET",
    headers: {
      Authorization: `Bearer ${token()}`,
      "Notion-Version": "2022-06-28",
      "Content-Type": "application/json",
    },
    body: init?.body === undefined ? undefined : JSON.stringify(init.body),
  });
  if (res.status === 429 && attempt < 4) {
    const wait = Math.min(Number(res.headers.get("retry-after") || "1"), 8);
    await new Promise((resolve) => setTimeout(resolve, wait * 1000));
    return notion(path, init, attempt + 1);
  }
  const text = await res.text();
  const data = text ? JSON.parse(text) : {};
  if (!res.ok) throw new Error(typeof data.message === "string" ? data.message : `Notion 오류 (${res.status})`);
  return data;
}

function plain(items: { plain_text?: string }[] | undefined): string {
  return (items ?? []).map((item) => item.plain_text ?? "").join("");
}

function richText(value: string) {
  const content = value.slice(0, 1900);
  return content ? [{ type: "text", text: { content } }] : [];
}

export function issuesDatabaseId(state: Workspace): string | null {
  return notionId(process.env.NOTION_ISSUES_DATABASE_ID || state.integration.issuesDatabaseId || "") ?? null;
}

export function docsParentId(state: Workspace): string | null {
  return notionId(process.env.NOTION_DOCS_PARENT_PAGE_ID || process.env.NOTION_PARENT_PAGE_ID || state.integration.docsParentPageId || "") ?? null;
}

export async function createIssuesDatabase(parentPageId: string): Promise<{ id: string; url: string }> {
  const parent = notionId(parentPageId);
  if (!parent) throw new Error("상위 페이지 ID 형식이 아니에요.");
  const page = await notion("/databases", {
    method: "POST",
    body: {
      parent: { type: "page_id", page_id: parent },
      title: [{ type: "text", text: { content: DATABASE_TITLE } }],
      properties: issueDatabaseProperties(),
    },
  });
  return { id: page.id as string, url: (page.url as string) || "" };
}

function propertiesOf(issue: Issue, ws: Workspace) {
  const project = ws.projects.find((item) => item.id === issue.projectId);
  const cycle = ws.cycles.find((item) => item.id === issue.cycleId);
  const assignee = ws.people.find((item) => item.id === issue.assigneeId);
  const agent = ws.people.find((item) => item.id === issue.agentId);
  return {
    Title: { title: richText(issue.title || "제목 없음") },
    ID: { rich_text: richText(issue.id) },
    Status: { select: { name: LOCAL_TO_STATUS[issue.status] } },
    Team: { select: { name: TEAM_TO_NOTION[issue.teamId] } },
    Assignee: { rich_text: richText(assignee?.name ?? "") },
    Priority: { select: { name: PRIORITY_TO_NOTION[issue.priority] } },
    Due: { date: issue.due ? { start: issue.due } : null },
    Labels: { multi_select: issue.labelIds.map((id) => ({ name: ws.labels.find((label) => label.id === id)?.name ?? id })).filter((item) => item.name) },
    Project: { rich_text: richText(project?.name ?? "") },
    Cycle: { rich_text: richText(cycle?.name ?? "") },
    Agent: { select: agent ? { name: agent.name } : null },
    Summary: { rich_text: richText(issue.description) },
    Link: { url: issue.linearUrl },
  };
}

function applyPage(issue: Issue, page: any, ws: Workspace): Issue {
  const props = page.properties ?? {};
  const statusName = props.Status?.select?.name as string | undefined;
  const priorityName = props.Priority?.select?.name as string | undefined;
  const teamName = props.Team?.select?.name as string | undefined;
  const assigneeName = plain(props.Assignee?.rich_text).trim();
  const agentName = props.Agent?.select?.name as string | undefined;
  const projectName = plain(props.Project?.rich_text).trim();
  const labelNames = ((props.Labels?.multi_select ?? []) as { name: string }[]).map((item) => item.name);
  const assignee = ws.people.find((person) => person.name.toLowerCase() === assigneeName.toLowerCase());
  const agent = ws.people.find((person) => person.kind === "agent" && person.name.toLowerCase() === (agentName ?? "").toLowerCase());
  const project = ws.projects.find((item) => item.name === projectName);
  const labelIds = labelNames.map((name) => ws.labels.find((label) => label.name === name)?.id).filter((id): id is string => !!id);
  return {
    ...issue,
    title: plain(props.Title?.title) || issue.title,
    description: plain(props.Summary?.rich_text) || issue.description,
    status: statusName && STATUS_TO_LOCAL[statusName] ? STATUS_TO_LOCAL[statusName] : issue.status,
    priority: priorityName && NOTION_TO_PRIORITY[priorityName] ? NOTION_TO_PRIORITY[priorityName] : issue.priority,
    teamId: teamName && NOTION_TO_TEAM[teamName] ? NOTION_TO_TEAM[teamName] : issue.teamId,
    assigneeId: assigneeName ? assignee?.id ?? issue.assigneeId : null,
    agentId: agentName ? agent?.id ?? issue.agentId : null,
    projectId: projectName ? project?.id ?? issue.projectId : null,
    due: props.Due?.date?.start ?? null,
    labelIds: labelIds.length ? labelIds : issue.labelIds,
    linearUrl: props.Link?.url ?? issue.linearUrl,
    notionPageId: page.id,
    notionSyncedAt: page.last_edited_time,
    updatedAt: page.last_edited_time,
    inferred: false,
  };
}

async function queryAll(databaseId: string): Promise<any[]> {
  const pages: any[] = [];
  let cursor: string | undefined;
  do {
    const data = await notion(`/databases/${databaseId}/query`, { method: "POST", body: { page_size: 100, start_cursor: cursor } });
    pages.push(...(data.results ?? []));
    cursor = data.has_more ? data.next_cursor : undefined;
  } while (cursor);
  return pages.filter((page) => !page.archived);
}

export async function syncIssues(state: Workspace): Promise<{ state: Workspace; report: SyncReport }> {
  const databaseId = issuesDatabaseId(state);
  if (!databaseId) throw new Error("이슈 데이터베이스 ID가 없어요. 스키마를 만들거나 환경 변수를 설정해 주세요.");
  const report: SyncReport = { created: 0, updated: 0, pulled: 0, unchanged: 0, errors: [] };
  const next = structuredClone(state) as Workspace;
  const pages = await queryAll(databaseId);
  const byExternal = new Map<string, any>();
  for (const page of pages) {
    const id = plain(page.properties?.ID?.rich_text).trim();
    if (id) byExternal.set(id, page);
  }
  for (const page of pages) {
    const id = plain(page.properties?.ID?.rich_text).trim();
    if (!id || next.issues.some((issue) => issue.id === id)) continue;
    const statusName = page.properties?.Status?.select?.name as string | undefined;
    if (statusName && !STATUSES.has(statusName)) continue;
    const created: Issue = applyPage(
      {
        id,
        title: "Notion에서 가져옴",
        description: "",
        status: "todo",
        priority: "medium",
        teamId: "ops",
        assigneeId: null,
        projectId: null,
        cycleId: null,
        labelIds: [],
        due: null,
        estimate: null,
        agentId: null,
        parentId: null,
        keyResultId: null,
        kpiContribution: null,
        kpiApplied: false,
        question: null,
        handoff: null,
        inferred: false,
        source: "Notion",
        linearUrl: null,
        notionPageId: page.id,
        notionSyncedAt: page.last_edited_time,
        createdAt: page.created_time ?? page.last_edited_time,
        updatedAt: page.last_edited_time,
        sort: next.issues.length + 1,
      },
      page,
      next,
    );
    next.issues.unshift(created);
    report.pulled += 1;
  }
  for (const issue of next.issues) {
    const page = issue.notionPageId ? pages.find((item) => item.id === issue.notionPageId) : byExternal.get(issue.id);
    try {
      if (page) {
        const notionEdited = Date.parse(page.last_edited_time);
        const localEdited = Date.parse(issue.updatedAt);
        const synced = issue.notionSyncedAt ? Date.parse(issue.notionSyncedAt) : 0;
        if (notionEdited > synced + 1500 && notionEdited > localEdited) {
          Object.assign(issue, applyPage(issue, page, next));
          report.pulled += 1;
          continue;
        }
        if (issue.notionSyncedAt && localEdited <= synced + 1500) {
          issue.notionPageId = page.id;
          report.unchanged += 1;
          continue;
        }
        const updated = await notion(`/pages/${page.id}`, { method: "PATCH", body: { properties: propertiesOf(issue, next) } });
        issue.notionPageId = page.id;
        issue.notionSyncedAt = updated.last_edited_time;
        report.updated += 1;
      } else {
        const created = await notion("/pages", { method: "POST", body: { parent: { database_id: databaseId }, properties: propertiesOf(issue, next) } });
        issue.notionPageId = created.id;
        issue.notionSyncedAt = created.last_edited_time;
        report.created += 1;
      }
    } catch (error) {
      if (report.errors.length < 8) report.errors.push(`${issue.id}: ${error instanceof Error ? error.message : "동기화 오류"}`);
    }
  }
  next.updatedAt = new Date().toISOString();
  return { state: next, report };
}

function inlineText(nodes: RichNode[] | undefined): { type: string; text: { content: string }; annotations: Record<string, boolean> }[] {
  const out = [];
  for (const node of nodes ?? []) {
    if (node.type !== "text" || !node.text) continue;
    const marks = new Set((node.marks ?? []).map((mark) => mark.type));
    out.push({
      type: "text",
      text: { content: node.text.slice(0, 1900) },
      annotations: { bold: marks.has("bold"), italic: marks.has("italic"), underline: marks.has("underline"), strikethrough: marks.has("strike"), code: marks.has("code") },
    });
  }
  return out.length ? out : [{ type: "text", text: { content: " " }, annotations: { bold: false, italic: false, underline: false, strikethrough: false, code: false } }];
}

export function tiptapToBlocks(doc: RichTextDoc): any[] {
  const blocks: any[] = [];
  const walk = (node: RichNode) => {
    if (node.type === "heading") {
      const level = Number(node.attrs?.level ?? 1);
      const key = level <= 1 ? "heading_1" : level === 2 ? "heading_2" : "heading_3";
      blocks.push({ object: "block", type: key, [key]: { rich_text: inlineText(node.content) } });
      return;
    }
    if (node.type === "paragraph") {
      blocks.push({ object: "block", type: "paragraph", paragraph: { rich_text: inlineText(node.content) } });
      return;
    }
    if (node.type === "bulletList" || node.type === "orderedList") {
      const kind = node.type === "bulletList" ? "bulleted_list_item" : "numbered_list_item";
      for (const item of node.content ?? []) {
        const para = item.content?.find((child) => child.type === "paragraph");
        blocks.push({ object: "block", type: kind, [kind]: { rich_text: inlineText(para?.content) } });
      }
      return;
    }
    if (node.type === "taskList") {
      for (const item of node.content ?? []) {
        const para = item.content?.find((child) => child.type === "paragraph");
        blocks.push({ object: "block", type: "to_do", to_do: { rich_text: inlineText(para?.content), checked: !!item.attrs?.checked } });
      }
      return;
    }
    if (node.type === "blockquote") {
      const para = node.content?.find((child) => child.type === "paragraph");
      blocks.push({ object: "block", type: "quote", quote: { rich_text: inlineText(para?.content ?? node.content) } });
      return;
    }
    if (node.type === "codeBlock") {
      const content = (node.content ?? []).map((child) => child.text ?? "").join("");
      blocks.push({ object: "block", type: "code", code: { rich_text: richText(content || " "), language: "plain text" } });
      return;
    }
    for (const child of node.content ?? []) walk(child);
  };
  for (const node of doc.content ?? []) walk(node);
  return blocks.slice(0, 80);
}

function fromRich(items: any[] | undefined): RichNode[] {
  return (items ?? []).filter((item) => item?.plain_text).map((item) => {
    const marks: { type: string }[] = [];
    const ann = item.annotations ?? {};
    if (ann.bold) marks.push({ type: "bold" });
    if (ann.italic) marks.push({ type: "italic" });
    if (ann.underline) marks.push({ type: "underline" });
    if (ann.strikethrough) marks.push({ type: "strike" });
    if (ann.code) marks.push({ type: "code" });
    return { type: "text", text: item.plain_text as string, marks: marks.length ? marks : undefined };
  });
}

export function blocksToTiptap(blocks: any[]): RichTextDoc {
  const content: RichNode[] = [];
  for (const block of blocks) {
    const data = block[block.type] ?? {};
    const rich = fromRich(data.rich_text);
    const paragraph = { type: "paragraph", content: rich };
    if (block.type === "heading_1") content.push({ type: "heading", attrs: { level: 1 }, content: rich });
    else if (block.type === "heading_2") content.push({ type: "heading", attrs: { level: 2 }, content: rich });
    else if (block.type === "heading_3") content.push({ type: "heading", attrs: { level: 3 }, content: rich });
    else if (block.type === "bulleted_list_item") content.push({ type: "bulletList", content: [{ type: "listItem", content: [paragraph] }] });
    else if (block.type === "numbered_list_item") content.push({ type: "orderedList", content: [{ type: "listItem", content: [paragraph] }] });
    else if (block.type === "to_do") content.push({ type: "taskList", content: [{ type: "taskItem", attrs: { checked: !!data.checked }, content: [paragraph] }] });
    else if (block.type === "quote") content.push({ type: "blockquote", content: [paragraph] });
    else if (block.type === "code") content.push({ type: "codeBlock", content: rich.length ? rich : [{ type: "text", text: "" }] });
    else if (block.type === "paragraph") content.push(paragraph);
  }
  if (!content.length) content.push({ type: "paragraph" });
  return { type: "doc", content };
}

async function blockChildren(id: string): Promise<any[]> {
  const data = await notion(`/blocks/${id}/children?page_size=100`);
  return data.results ?? [];
}

async function replaceChildren(id: string, children: any[]) {
  const existing = await blockChildren(id);
  for (const block of existing) {
    if (block.type === "child_page" || block.type === "child_database") continue;
    await notion(`/blocks/${block.id}`, { method: "PATCH", body: { archived: true } });
  }
  if (!children.length) return;
  await notion(`/blocks/${id}/children`, { method: "PATCH", body: { children } });
}

async function ensureDocPage(doc: Doc, parent: string, ws: Workspace): Promise<string> {
  if (doc.notionPageId) return doc.notionPageId;
  const parentDoc = doc.parentId ? ws.documents.find((item) => item.id === doc.parentId) : null;
  const parentId = parentDoc?.notionPageId || parent;
  const page = await notion("/pages", {
    method: "POST",
    body: {
      parent: { type: "page_id", page_id: parentId },
      properties: { title: { title: richText(doc.title) } },
      children: tiptapToBlocks(doc.content),
    },
  });
  doc.notionPageId = page.id;
  return page.id as string;
}

export async function exportDocs(state: Workspace, docId?: string): Promise<{ state: Workspace; report: SyncReport }> {
  const parent = docsParentId(state);
  if (!parent) throw new Error("문서를 둘 Notion 페이지 ID가 없어요.");
  const report: SyncReport = { created: 0, updated: 0, pulled: 0, unchanged: 0, errors: [] };
  const next = structuredClone(state) as Workspace;
  const targets = (docId ? next.documents.filter((doc) => doc.id === docId) : [...next.documents].sort((a, b) => Number(!!b.parentId) - Number(!!a.parentId) || a.title.localeCompare(b.title, "ko")));
  const ordered = [...targets.filter((doc) => !doc.parentId), ...targets.filter((doc) => doc.parentId)];
  for (const doc of ordered) {
    try {
      if (!doc.notionPageId) {
        await ensureDocPage(doc, parent, next);
        report.created += 1;
      } else {
        await notion(`/pages/${doc.notionPageId}`, { method: "PATCH", body: { properties: { title: { title: richText(doc.title) } } } });
        await replaceChildren(doc.notionPageId, tiptapToBlocks(doc.content));
        report.updated += 1;
      }
    } catch (error) {
      if (report.errors.length < 8) report.errors.push(`${doc.title}: ${error instanceof Error ? error.message : "내보내기 오류"}`);
    }
  }
  next.updatedAt = new Date().toISOString();
  return { state: next, report };
}

async function importPage(pageId: string, parentDocId: string | null, state: Workspace, report: SyncReport, depth: number) {
  if (depth > 3) return;
  const page = await notion(`/pages/${pageId}`);
  const title = plain(page.properties?.title?.title) || plain(page.properties?.Title?.title) || "제목 없는 문서";
  const blocks = await blockChildren(pageId);
  const content = blocksToTiptap(blocks.filter((block) => block.type !== "child_page" && block.type !== "child_database"));
  let doc = state.documents.find((item) => item.notionPageId === pageId);
  if (!doc) {
    doc = {
      id: `doc_notion_${pageId.replace(/-/g, "").slice(0, 12)}`,
      title,
      icon: "📄",
      parentId: parentDocId,
      content,
      authorId: "haru",
      createdAt: page.created_time ?? new Date().toISOString(),
      updatedAt: page.last_edited_time ?? new Date().toISOString(),
      notionPageId: pageId,
    };
    state.documents.unshift(doc);
    report.pulled += 1;
  } else if (page.last_edited_time && Date.parse(page.last_edited_time) > Date.parse(doc.updatedAt)) {
    doc.title = title;
    doc.content = content;
    doc.updatedAt = page.last_edited_time;
    report.updated += 1;
  } else {
    report.unchanged += 1;
  }
  for (const block of blocks) {
    if (block.type === "child_page") await importPage(block.id, doc.id, state, report, depth + 1);
  }
}

export async function importDocs(state: Workspace): Promise<{ state: Workspace; report: SyncReport }> {
  const parent = docsParentId(state);
  if (!parent) throw new Error("문서를 가져올 Notion 페이지 ID가 없어요.");
  const report: SyncReport = { created: 0, updated: 0, pulled: 0, unchanged: 0, errors: [] };
  const next = structuredClone(state) as Workspace;
  const children = await blockChildren(parent);
  for (const block of children) {
    if (block.type !== "child_page") continue;
    try {
      await importPage(block.id, null, next, report, 0);
    } catch (error) {
      if (report.errors.length < 8) report.errors.push(error instanceof Error ? error.message : "가져오기 오류");
    }
  }
  next.updatedAt = new Date().toISOString();
  return { state: next, report };
}

export function notionConfigured(): { token: boolean; envDatabase: boolean; envParent: boolean; envDocs: boolean } {
  return {
    token: Boolean(process.env.NOTION_TOKEN),
    envDatabase: Boolean(process.env.NOTION_ISSUES_DATABASE_ID),
    envParent: Boolean(process.env.NOTION_PARENT_PAGE_ID),
    envDocs: Boolean(process.env.NOTION_DOCS_PARENT_PAGE_ID || process.env.NOTION_PARENT_PAGE_ID),
  };
}
