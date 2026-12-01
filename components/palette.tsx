"use client";

import { useEffect, useMemo, useState } from "react";
import { useRouter } from "next/navigation";
import { useDesk } from "./providers";

export function Palette() {
  const desk = useDesk();
  const router = useRouter();
  const [q, setQ] = useState("");
  const [cursor, setCursor] = useState(0);

  useEffect(() => {
    if (!desk.paletteOpen) return;
    setQ("");
    setCursor(0);
  }, [desk.paletteOpen]);

  const items = useMemo(() => {
    if (!desk.paletteOpen) return [];
    const query = q.trim().toLowerCase();
    const go = (href: string, label: string, hint: string) => ({ id: href, label, hint, run: () => router.push(href) });
    const all = [
      { id: "new-issue", label: "새 이슈", hint: "C", run: () => desk.setCreateOpen(true) },
      { id: "new-doc", label: "새 문서", hint: "Wiki", run: () => router.push("/docs?create=1") },
      go("/", "홈", "전체 업무"),
      go("/goals", "목표", "KPI"),
      go("/members", "멤버", "역할"),
      go("/issues", "업무", "Issues"),
      go("/triage", "트리아지", "Inbox"),
      go("/projects", "프로젝트", "Projects"),
      go("/cycles", "사이클", "Cycles"),
      go("/agents", "에이전트 보드", "Agents"),
      go("/docs", "문서", "Wiki"),
      go("/calendar", "캘린더", "Calendar"),
      go("/workload", "워크로드", "Workload"),
      go("/settings", "설정", "Settings"),
      ...desk.ws.people.map((person) => ({ id: `me-${person.id}`, label: `${person.name}로 보기`, hint: person.role, run: () => desk.setMe(person.id) })),
      ...desk.ws.issues.map((issue) => ({ id: issue.id, label: issue.title, hint: issue.id, run: () => router.push(`/issues?issue=${encodeURIComponent(issue.id)}`) })),
      ...desk.ws.documents.map((doc) => ({ id: doc.id, label: doc.title, hint: "문서", run: () => router.push(`/docs/${doc.id}`) })),
    ];
    return all.filter((item) => !query || `${item.label} ${item.hint}`.toLowerCase().includes(query)).slice(0, 12);
  }, [desk, q, router]);

  useEffect(() => setCursor(0), [q]);

  if (!desk.paletteOpen) return null;

  const choose = (index: number) => {
    const item = items[index];
    if (!item) return;
    item.run();
    desk.setPaletteOpen(false);
  };

  return (
    <div className="fixed inset-0 z-50 flex items-start justify-center bg-black/40 p-4 pt-[12vh]" onMouseDown={() => desk.setPaletteOpen(false)}>
      <div role="dialog" aria-label="명령" className="panel shadow-pop w-full max-w-xl overflow-hidden" onMouseDown={(event) => event.stopPropagation()}>
        <input
          autoFocus
          className="w-full border-b border-line bg-transparent px-4 py-3 text-[15px] outline-none"
          placeholder="이슈, 문서, 화면…  새 문서 id는 바로 만들 수 있어요"
          value={q}
          onChange={(event) => setQ(event.target.value)}
          onKeyDown={(event) => {
            if (event.key === "ArrowDown") { event.preventDefault(); setCursor((value) => Math.min(items.length - 1, value + 1)); }
            if (event.key === "ArrowUp") { event.preventDefault(); setCursor((value) => Math.max(0, value - 1)); }
            if (event.key === "Enter") choose(cursor);
          }}
        />
        <ul className="max-h-80 overflow-auto p-1">
          {items.length === 0 ? <li className="px-3 py-6 text-center text-[13px] text-muted">해당하는 항목이 없어요. {q.startsWith("ARK") ? null : <button className="underline" onClick={() => { desk.setPaletteOpen(false); desk.setCreateOpen(true); }}>이슈로 만들기</button>}</li> : null}
          {items.map((item, index) => (
            <li key={item.id + item.label}>
              <button className={`flex w-full items-center gap-3 rounded-lg px-3 py-2 text-left ${index === cursor ? "bg-[var(--hover)]" : ""}`} onMouseEnter={() => setCursor(index)} onClick={() => choose(index)}>
                <span className="mono w-16 shrink-0 text-[11px] text-muted">{item.hint}</span>
                <span className="truncate text-[14px]">{item.label}</span>
              </button>
            </li>
          ))}
        </ul>
        <div className="flex gap-3 border-t border-line px-3 py-2 text-[11px] text-muted">
          <span>↑↓ 이동</span><span>Enter 열기</span><span>Esc 닫기</span>
        </div>
      </div>
    </div>
  );
}
