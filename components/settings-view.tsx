"use client";

import { useEffect, useState } from "react";
import { createSeed, normalize } from "@/lib/seed";
import { isWorkspaceShape } from "@/lib/text";
import type { Workspace } from "@/lib/types";
import { useDesk } from "./providers";
import { Button } from "./ui";

interface StatusPayload {
  providers: { id: string; name: string; purpose: string; connected: boolean; env: string[] }[];
  ai: boolean;
  api: boolean;
  webhook: boolean;
}

export function SettingsView() {
  const desk = useDesk();
  const [status, setStatus] = useState<StatusPayload | null>(null);
  const [message, setMessage] = useState("");
  const [passcode, setPasscode] = useState<boolean | null>(null);

  useEffect(() => {
    void fetch("/api/integrations/status").then((res) => res.json()).then(setStatus).catch(() => setStatus(null));
    void fetch("/api/auth").then((res) => res.json()).then((data) => setPasscode(Boolean(data.required))).catch(() => setPasscode(null));
  }, []);

  const sync = async (url: string, extra?: Record<string, unknown>) => {
    setMessage("");
    const res = await fetch(url, { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ state: desk.ws, ...extra }) });
    const data = await res.json();
    if (!res.ok) { setMessage(data.error || "실패했어요."); return; }
    if (data.state) desk.dispatch({ type: "replace", state: data.state, persist: true });
    if (data.kpisDatabaseId) desk.dispatch({ type: "setIntegration", patch: { kpisDatabaseId: data.kpisDatabaseId, kpiReadingsDatabaseId: data.readingsDatabaseId } });
    if (data.databaseId) desk.dispatch({ type: "setIntegration", patch: { issuesDatabaseId: data.databaseId } });
    setMessage(data.report ? `반영 ${data.report.created + data.report.updated}, 가져옴 ${data.report.pulled}` : "완료했어요.");
  };

  const saveLabel = desk.persistence === "postgres" ? "Postgres" : desk.persistence === "sqlite" ? "SQLite" : "이 브라우저";

  return (
    <div className="mx-auto max-w-3xl space-y-8">
      <header>
        <p className="text-[13px] text-muted">설정</p>
        <h1 className="mt-1 text-[32px] font-semibold tracking-tight">연동</h1>
        <p className="mt-2 text-[14px] text-muted">저장 위치는 {saveLabel}입니다. 키가 없으면 해당 기능만 조용히 빠지고, 나머지는 동작해요.</p>
      </header>
      <ul className="space-y-3">
        {(status?.providers ?? []).map((provider) => (
          <li key={provider.id} className="rounded-2xl border border-line bg-panel p-4">
            <div className="flex items-start justify-between gap-3">
              <div>
                <p className="font-semibold">{provider.name}</p>
                <p className="text-[13px] text-muted">{provider.purpose}</p>
                <p className="mt-2 text-[12px] text-muted">{provider.env.join(" · ")}</p>
              </div>
              <span className={`pill ${provider.connected ? "tone-green" : ""}`}>{provider.connected ? "연결됨" : "연결 안 됨"}</span>
            </div>
            {provider.id === "notion" && provider.connected ? (
              <div className="mt-3 flex flex-wrap gap-2">
                <Button onClick={() => sync("/api/notion/schema", { parentPageId: desk.ws.integration.docsParentPageId })}>이슈 DB</Button>
                <Button onClick={() => sync("/api/notion/sync")}>이슈 동기화</Button>
                <Button onClick={() => sync("/api/notion/kpi-schema", { parentPageId: desk.ws.integration.docsParentPageId })}>KPI DB</Button>
                <Button onClick={() => sync("/api/notion/kpis")}>KPI 동기화</Button>
              </div>
            ) : null}
          </li>
        ))}
      </ul>
      <section className="rounded-2xl border border-line bg-panel p-4 text-[14px]">
        <p>API 키 {status?.api ? "설정됨" : "없음"} · 웹훅 {status?.webhook ? "설정됨" : "없음"} · 도우미 {status?.ai ? "켜짐" : "숨김"}</p>
        <p className="mt-1 text-[13px] text-muted">외부 호출은 <span className="mono">Authorization: Bearer</span> 와 <span className="mono">ARK_API_KEY</span> 입니다. 키가 없으면 API는 503을 돌려요.</p>
        <p className="mt-2 text-[13px] text-muted">입장 패스코드는 {passcode ? "켜져 있어요." : "비어 있어요."}</p>
        <Button className="mt-3" onClick={async () => { await fetch("/api/auth", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ logout: true }) }); window.location.href = "/login"; }}>나가기</Button>
      </section>
      <section className="flex flex-wrap gap-2">
        <Button onClick={() => {
          const blob = new Blob([JSON.stringify(desk.ws, null, 2)], { type: "application/json" });
          const url = URL.createObjectURL(blob);
          const a = document.createElement("a");
          a.href = url;
          a.download = "ark-desk.json";
          a.click();
          URL.revokeObjectURL(url);
        }}>내보내기</Button>
        <label className="btn">가져오기
          <input type="file" accept="application/json" className="hidden" onChange={async (event) => {
            const file = event.target.files?.[0];
            if (!file) return;
            try {
              const parsed = JSON.parse(await file.text());
              if (!isWorkspaceShape(parsed)) { setMessage("형식이 아니에요."); return; }
              desk.dispatch({ type: "replace", state: normalize(parsed as Workspace), persist: true });
            } catch { setMessage("파일을 읽지 못했어요."); }
          }} />
        </label>
        <Button variant="danger" onClick={() => { if (window.confirm("예시 데이터로 되돌릴까요?")) desk.dispatch({ type: "replace", state: createSeed(), persist: true }); }}>예시로</Button>
      </section>
      {message ? <p className="text-[14px]">{message}</p> : null}
    </div>
  );
}
