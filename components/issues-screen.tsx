"use client";

import { useCallback, useEffect, useMemo, useState } from "react";
import { usePathname, useRouter, useSearchParams } from "next/navigation";
import { PRIORITIES, PRIORITY_META, STATUSES, STATUS_META } from "@/lib/constants";
import { formatDay, formatWhen, todayKST } from "@/lib/format";
import { filterIssues, isOverdue, isStalled, personById, sortIssues } from "@/lib/query";
import { filtersToParams, queryToFilters } from "@/lib/query";
import type { Issue, IssueFilters, IssueView, PropertyType, SortKey, Status } from "@/lib/types";
import { useDesk } from "./providers";
import { Avatar, Button, Empty, PriorityMark, StatusPill } from "./ui";

function useFilters() {
  const params = useSearchParams();
  const router = useRouter();
  const pathname = usePathname();
  const filters = useMemo(() => queryToFilters(params), [params]);
  const setFilters = useCallback((patch: Partial<IssueFilters>) => {
    const next = filtersToParams({ ...queryToFilters(params), ...patch }, new URLSearchParams(params.toString()));
    const query = next.toString();
    router.replace(query ? `${pathname}?${query}` : pathname, { scroll: false });
  }, [params, pathname, router]);
  return { filters, setFilters, params };
}

export function IssuesScreen() {
  const desk = useDesk();
  const { filters, setFilters } = useFilters();
  const router = useRouter();
  const [query, setQuery] = useState(filters.q);
  const [dragId, setDragId] = useState("");
  const [over, setOver] = useState<Status | "">("");
  const [cursor, setCursor] = useState(0);
  const [naming, setNaming] = useState(false);
  const [viewName, setViewName] = useState("");
  const [propOpen, setPropOpen] = useState(false);
  const [propName, setPropName] = useState("");
  const [propType, setPropType] = useState<PropertyType>("text");
  const [propOptions, setPropOptions] = useState("");

  useEffect(() => setQuery(filters.q), [filters.q]);
  useEffect(() => {
    const timer = window.setTimeout(() => {
      if (query !== filters.q) setFilters({ q: query });
    }, 200);
    return () => window.clearTimeout(timer);
  }, [query, filters.q, setFilters]);

  const filtered = useMemo(() => sortIssues(filterIssues(desk.ws.issues, filters), filters.sort), [desk.ws.issues, filters]);

  useEffect(() => {
    const onKey = (event: KeyboardEvent) => {
      const target = event.target as HTMLElement | null;
      if (target && (target.tagName === "INPUT" || target.tagName === "TEXTAREA" || target.tagName === "SELECT" || target.isContentEditable)) return;
      if (desk.paletteOpen || desk.createOpen || filters.view !== "list") return;
      if (event.key === "j" || event.key === "ArrowDown") { event.preventDefault(); setCursor((value) => Math.min(filtered.length - 1, value + 1)); }
      if (event.key === "k" || event.key === "ArrowUp") { event.preventDefault(); setCursor((value) => Math.max(0, value - 1)); }
      if (event.key === "Enter" && filtered[cursor]) desk.openIssue(filtered[cursor].id);
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [filtered, cursor, filters.view, desk]);

  const move = (id: string, status: Status) => {
    if (!id) return;
    desk.dispatch({ type: "updateIssue", id, actorId: desk.me.id, patch: { status } });
  };

  const card = (issue: Issue) => {
    const person = personById(desk.ws, issue.assigneeId);
    const labels = issue.labelIds.map((id) => desk.ws.labels.find((label) => label.id === id)).filter((label) => !!label);
    return (
      <button
        key={issue.id}
        draggable
        onDragStart={() => setDragId(issue.id)}
        onClick={() => desk.openIssue(issue.id)}
        className="card"
        data-stalled={isStalled(issue)}
      >
        <span className="flex items-center justify-between gap-2 text-[11px] text-muted">
          <span className="mono">{issue.id}</span>
          <PriorityMark priority={issue.priority} />
        </span>
        <span className="mt-1 block text-[13.5px] font-semibold leading-snug">{issue.title}</span>
        <span className="mt-2 flex flex-wrap items-center gap-1.5 text-[11px] text-muted">
          <Avatar person={person} size={18} />
          <span>{person?.name ?? "미지정"}</span>
          {issue.due ? <span className={isOverdue(issue) ? "text-[var(--danger)]" : ""}>Due {formatDay(issue.due)}</span> : null}
          {issue.agentId ? <span>Agent {personById(desk.ws, issue.agentId)?.name}</span> : null}
        </span>
        {labels.length ? <span className="mt-2 flex flex-wrap gap-1">{labels.slice(0, 3).map((label) => <span key={label!.id} className="pill">{label!.name}</span>)}</span> : null}
      </button>
    );
  };

  const columns = STATUSES.filter((status) => !(filters.hideClosed && (status === "done" || status === "canceled")));

  return (
    <div className="space-y-4">
      <header className="flex flex-wrap items-end justify-between gap-3">
        <div>
          <p className="text-[12px] text-muted">업무</p>
          <h1 className="text-[26px] font-semibold tracking-tight">업무</h1>
          <p className="mt-2 flex flex-wrap gap-3 text-[13px] text-muted">
            <a href="/triage">트리아지</a>
            <a href="/my">내 업무</a>
            <a href="/calendar">캘린더</a>
            <a href="/docs">문서</a>
            <a href="/agents">에이전트</a>
          </p>
        </div>
        <div className="flex flex-wrap gap-1">
          {(["board", "list", "timeline", "table"] as IssueView[]).map((view) => (
            <button key={view} className={filters.view === view ? "btn-primary" : "btn"} onClick={() => setFilters({ view })}>
              {view === "board" ? "Board" : view === "list" ? "List" : view === "timeline" ? "Timeline" : "Table"}
            </button>
          ))}
        </div>
      </header>
      <MailStrip />

      <div className="flex flex-wrap gap-2">
        {desk.ws.views.map((view) => (
          <button key={view.id} className="pill hover:text-ink" onClick={() => router.push(`/issues?${view.params}`)}>
            {view.name}
          </button>
        ))}
        {naming ? (
          <form className="flex gap-1" onSubmit={(event) => {
            event.preventDefault();
            const params = filtersToParams(filters);
            params.delete("issue");
            desk.dispatch({ type: "saveView", name: viewName, params: params.toString() });
            setNaming(false);
            setViewName("");
          }}>
            <input className="field h-8 w-36" value={viewName} placeholder="보기 이름" onChange={(event) => setViewName(event.target.value)} />
            <Button variant="primary" type="submit">저장</Button>
          </form>
        ) : <button className="pill" onClick={() => setNaming(true)}>이 보기 저장</button>}
      </div>

      <div className="grid gap-2 md:grid-cols-4 xl:grid-cols-8">
        <label className="label md:col-span-2">검색
          <input className="field" value={query} placeholder="ID, 제목, 설명" onChange={(event) => setQuery(event.target.value)} />
        </label>
        <Select label="팀" value={filters.team} onChange={(value) => setFilters({ team: value })} options={[["all", "전체"], ...desk.ws.teams.map((team) => [team.id, team.name] as [string, string])]} />
        <Select label="담당" value={filters.assignee} onChange={(value) => setFilters({ assignee: value })} options={[["all", "전체"], ["none", "미지정"], ...desk.ws.people.map((person) => [person.id, person.name] as [string, string])]} />
        <Select label="라벨" value={filters.label} onChange={(value) => setFilters({ label: value })} options={[["all", "전체"], ...desk.ws.labels.map((label) => [label.id, label.name] as [string, string])]} />
        <Select label="프로젝트" value={filters.project} onChange={(value) => setFilters({ project: value })} options={[["all", "전체"], ...desk.ws.projects.map((project) => [project.id, project.name] as [string, string])]} />
        <Select label="Priority" value={filters.priority} onChange={(value) => setFilters({ priority: value })} options={[["all", "전체"], ...PRIORITIES.map((priority) => [priority, PRIORITY_META[priority].en] as [string, string])]} />
        <Select label="Cycle" value={filters.cycle} onChange={(value) => setFilters({ cycle: value })} options={[["all", "전체"], ["none", "없음"], ...desk.ws.cycles.map((cycle) => [cycle.id, cycle.name] as [string, string])]} />
      </div>
      <div className="flex flex-wrap items-center gap-2">
        <Select label="" value={filters.agent} onChange={(value) => setFilters({ agent: value })} options={[["all", "에이전트 전체"], ["none", "사람만"], ["duet", "Duet"], ["grokbot", "Grokbot"]]} />
        <Select label="" value={filters.sort} onChange={(value) => setFilters({ sort: value as SortKey })} options={[["updated", "최근 업데이트"], ["due", "마감"], ["priority", "Priority"], ["id", "ID"]]} />
        <label className="flex items-center gap-2 text-[13px]"><input type="checkbox" checked={filters.stalled} onChange={(event) => setFilters({ stalled: event.target.checked })} />방치만</label>
        <label className="flex items-center gap-2 text-[13px]"><input type="checkbox" checked={filters.hideClosed} onChange={(event) => setFilters({ hideClosed: event.target.checked })} />Done·Canceled 숨기기</label>
        <span className="ml-auto text-[12px] text-muted">{filtered.length}건</span>
      </div>

      {filtered.length === 0 ? <Empty title="이 조건에는 이슈가 없어요" body="필터를 넓히거나 C 로 새 이슈를 만들어 보세요." action={<Button onClick={() => setFilters({ q: "", team: "all", status: [], assignee: "all", label: "all", project: "all", priority: "all", cycle: "all", agent: "all", stalled: false, hideClosed: false })}>필터 지우기</Button>} /> : null}

      {filters.view === "board" && filtered.length > 0 ? (
        <div className="flex gap-3 overflow-x-auto pb-2">
          {columns.map((status) => {
            const items = filtered.filter((issue) => issue.status === status);
            return (
              <section
                key={status}
                className={`column ${over === status ? "drop" : ""}`}
                onDragOver={(event) => { event.preventDefault(); setOver(status); }}
                onDrop={() => { move(dragId, status); setDragId(""); setOver(""); }}
              >
                <header className="mb-2 flex items-baseline justify-between px-1">
                  <div>
                    <p className="text-[13px] font-semibold">{STATUS_META[status].en}</p>
                    <p className="text-[11px] text-muted">{STATUS_META[status].ko}</p>
                  </div>
                  <span className="text-[12px] text-muted">{items.length}</span>
                </header>
                <div className="space-y-2">{items.map(card)}</div>
              </section>
            );
          })}
        </div>
      ) : null}

      {filters.view === "list" && filtered.length > 0 ? (
        <div className="panel overflow-hidden">
          <table className="w-full text-left text-[13px]">
            <thead className="text-[11px] uppercase tracking-wide text-muted">
              <tr className="border-b border-line">
                {["이슈", "Status", "담당", "Priority", "Due", "업데이트"].map((head) => <th key={head} className="px-3 py-2 font-medium">{head}</th>)}
              </tr>
            </thead>
            <tbody>
              {filtered.map((issue, index) => (
                <tr key={issue.id} className={`cursor-pointer border-b border-line last:border-0 ${index === cursor ? "bg-[var(--hover)]" : "hover:bg-[var(--hover)]"}`} onClick={() => { setCursor(index); desk.openIssue(issue.id); }}>
                  <td className="px-3 py-2"><span className="mono text-[11px] text-muted">{issue.id}</span><span className="mt-0.5 block font-medium">{issue.title}</span></td>
                  <td className="px-3 py-2"><StatusPill status={issue.status} /></td>
                  <td className="px-3 py-2">{personById(desk.ws, issue.assigneeId)?.name ?? "미지정"}</td>
                  <td className="px-3 py-2"><PriorityMark priority={issue.priority} /></td>
                  <td className={`px-3 py-2 ${isOverdue(issue) ? "text-[var(--danger)]" : ""}`}>{issue.due ? formatDay(issue.due) : ""}</td>
                  <td className="px-3 py-2 text-muted">{formatWhen(issue.updatedAt)}</td>
                </tr>
              ))}
            </tbody>
          </table>
          <p className="px-3 py-2 text-[11px] text-muted">J / K 로 움직이고 Enter 로 열어요.</p>
        </div>
      ) : null}

      {filters.view === "timeline" && filtered.length > 0 ? <Timeline issues={filtered} onOpen={desk.openIssue} /> : null}

      {filters.view === "table" && filtered.length > 0 ? (
        <div className="space-y-2">
          <div className="flex justify-end">
            <Button onClick={() => setPropOpen((open) => !open)}>속성 추가</Button>
          </div>
          {propOpen ? (
            <form className="panel flex flex-wrap items-end gap-2 p-3" onSubmit={(event) => {
              event.preventDefault();
              desk.dispatch({ type: "createProperty", name: propName, propType: propType, options: propOptions.split(",").map((item) => item.trim()).filter(Boolean) });
              setPropName("");
              setPropOpen(false);
            }}>
              <label className="label">이름<input className="field" value={propName} onChange={(event) => setPropName(event.target.value)} /></label>
              <label className="label">유형
                <select className="select" value={propType} onChange={(event) => setPropType(event.target.value as PropertyType)}>
                  <option value="text">텍스트</option>
                  <option value="number">숫자</option>
                  <option value="select">선택</option>
                  <option value="date">날짜</option>
                  <option value="checkbox">체크</option>
                </select>
              </label>
              {propType === "select" ? <label className="label">보기<input className="field" placeholder="없음, 일부, 넓음" value={propOptions} onChange={(event) => setPropOptions(event.target.value)} /></label> : null}
              <Button variant="primary" type="submit">만들기</Button>
            </form>
          ) : null}
          <div className="panel overflow-auto">
            <table className="w-full min-w-[860px] text-left text-[13px]">
              <thead>
                <tr className="border-b border-line text-[11px] text-muted">
                  {["ID", "제목", "Status", "담당", "Priority", "Due", ...desk.ws.properties.map((property) => property.name)].map((head) => <th key={head} className="px-3 py-2 font-medium">{head}</th>)}
                </tr>
              </thead>
              <tbody>
                {filtered.map((issue) => (
                  <tr key={issue.id} className="border-b border-line last:border-0">
                    <td className="mono px-3 py-2 text-[11px]"><button onClick={() => desk.openIssue(issue.id)}>{issue.id}</button></td>
                    <td className="px-3 py-2 font-medium">{issue.title}</td>
                    <td className="px-3 py-2">
                      <select className="select h-8" value={issue.status} onChange={(event) => desk.dispatch({ type: "updateIssue", id: issue.id, actorId: desk.me.id, patch: { status: event.target.value as Status } })}>
                        {STATUSES.map((status) => <option key={status} value={status}>{STATUS_META[status].en}</option>)}
                      </select>
                    </td>
                    <td className="px-3 py-2">{personById(desk.ws, issue.assigneeId)?.name ?? "미지정"}</td>
                    <td className="px-3 py-2"><PriorityMark priority={issue.priority} /></td>
                    <td className="px-3 py-2">
                      <input className="field h-8" type="date" value={issue.due ?? ""} onChange={(event) => desk.dispatch({ type: "updateIssue", id: issue.id, actorId: desk.me.id, patch: { due: event.target.value || null } })} />
                    </td>
                    {desk.ws.properties.map((property) => {
                      const value = desk.ws.propertyValues.find((item) => item.propertyId === property.id && item.entityId === issue.id)?.value ?? "";
                      const set = (next: string) => desk.dispatch({ type: "setProperty", propertyId: property.id, entityId: issue.id, value: next });
                      return (
                        <td key={property.id} className="px-3 py-2">
                          {property.propType === "checkbox" ? <input type="checkbox" checked={value === "1"} onChange={(event) => set(event.target.checked ? "1" : "")} /> : null}
                          {property.propType === "select" ? (
                            <select className="select h-8" value={value} onChange={(event) => set(event.target.value)}>
                              <option value="">—</option>
                              {property.options.map((option) => <option key={option}>{option}</option>)}
                            </select>
                          ) : null}
                          {property.propType === "text" ? <input className="field h-8" value={value} onChange={(event) => set(event.target.value)} /> : null}
                          {property.propType === "number" ? <input className="field h-8" type="number" value={value} onChange={(event) => set(event.target.value)} /> : null}
                          {property.propType === "date" ? <input className="field h-8" type="date" value={value} onChange={(event) => set(event.target.value)} /> : null}
                        </td>
                      );
                    })}
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
          {desk.ws.properties.length ? (
            <div className="flex flex-wrap gap-2">
              {desk.ws.properties.map((property) => <button key={property.id} className="pill" onClick={() => desk.dispatch({ type: "deleteProperty", id: property.id })}>{property.name} 삭제</button>)}
            </div>
          ) : null}
        </div>
      ) : null}
    </div>
  );
}

function MailStrip() {
  const [mail, setMail] = useState<{ connected: boolean; preview: boolean; threads: { id: string; subject: string; snippet: string }[] } | null>(null);
  useEffect(() => {
    void fetch("/api/integrations/gmail").then((res) => res.json()).then(setMail).catch(() => setMail(null));
  }, []);
  if (!mail) return null;
  return (
    <section className="rounded-2xl border border-line bg-panel px-4 py-3">
      <div className="mb-1 flex items-baseline justify-between">
        <h2 className="text-[14px] font-semibold">메일함</h2>
        <span className="text-[12px] text-muted">{mail.preview ? "예시 · Gmail 연결 전" : mail.connected ? "안 읽은 라벨" : "연결을 확인하지 못했어요"}</span>
      </div>
      <ul className="space-y-1 text-[13px]">
        {mail.threads.slice(0, 3).map((thread) => <li key={thread.id}>{thread.subject}</li>)}
        {mail.threads.length === 0 ? <li className="text-muted">해당하는 메일이 없어요.</li> : null}
      </ul>
    </section>
  );
}

function Select({ label, value, onChange, options }: { label: string; value: string; onChange: (value: string) => void; options: [string, string][] }) {
  const control = (
    <select className="select" value={value} onChange={(event) => onChange(event.target.value)}>
      {options.map(([id, name]) => <option key={id} value={id}>{name}</option>)}
    </select>
  );
  if (!label) return control;
  return <label className="label">{label}{control}</label>;
}

function Timeline({ issues, onOpen }: { issues: Issue[]; onOpen: (id: string) => void }) {
  const start = new Date("2026-11-17T00:00:00+09:00").getTime();
  const end = new Date("2026-12-28T00:00:00+09:00").getTime();
  const span = end - start;
  const pos = (date: string) => {
    const time = new Date(date.length === 10 ? `${date}T09:00:00+09:00` : date).getTime();
    return Math.min(100, Math.max(0, ((time - start) / span) * 100));
  };
  const ticks = ["2026-11-17", "2026-11-24", "2026-12-01", "2026-12-07", "2026-12-15", "2026-12-21", "2026-12-28"];
  return (
    <div className="panel overflow-hidden">
      <div className="relative ml-56 h-8 border-b border-line">
        {ticks.map((tick) => <span key={tick} className="absolute top-2 text-[10px] text-muted" style={{ left: `${pos(tick)}%` }}>{formatDay(tick)}</span>)}
      </div>
      <ul>
        {issues.slice(0, 40).map((issue) => {
          const updated = issue.updatedAt.slice(0, 10);
          const from = issue.due ? Math.min(pos(updated), pos(issue.due)) : pos(updated);
          const to = issue.due ? Math.max(pos(issue.due), from + 1.5) : from + 1.2;
          return (
            <li key={issue.id} className="flex items-center border-b border-line last:border-0">
              <button className="w-56 truncate px-3 py-2 text-left text-[13px]" onClick={() => onOpen(issue.id)}>
                <span className="mono text-[10px] text-muted">{issue.id}</span>
                <span className="block truncate">{issue.title}</span>
              </button>
              <div className="relative h-9 flex-1">
                <button className="absolute top-3 h-3 rounded-full" style={{ left: `${from}%`, width: `${Math.max(to - from, 1.2)}%`, background: issue.status === "done" ? "var(--good)" : "var(--accent)" }} onClick={() => onOpen(issue.id)} aria-label={issue.title} />
              </div>
            </li>
          );
        })}
      </ul>
    </div>
  );
}
