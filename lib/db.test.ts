import assert from "node:assert/strict";
import { mkdtempSync } from "fs";
import { tmpdir } from "os";
import path from "path";
import test from "node:test";

test("sqlite saves and rejects a stale version", async () => {
  process.env.ARK_PERSISTENCE = "sqlite";
  process.env.ARK_DB_PATH = path.join(mkdtempSync(path.join(tmpdir(), "ark-")), "ark.sqlite");
  delete process.env.DATABASE_URL;
  const { loadWorkspace, saveWorkspace } = await import("./db");
  const loaded = await loadWorkspace();
  assert.equal(loaded.persistence, "sqlite");
  if (!("state" in loaded)) throw new Error("expected sqlite");
  const title = loaded.state.issues[0].title;
  const changed = {
    ...loaded.state,
    issues: loaded.state.issues.map((issue, index) => (index === 0 ? { ...issue, title: `${title} 수정` } : issue)),
  };
  const saved = await saveWorkspace(loaded.version, changed);
  assert.equal(saved.ok, true);
  if (!saved.ok) return;
  const again = await loadWorkspace();
  if (!("state" in again)) throw new Error("expected sqlite");
  assert.equal(again.state.issues[0].title, `${title} 수정`);
  const conflict = await saveWorkspace(loaded.version, loaded.state);
  assert.equal(conflict.ok, false);
});
