import { kpiDatabaseProperties, KPI_DB_TITLE, readingsDatabaseProperties, READINGS_DB_TITLE } from "./notionKpiSchema.mjs";
import { KPI_STATUS_KO, krStatus, monthKey } from "./kpi";
import { notionId } from "./session";
import { uid } from "./constants";
import type { CheckIn, KeyResult, Workspace } from "./types";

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
    headers: { Authorization: `Bearer ${token()}`, "Notion-Version": "2022-06-28", "Content-Type": "application/json" },
    body: init?.body === undefined ? undefined : JSON.stringify(init.body),
  });
  if (res.status === 429 && attempt < 3) {
    await new Promise((resolve) => setTimeout(resolve, 1000));
    return notion(path, init, attempt + 1);
  }
  const text = await res.text();
  const data = text ? JSON.parse(text) : {};
  if (!res.ok) throw new Error(typeof data.message === "string" ? data.message : `Notion 오류 (${res.status})`);
  return data;
}

const plain = (items?: { plain_text?: string }[]) => (items ?? []).map((item) => item.plain_text ?? "").join("");
const rich = (value: string) => (value ? [{ type: "text", text: { content: value.slice(0, 1900) } }] : []);

export async function createKpiDatabases(parentPageId: string): Promise<{ kpisDatabaseId: string; readingsDatabaseId: string }> {
  const parent = notionId(parentPageId);
  if (!parent) throw new Error("상위 페이지 ID 형식이 아니에요.");
  const kpis = await notion("/databases", { method: "POST", body: { parent: { type: "page_id", page_id: parent }, title: [{ type: "text", text: { content: KPI_DB_TITLE } }], properties: kpiDatabaseProperties() } });
  const readings = await notion("/databases", { method: "POST", body: { parent: { type: "page_id", page_id: parent }, title: [{ type: "text", text: { content: READINGS_DB_TITLE } }], properties: readingsDatabaseProperties() } });
  return { kpisDatabaseId: kpis.id, readingsDatabaseId: readings.id };
}

function ids(state: Workspace) {
  return {
    kpis: notionId(process.env.NOTION_KPIS_DATABASE_ID || state.integration.kpisDatabaseId || ""),
    readings: notionId(process.env.NOTION_KPI_READINGS_DATABASE_ID || state.integration.kpiReadingsDatabaseId || ""),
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

export async function syncKpis(state: Workspace): Promise<{ state: Workspace; report: SyncReport }> {
  const db = ids(state);
  if (!db.kpis) throw new Error("KPI 데이터베이스 ID가 없어요.");
  const report: SyncReport = { created: 0, updated: 0, pulled: 0, unchanged: 0, errors: [] };
  const next = structuredClone(state) as Workspace;
  next.integration.kpisDatabaseId = db.kpis;
  if (db.readings) next.integration.kpiReadingsDatabaseId = db.readings;
  const pages = await queryAll(db.kpis);
  const byId = new Map<string, any>();
  for (const page of pages) {
    const id = plain(page.properties?.ID?.rich_text).trim();
    if (id) byId.set(id, page);
  }
  for (const kr of next.keyResults) {
    const owner = next.people.find((person) => person.id === kr.ownerId)?.name ?? kr.ownerId;
    const goal = next.goals.find((item) => item.id === kr.goalId)?.title ?? "";
    const properties = {
      Title: { title: rich(kr.title) },
      ID: { rich_text: rich(kr.id) },
      Owner: { rich_text: rich(owner) },
      Unit: { rich_text: rich(kr.unit) },
      Target: { number: kr.target },
      Actual: { number: kr.current },
      Start: { number: kr.start },
      Status: { select: { name: KPI_STATUS_KO[krStatus(kr)] } },
      Due: { date: kr.due ? { start: kr.due } : null },
      Goal: { rich_text: rich(goal) },
    };
    try {
      const existing = kr.notionPageId ? pages.find((page) => page.id === kr.notionPageId) : byId.get(kr.id);
      if (existing) {
        const remoteActual = existing.properties?.Actual?.number;
        const remoteEdited = Date.parse(existing.last_edited_time);
        if (typeof remoteActual === "number" && remoteEdited > Date.parse(kr.createdAt) && remoteActual !== kr.current) {
          kr.current = remoteActual;
          report.pulled += 1;
        }
        const updated = await notion(`/pages/${existing.id}`, { method: "PATCH", body: { properties } });
        kr.notionPageId = updated.id;
        report.updated += 1;
      } else {
        const created = await notion("/pages", { method: "POST", body: { parent: { database_id: db.kpis }, properties } });
        kr.notionPageId = created.id;
        report.created += 1;
      }
    } catch (error) {
      if (report.errors.length < 6) report.errors.push(`${kr.id}: ${error instanceof Error ? error.message : "오류"}`);
    }
  }
  if (db.readings) {
    const readings = await queryAll(db.readings);
    const seen = new Set(next.checkIns.filter((item) => item.notionPageId).map((item) => item.notionPageId));
    for (const page of readings) {
      if (seen.has(page.id)) continue;
      const kpiId = plain(page.properties?.["KPI ID"]?.rich_text).trim();
      const period = plain(page.properties?.Period?.rich_text).trim() || monthKey(page.last_edited_time);
      const actual = page.properties?.Actual?.number;
      if (!kpiId || typeof actual !== "number") continue;
      if (next.checkIns.some((item) => item.keyResultId === kpiId && item.period === period && item.value === actual)) {
        report.unchanged += 1;
        continue;
      }
      const check: CheckIn = {
        id: uid("ci"),
        keyResultId: kpiId,
        actorId: "ops",
        value: actual,
        comment: plain(page.properties?.Note?.rich_text) || "Notion 실적",
        createdAt: page.last_edited_time,
        issueId: null,
        period,
        notionPageId: page.id,
      };
      next.checkIns.push(check);
      const kr = next.keyResults.find((item) => item.id === kpiId);
      if (kr) kr.current = actual;
      report.pulled += 1;
    }
    for (const check of next.checkIns) {
      if (check.notionPageId) continue;
      try {
        const created = await notion("/pages", {
          method: "POST",
          body: {
            parent: { database_id: db.readings },
            properties: {
              Title: { title: rich(`${check.keyResultId} ${check.period}`) },
              "KPI ID": { rich_text: rich(check.keyResultId) },
              Period: { rich_text: rich(check.period) },
              Actual: { number: check.value },
              Note: { rich_text: rich(check.comment) },
            },
          },
        });
        check.notionPageId = created.id;
        report.created += 1;
      } catch (error) {
        if (report.errors.length < 6) report.errors.push(error instanceof Error ? error.message : "실적 오류");
      }
    }
  }
  next.updatedAt = new Date().toISOString();
  return { state: next, report };
}
