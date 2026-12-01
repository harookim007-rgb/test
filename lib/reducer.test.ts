import assert from "node:assert/strict";
import test from "node:test";
import { createSeed } from "./seed";
import { reducer } from "./reducer";
import { filterIssues, isStalled, queryToFilters, filtersToParams, triageReason } from "./query";
import { blocksToTiptap, tiptapToBlocks } from "./notion";
import { krProgress, trendPoints } from "./kpi";
import { apiKeyOk } from "./api-auth";
import { EMPTY_FILTERS } from "./types";

test("seed keeps the ark tickets, ops todos, and masked names", () => {
  const ws = createSeed();
  const ark = ws.issues.filter((issue) => issue.id.startsWith("ARK-"));
  const ops = ws.issues.filter((issue) => issue.id.startsWith("HK-"));
  assert.equal(ark.length, 30);
  assert.equal(ops.length, 9);
  assert.equal(ws.people.filter((person) => person.kind === "human").length, 7);
  const blob = JSON.stringify(ws);
  assert.equal(blob.includes("Kim"), false);
  assert.equal(blob.includes("Choo"), false);
  assert.equal(/[A-Z0-9._%+-]+@[A-Z0-9.-]+\.[A-Z]{2,}/i.test(blob), false);
  assert.equal(/010[- ]?\d{4}/.test(blob), false);
  assert.equal(/\d{12,}/.test(blob), false);
  assert.equal(blob.includes("이O재"), true);
});

test("create, move, mention, and answer persist in the reducer", () => {
  let ws = createSeed();
  ws = reducer(ws, {
    type: "createIssue",
    actorId: "haru",
    draft: { title: "겨울 공지 초안", teamId: "edu", priority: "high", assigneeId: "sophia" },
    checklist: ["초안", "검토"],
  });
  const created = ws.issues.find((issue) => issue.title === "겨울 공지 초안");
  assert.ok(created);
  assert.equal(created?.id, "ARK-2000");
  assert.equal(ws.checklist.filter((item) => item.issueId === created?.id).length, 2);
  ws = reducer(ws, { type: "updateIssue", id: created!.id, actorId: "sophia", patch: { status: "in_progress" } });
  assert.equal(ws.issues.find((issue) => issue.id === created?.id)?.status, "in_progress");
  ws = reducer(ws, { type: "comment", issueId: created!.id, actorId: "sophia", body: "@Haru 초안 올렸어요." });
  const note = ws.comments.find((comment) => comment.body.includes("@Haru"));
  assert.deepEqual(note?.mentionIds, ["haru"]);
  ws = reducer(ws, { type: "answer", id: "HK-2", option: "B) 승인 후 Haru가 준비", actorId: "richard" });
  assert.equal(ws.issues.find((issue) => issue.id === "HK-2")?.question?.answer, "B) 승인 후 Haru가 준비");
});

test("stalled agent work and triage", () => {
  const ws = createSeed();
  const idle = ws.issues.find((issue) => issue.id === "ARK-1106");
  assert.equal(isStalled(idle!, Date.parse("2026-12-01T03:00:00.000Z")), true);
  assert.match(triageReason(idle!, Date.parse("2026-12-01T03:00:00.000Z")) ?? "", /방치/);
  const done = ws.issues.find((issue) => issue.id === "ARK-119");
  assert.equal(isStalled(done!, Date.parse("2026-12-01T03:00:00.000Z")), false);
});

test("filters and query strings round-trip", () => {
  const ws = createSeed();
  const filters = { ...EMPTY_FILTERS, team: "fin", hideClosed: true, view: "list" as const, priority: "high" };
  const params = filtersToParams(filters);
  const parsed = queryToFilters(params);
  assert.equal(parsed.team, "fin");
  assert.equal(parsed.hideClosed, true);
  assert.equal(parsed.view, "list");
  const found = filterIssues(ws.issues, { ...EMPTY_FILTERS, assignee: "haru", hideClosed: true });
  assert.ok(found.every((issue) => issue.assigneeId === "haru"));
  assert.ok(found.length >= 5);
});

test("finishing a linked task rolls the KPI forward", () => {
  let ws = createSeed();
  const before = ws.keyResults.find((kr) => kr.id === "kr-placement")!;
  ws = reducer(ws, { type: "updateIssue", id: "HK-4", actorId: "haru", patch: { status: "done" } });
  const after = ws.keyResults.find((kr) => kr.id === "kr-placement")!;
  assert.equal(after.current, before.current + 15);
  assert.equal(ws.issues.find((issue) => issue.id === "HK-4")?.kpiApplied, true);
  assert.ok(trendPoints(ws.checkIns, "kr-product").length >= 2);
  assert.equal(krProgress(after) > krProgress(before), true);
});

test("api key compare does not accept a blank key", () => {
  const previous = process.env.ARK_API_KEY;
  process.env.ARK_API_KEY = "desk-test-key";
  assert.equal(apiKeyOk("desk-test-key"), true);
  assert.equal(apiKeyOk("other"), false);
  assert.equal(apiKeyOk(""), false);
  if (previous === undefined) delete process.env.ARK_API_KEY;
  else process.env.ARK_API_KEY = previous;
});

test("doc blocks survive a notion round-trip shape", () => {
  const doc = createSeed().documents.find((item) => item.id === "doc-refund");
  assert.ok(doc);
  const blocks = tiptapToBlocks(doc!.content);
  assert.ok(blocks.some((block) => block.type === "heading_1"));
  assert.ok(blocks.some((block) => block.type === "to_do"));
  const back = blocksToTiptap(blocks);
  assert.equal(back.type, "doc");
  assert.ok((back.content ?? []).length >= 3);
});
