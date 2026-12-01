import { mkdirSync } from "fs";
import path from "path";
import { createSeed, normalize } from "./seed";
import { isWorkspaceShape } from "./text";
import type { Workspace } from "./types";

export type Persistence = "postgres" | "sqlite" | "local";

export interface LoadedWorkspace {
  persistence: Persistence;
  version: number;
  updatedAt: string;
  state: Workspace;
}

export function persistenceMode(): Persistence {
  if (process.env.ARK_PERSISTENCE === "local") return "local";
  if (process.env.ARK_PERSISTENCE === "sqlite") return "sqlite";
  if (process.env.DATABASE_URL) return "postgres";
  if (process.env.VERCEL) return "local";
  return "sqlite";
}

function dbFile(): string {
  return process.env.ARK_DB_PATH || path.join(process.cwd(), "data", "ark.sqlite");
}

type SqliteDb = {
  exec: (sql: string) => void;
  prepare: (sql: string) => {
    get: (...args: unknown[]) => Record<string, unknown> | undefined;
    run: (...args: unknown[]) => { changes: number };
    all: (...args: unknown[]) => Record<string, unknown>[];
  };
};

let sqliteDb: SqliteDb | null = null;

async function sqlite(): Promise<SqliteDb> {
  if (sqliteDb) return sqliteDb;
  const { DatabaseSync } = await import("node:sqlite");
  const file = dbFile();
  mkdirSync(path.dirname(file), { recursive: true });
  const db = new DatabaseSync(file) as unknown as SqliteDb;
  db.exec(`CREATE TABLE IF NOT EXISTS workspace (
    id TEXT PRIMARY KEY,
    data TEXT NOT NULL,
    version INTEGER NOT NULL,
    updated_at TEXT NOT NULL
  )`);
  sqliteDb = db;
  return db;
}

type PgPool = {
  query: (sql: string, params?: unknown[]) => Promise<{ rows: Record<string, unknown>[] }>;
};

let pgPool: PgPool | null = null;

async function postgres(): Promise<PgPool> {
  if (pgPool) return pgPool;
  const { Pool } = await import("pg");
  const connectionString = process.env.DATABASE_URL;
  const pool = new Pool({
    connectionString,
    max: 1,
    ssl: connectionString && !/localhost|127\.0\.0\.1/.test(connectionString) ? { rejectUnauthorized: false } : undefined,
  });
  await pool.query(`CREATE TABLE IF NOT EXISTS workspace (
    id TEXT PRIMARY KEY,
    data JSONB NOT NULL,
    version INTEGER NOT NULL,
    updated_at TIMESTAMPTZ NOT NULL
  )`);
  pgPool = pool;
  return pool;
}

function asWorkspace(data: unknown): Workspace {
  const parsed = typeof data === "string" ? JSON.parse(data) : data;
  if (!isWorkspaceShape(parsed)) throw new Error("저장된 워크스페이스 형식이 아니에요.");
  return normalize(parsed as Workspace);
}

async function ensureSeedSqlite(): Promise<{ version: number; updatedAt: string; state: Workspace }> {
  const db = await sqlite();
  const row = db.prepare("SELECT data, version, updated_at FROM workspace WHERE id = ?").get("main");
  if (row) return { version: Number(row.version), updatedAt: String(row.updated_at), state: asWorkspace(row.data) };
  const state = createSeed();
  db.prepare("INSERT INTO workspace (id, data, version, updated_at) VALUES (?, ?, ?, ?)").run("main", JSON.stringify(state), 1, state.updatedAt);
  return { version: 1, updatedAt: state.updatedAt, state };
}

async function ensureSeedPostgres(): Promise<{ version: number; updatedAt: string; state: Workspace }> {
  const pool = await postgres();
  const found = await pool.query("SELECT data, version, updated_at FROM workspace WHERE id = $1", ["main"]);
  if (found.rows[0]) {
    return {
      version: Number(found.rows[0].version),
      updatedAt: new Date(String(found.rows[0].updated_at)).toISOString(),
      state: asWorkspace(found.rows[0].data),
    };
  }
  const state = createSeed();
  await pool.query(
    "INSERT INTO workspace (id, data, version, updated_at) VALUES ($1, $2::jsonb, 1, $3) ON CONFLICT (id) DO NOTHING",
    ["main", JSON.stringify(state), state.updatedAt],
  );
  const again = await pool.query("SELECT data, version, updated_at FROM workspace WHERE id = $1", ["main"]);
  const row = again.rows[0];
  return {
    version: Number(row.version),
    updatedAt: new Date(String(row.updated_at)).toISOString(),
    state: asWorkspace(row.data),
  };
}

export async function loadWorkspace(): Promise<{ persistence: "local" } | LoadedWorkspace> {
  const mode = persistenceMode();
  if (mode === "local") return { persistence: "local" };
  const loaded = mode === "postgres" ? await ensureSeedPostgres() : await ensureSeedSqlite();
  return { persistence: mode, ...loaded };
}

export async function saveWorkspace(
  baseVersion: number,
  state: Workspace,
): Promise<{ ok: true; version: number; updatedAt: string } | { ok: false; version: number; updatedAt: string; state: Workspace }> {
  const mode = persistenceMode();
  if (mode === "local") return { ok: true, version: baseVersion, updatedAt: state.updatedAt };
  const updatedAt = new Date().toISOString();
  const next = { ...state, updatedAt };
  if (mode === "sqlite") {
    const db = await sqlite();
    db.exec("BEGIN");
    try {
      const info = db.prepare("UPDATE workspace SET data = ?, version = version + 1, updated_at = ? WHERE id = ? AND version = ?").run(
        JSON.stringify(next),
        updatedAt,
        "main",
        baseVersion,
      );
      if (!info.changes) {
        db.exec("ROLLBACK");
        const current = await ensureSeedSqlite();
        return { ok: false, ...current };
      }
      db.exec("COMMIT");
      return { ok: true, version: baseVersion + 1, updatedAt };
    } catch (error) {
      db.exec("ROLLBACK");
      throw error;
    }
  }
  const pool = await postgres();
  const result = await pool.query(
    "UPDATE workspace SET data = $1::jsonb, version = version + 1, updated_at = $2 WHERE id = 'main' AND version = $3 RETURNING version, updated_at",
    [JSON.stringify(next), updatedAt, baseVersion],
  );
  if (!result.rows[0]) {
    const current = await ensureSeedPostgres();
    return { ok: false, ...current };
  }
  return { ok: true, version: Number(result.rows[0].version), updatedAt: new Date(String(result.rows[0].updated_at)).toISOString() };
}
