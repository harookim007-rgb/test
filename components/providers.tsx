"use client";

import { createContext, useCallback, useContext, useEffect, useMemo, useReducer, useRef, useState, type ReactNode } from "react";
import { usePathname, useRouter, useSearchParams } from "next/navigation";
import { reducer, type Action } from "@/lib/reducer";
import { normalize } from "@/lib/seed";
import { createSeed } from "@/lib/seed";
import { isWorkspaceShape } from "@/lib/text";
import type { Persistence } from "@/lib/db";
import type { Person, Workspace } from "@/lib/types";

interface Toast { id: number; text: string }

interface Desk {
  ws: Workspace;
  ready: boolean;
  persistence: Persistence;
  save: "saved" | "saving" | "error";
  offline: boolean;
  me: Person;
  setMe: (id: string) => void;
  dispatch: (action: Action) => void;
  issueId: string | null;
  openIssue: (id: string | null) => void;
  createOpen: boolean;
  setCreateOpen: (open: boolean) => void;
  paletteOpen: boolean;
  setPaletteOpen: (open: boolean) => void;
  helpOpen: boolean;
  setHelpOpen: (open: boolean) => void;
  toast: (text: string) => void;
  toasts: Toast[];
}

const Ctx = createContext<Desk | null>(null);
const CACHE = "ark-desk-v1";
const ME = "ark-me";

function readCache(): Workspace | null {
  try {
    const raw = localStorage.getItem(CACHE);
    if (!raw) return null;
    const parsed = JSON.parse(raw);
    if (!isWorkspaceShape(parsed)) return null;
    return normalize(parsed as Workspace);
  } catch {
    return null;
  }
}

export function useDesk(): Desk {
  const ctx = useContext(Ctx);
  if (!ctx) throw new Error("Desk missing");
  return ctx;
}

export function Providers({ children }: { children: ReactNode }) {
  const [ws, rawDispatch] = useReducer(reducer, null, createSeed);
  const [ready, setReady] = useState(false);
  const [persistence, setPersistence] = useState<Persistence>("local");
  const [save, setSave] = useState<Desk["save"]>("saved");
  const [offline, setOffline] = useState(false);
  const [meId, setMeId] = useState("haru");
  const [createOpen, setCreateOpen] = useState(false);
  const [paletteOpen, setPaletteOpen] = useState(false);
  const [helpOpen, setHelpOpen] = useState(false);
  const [toasts, setToasts] = useState<Toast[]>([]);
  const dirty = useRef(false);
  const versionRef = useRef(1);
  const wsRef = useRef(ws);
  const persistenceRef = useRef<Persistence>("local");
  const saving = useRef(false);
  const queued = useRef(false);
  const booted = useRef(false);
  const allowWrite = useRef(false);
  const params = useSearchParams();
  const pathname = usePathname();
  const router = useRouter();
  wsRef.current = ws;
  persistenceRef.current = persistence;

  const toast = useCallback((text: string) => {
    const id = Date.now();
    setToasts((items) => [...items.slice(-2), { id, text }]);
    setTimeout(() => setToasts((items) => items.filter((item) => item.id !== id)), 3200);
  }, []);

  const dispatch = useCallback((action: Action) => {
    dirty.current = !(action.type === "replace" && !action.persist);
    rawDispatch(action);
  }, []);

  const flush = useCallback(async () => {
    if (persistenceRef.current === "local") return;
    if (saving.current) {
      queued.current = true;
      return;
    }
    saving.current = true;
    setSave("saving");
    try {
      const res = await fetch("/api/workspace", {
        method: "PUT",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ baseVersion: versionRef.current, state: wsRef.current }),
      });
      if (res.status === 409) {
        queued.current = false;
        const data = await res.json();
        versionRef.current = data.version;
        dirty.current = false;
        rawDispatch({ type: "replace", state: normalize(data.state) });
        toast("다른 변경이 먼저 저장되어 최신 내용을 불러왔어요.");
        return;
      }
      if (!res.ok) {
        setSave("error");
        toast("저장하지 못했어요. 이 브라우저에는 남아 있어요.");
        return;
      }
      const data = await res.json();
      versionRef.current = data.version;
      setSave("saved");
    } catch {
      setSave("error");
    } finally {
      saving.current = false;
      if (queued.current) {
        queued.current = false;
        void flush();
      }
    }
  }, [toast]);

  useEffect(() => {
    const saved = localStorage.getItem(ME);
    if (saved) setMeId(saved);
  }, []);

  useEffect(() => {
    if (booted.current) return;
    booted.current = true;
    let ignore = false;
    (async () => {
      let writable = false;
      try {
        const res = await fetch("/api/workspace", { cache: "no-store" });
        if (ignore) return;
        if (res.status === 401) return;
        const data = await res.json();
        if (ignore) return;
        writable = true;
        if (data.persistence === "local" || !data.state) {
          const cache = readCache();
          rawDispatch({ type: "replace", state: cache ?? createSeed() });
          setPersistence("local");
        } else {
          const server = normalize(data.state);
          const cache = readCache();
          versionRef.current = data.version;
          setPersistence(data.persistence);
          if (cache && cache.updatedAt > server.updatedAt) {
            dispatch({ type: "replace", state: cache, persist: true });
          } else {
            dirty.current = false;
            rawDispatch({ type: "replace", state: server });
            localStorage.setItem(CACHE, JSON.stringify(server));
          }
        }
      } catch {
        if (ignore) return;
        writable = true;
        rawDispatch({ type: "replace", state: readCache() ?? createSeed() });
        setPersistence("local");
        setOffline(true);
      } finally {
        if (!ignore) {
          allowWrite.current = writable;
          setReady(true);
        }
      }
    })();
    return () => {
      ignore = true;
    };
  }, [dispatch]);

  useEffect(() => {
    if (!ready || !allowWrite.current) return;
    localStorage.setItem(CACHE, JSON.stringify(ws));
    if (!dirty.current || persistence === "local") {
      if (dirty.current) setSave("saved");
      return;
    }
    setSave("saving");
    const timer = setTimeout(() => void flush(), 450);
    return () => clearTimeout(timer);
  }, [ws, ready, persistence, flush]);

  useEffect(() => {
    const onHide = () => {
      if (document.visibilityState === "hidden") void flush();
    };
    document.addEventListener("visibilitychange", onHide);
    return () => document.removeEventListener("visibilitychange", onHide);
  }, [flush]);

  const setMe = useCallback((id: string) => {
    setMeId(id);
    localStorage.setItem(ME, id);
  }, []);

  const openIssue = useCallback((id: string | null) => {
    const next = new URLSearchParams(params.toString());
    if (id) next.set("issue", id);
    else next.delete("issue");
    const query = next.toString();
    router.replace(query ? `${pathname}?${query}` : pathname, { scroll: false });
  }, [params, pathname, router]);

  const me = ws.people.find((person) => person.id === meId) ?? ws.people[0];
  const value = useMemo<Desk>(() => ({
    ws, ready, persistence, save, offline, me, setMe, dispatch,
    issueId: params.get("issue"), openIssue, createOpen, setCreateOpen,
    paletteOpen, setPaletteOpen, helpOpen, setHelpOpen, toast, toasts,
  }), [ws, ready, persistence, save, offline, me, setMe, dispatch, params, openIssue, createOpen, paletteOpen, helpOpen, toast, toasts]);

  return <Ctx.Provider value={value}>{children}</Ctx.Provider>;
}
