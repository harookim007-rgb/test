"use client";

import Link from "next/link";
import { useEffect, useMemo, useState, type ReactNode } from "react";
import { useRouter } from "next/navigation";
import { STATUS_META, STATUSES, uid } from "@/lib/constants";
import { formatDay, monthMatrix, todayKST } from "@/lib/format";
import { cyclePhase, isAgentWork, isOpen, isOverdue, isStalled, personById, triageReason } from "@/lib/query";
import type { TeamId } from "@/lib/types";
import { useDesk } from "./providers";
import { Avatar, Button, Empty, StatusPill } from "./ui";
import { createSeed, normalize } from "@/lib/seed";
import { isWorkspaceShape } from "@/lib/text";
import type { Workspace } from "@/lib/types";

export function TriageView() {
  const desk = useDesk();
  const items = desk.ws.issues.map((issue) => ({ issue, reason: triageReason(issue) })).filter((item) => item.reason);
  return (
    <PageTitle kicker="Inbox" title="트리아지" body="담당이 없거나, 사람 답이 필요하거나, 에이전트가 오래 멈춰 있거나, Urgent인 일이에요.">
      {items.length === 0 ? <Empty title="비어 있어요" body="지금 손을 기다리는 일이 없어요." /> : (
        <ul className="panel divide-y divide-[var(--line)]">
          {items.map(({ issue, reason }) => (
            <li key={issue.id}>
              <button className="flex w-full items-center gap-3 px-4 py-3 text-left" onClick={() => desk.openIssue(issue.id)}>
                <span className="pill tone-amber shrink-0">{reason}</span>
                <span className="min-w-0 flex-1">
                  <span className="block truncate font-medium">{issue.title}</span>
                  <span className="mono text-[11px] text-muted">{issue.id} · {personById(desk.ws, issue.assigneeId)?.name ?? "미지정"}</span>
                </span>
                <StatusPill status={issue.status} />
              </button>
            </li>
          ))}
        </ul>
      )}
    </PageTitle>
  );
}

export function MyView() {
  const desk = useDesk();
  const mine = desk.ws.issues.filter((issue) => issue.assigneeId === desk.me.id && isOpen(issue));
  const questions = desk.ws.issues.filter((issue) => issue.question && !issue.question.answer && issue.question.toId === desk.me.id);
  const mentions = desk.ws.comments.filter((comment) => comment.mentionIds.includes(desk.me.id)).slice().reverse().slice(0, 8);
  return (
    <PageTitle kicker="My Tasks" title={`${desk.me.name}의 일`} body="지금 보는 사람 기준이에요. 오른쪽 위에서 사람을 바꿀 수 있어요.">
      {questions.length ? (
        <section className="mb-4">
          <h2 className="mb-2 text-[14px] font-semibold">나에게 온 질문</h2>
          <ul className="space-y-2">
            {questions.map((issue) => (
              <li key={issue.id} className="panel px-3 py-2">
                <button className="text-left" onClick={() => desk.openIssue(issue.id)}>
                  <span className="block font-medium">{issue.question?.text}</span>
                  <span className="text-[12px] text-muted">{issue.id}</span>
                </button>
              </li>
            ))}
          </ul>
        </section>
      ) : null}
      <div className="grid gap-3 md:grid-cols-2 xl:grid-cols-3">
        {STATUSES.filter((status) => status !== "done" && status !== "canceled").map((status) => {
          const items = mine.filter((issue) => issue.status === status);
          return (
            <section key={status} className="panel p-3">
              <h2 className="mb-2 text-[13px] font-semibold">{STATUS_META[status].en} <span className="text-muted">{items.length}</span></h2>
              <ul className="space-y-2">
                {items.map((issue) => (
                  <li key={issue.id}><button className="card" onClick={() => desk.openIssue(issue.id)}><span className="mono text-[11px] text-muted">{issue.id}</span><span className="mt-1 block font-medium">{issue.title}</span>{issue.due ? <span className={`mt-1 block text-[12px] ${isOverdue(issue) ? "text-[var(--danger)]" : "text-muted"}`}>{formatDay(issue.due)}</span> : null}</button></li>
                ))}
                {items.length === 0 ? <li className="text-[12px] text-muted">없음</li> : null}
              </ul>
            </section>
          );
        })}
      </div>
      {mentions.length ? (
        <section className="mt-4">
          <h2 className="mb-2 text-[14px] font-semibold">호출</h2>
          <ul className="space-y-1 text-[13px]">
            {mentions.map((comment) => <li key={comment.id}><button className="hover:underline" onClick={() => desk.openIssue(comment.issueId)}>{comment.body}</button></li>)}
          </ul>
        </section>
      ) : null}
    </PageTitle>
  );
}

export function ProjectsView() {
  const desk = useDesk();
  const router = useRouter();
  const [open, setOpen] = useState(false);
  const [name, setName] = useState("");
  const [teamId, setTeamId] = useState<TeamId>("ops");
  const [description, setDescription] = useState("");
  return (
    <PageTitle kicker="Projects" title="프로젝트" body="진행률은 취소된 이슈를 빼고, 완료 비율로 계산해요." action={<Button variant="primary" onClick={() => setOpen(true)}>새 프로젝트</Button>}>
      <div className="grid gap-3 md:grid-cols-2">
        {desk.ws.projects.map((project) => {
          const issues = desk.ws.issues.filter((issue) => issue.projectId === project.id && issue.status !== "canceled");
          const done = issues.filter((issue) => issue.status === "done").length;
          const pct = issues.length ? Math.round((done / issues.length) * 100) : 0;
          const lead = personById(desk.ws, project.leadId);
          return (
            <Link key={project.id} href={`/projects/${project.id}`} className="panel block overflow-hidden">
              <span className="block h-1.5" style={{ background: project.color }} />
              <span className="block p-4">
                <span className="flex items-center justify-between gap-2">
                  <span className="text-[16px] font-semibold">{project.name}</span>
                  <Avatar person={lead} />
                </span>
                <span className="mt-1 block text-[13px] text-muted">{project.description}</span>
                <span className="mt-3 block h-1.5 overflow-hidden rounded-full bg-[var(--hover)]"><span className="block h-full" style={{ width: `${pct}%`, background: project.color }} /></span>
                <span className="mt-2 block text-[12px] text-muted">{done}/{issues.length} 완료 · {desk.ws.teams.find((team) => team.id === project.teamId)?.name}</span>
              </span>
            </Link>
          );
        })}
      </div>
      {open ? (
        <form className="panel mt-4 grid gap-2 p-4 md:grid-cols-2" onSubmit={(event) => {
          event.preventDefault();
          const id = uid("prj");
          desk.dispatch({ type: "createProject", id, name, teamId, description, actorId: desk.me.id });
          setOpen(false);
          router.push(`/projects/${id}`);
        }}>
          <label className="label md:col-span-2">이름<input className="field" value={name} onChange={(event) => setName(event.target.value)} /></label>
          <label className="label">팀<select className="select" value={teamId} onChange={(event) => setTeamId(event.target.value as TeamId)}>{desk.ws.teams.map((team) => <option key={team.id} value={team.id}>{team.name}</option>)}</select></label>
          <label className="label">설명<input className="field" value={description} onChange={(event) => setDescription(event.target.value)} /></label>
          <div className="md:col-span-2"><Button variant="primary" type="submit">만들기</Button></div>
        </form>
      ) : null}
    </PageTitle>
  );
}

export function ProjectDetail({ id }: { id: string }) {
  const desk = useDesk();
  const project = desk.ws.projects.find((item) => item.id === id);
  if (!project) return <Empty title="프로젝트가 없어요" body="목록으로 돌아가 다른 프로젝트를 골라 주세요." />;
  const issues = desk.ws.issues.filter((issue) => issue.projectId === project.id);
  return (
    <div className="space-y-4">
      <Link href="/projects" className="text-[12px] text-muted">프로젝트</Link>
      <div className="flex items-center gap-3">
        <span className="h-8 w-2 rounded-full" style={{ background: project.color }} />
        <input className="field text-[24px] font-semibold" value={project.name} onChange={(event) => desk.dispatch({ type: "updateProject", id, patch: { name: event.target.value } })} />
      </div>
      <textarea className="field min-h-20" value={project.description} onChange={(event) => desk.dispatch({ type: "updateProject", id, patch: { description: event.target.value } })} />
      <div className="grid gap-2 sm:grid-cols-3">
        <label className="label">상태
          <select className="select" value={project.status} onChange={(event) => desk.dispatch({ type: "updateProject", id, patch: { status: event.target.value as typeof project.status } })}>
            <option value="planned">예정</option><option value="active">진행</option><option value="paused">멈춤</option><option value="done">완료</option>
          </select>
        </label>
        <label className="label">리드
          <select className="select" value={project.leadId ?? ""} onChange={(event) => desk.dispatch({ type: "updateProject", id, patch: { leadId: event.target.value || null } })}>
            <option value="">없음</option>
            {desk.ws.people.filter((person) => person.kind === "human").map((person) => <option key={person.id} value={person.id}>{person.name}</option>)}
          </select>
        </label>
        <label className="label">팀
          <select className="select" value={project.teamId} onChange={(event) => desk.dispatch({ type: "updateProject", id, patch: { teamId: event.target.value as TeamId } })}>
            {desk.ws.teams.map((team) => <option key={team.id} value={team.id}>{team.name}</option>)}
          </select>
        </label>
      </div>
      <ul className="panel divide-y divide-[var(--line)]">
        {issues.map((issue) => (
          <li key={issue.id}><button className="flex w-full items-center gap-3 px-3 py-2 text-left" onClick={() => desk.openIssue(issue.id)}><StatusPill status={issue.status} /><span className="truncate">{issue.title}</span></button></li>
        ))}
      </ul>
    </div>
  );
}

export function CyclesView() {
  const desk = useDesk();
  const today = todayKST();
  const [open, setOpen] = useState(false);
  const [name, setName] = useState("");
  const [goal, setGoal] = useState("");
  const [start, setStart] = useState(today);
  const [end, setEnd] = useState(today);
  const [pick, setPick] = useState<Record<string, string>>({});
  return (
    <PageTitle kicker="Cycles" title="사이클" body="기간으로 진행, 예정, 종료가 갈려요. 이슈의 Cycle 필드와 여기가 같은 데이터예요." action={<Button variant="primary" onClick={() => setOpen((value) => !value)}>새 사이클</Button>}>
      {open ? (
        <form className="panel mb-4 grid gap-2 p-4 md:grid-cols-2" onSubmit={(event) => {
          event.preventDefault();
          desk.dispatch({ type: "createCycle", id: uid("cyc"), name, goal, start, end });
          setOpen(false);
          setName("");
          setGoal("");
        }}>
          <label className="label">이름<input className="field" value={name} onChange={(event) => setName(event.target.value)} /></label>
          <label className="label">목표<input className="field" value={goal} onChange={(event) => setGoal(event.target.value)} /></label>
          <label className="label">시작<input className="field" type="date" value={start} onChange={(event) => setStart(event.target.value)} /></label>
          <label className="label">끝<input className="field" type="date" value={end} onChange={(event) => setEnd(event.target.value)} /></label>
          <Button variant="primary" type="submit">만들기</Button>
        </form>
      ) : null}
      <div className="space-y-4">
        {desk.ws.cycles.map((cycle) => {
          const phase = cyclePhase(cycle, today);
          const issues = desk.ws.issues.filter((issue) => issue.cycleId === cycle.id);
          const done = issues.filter((issue) => issue.status === "done").length;
          return (
            <section key={cycle.id} className="panel p-4">
              <div className="flex flex-wrap items-start justify-between gap-2">
                <div>
                  <p className="text-[12px] text-muted">{phase === "active" ? "진행 중" : phase === "upcoming" ? "예정" : "종료"} · {cycle.start} → {cycle.end}</p>
                  <h2 className="text-[18px] font-semibold">{cycle.name}</h2>
                  <p className="text-[13px] text-muted">{cycle.goal}</p>
                </div>
                <p className="text-[13px]">{done}/{issues.length} 완료</p>
              </div>
              <ul className="mt-3 divide-y divide-[var(--line)]">
                {issues.slice(0, 8).map((issue) => <li key={issue.id}><button className="flex w-full items-center gap-2 py-1.5 text-left text-[13px]" onClick={() => desk.openIssue(issue.id)}><StatusPill status={issue.status} />{issue.title}</button></li>)}
              </ul>
              <div className="mt-3 flex gap-2">
                <select className="select" value={pick[cycle.id] ?? ""} onChange={(event) => setPick({ ...pick, [cycle.id]: event.target.value })}>
                  <option value="">이슈를 이 사이클에</option>
                  {desk.ws.issues.filter((issue) => issue.cycleId !== cycle.id && isOpen(issue)).map((issue) => <option key={issue.id} value={issue.id}>{issue.id} {issue.title}</option>)}
                </select>
                <Button onClick={() => { const id = pick[cycle.id]; if (!id) return; desk.dispatch({ type: "updateIssue", id, actorId: desk.me.id, patch: { cycleId: cycle.id } }); }}>넣기</Button>
              </div>
            </section>
          );
        })}
      </div>
    </PageTitle>
  );
}

export function AgentsView() {
  const desk = useDesk();
  const items = desk.ws.issues.filter((issue) => isAgentWork(issue, desk.ws));
  const stalled = items.filter((issue) => isStalled(issue));
  const queue = desk.ws.issues.filter((issue) => isOpen(issue) && !issue.agentId).slice(0, 6);
  return (
    <PageTitle kicker="Agents" title="에이전트 보드" body="Duet와 Grokbot이 맡은 일, 질문, 반납, 24시간 방치를 봐요.">
      {stalled.length ? <p className="mb-3 rounded-xl bg-[var(--warn-soft)] px-3 py-2 text-[13px] text-[var(--warn)]">방치 {stalled.length}건. 진행이 없으면 사람에게 되돌리는 게 좋아요.</p> : null}
      <div className="flex gap-3 overflow-x-auto pb-2">
        {STATUSES.map((status) => {
          const column = items.filter((issue) => issue.status === status);
          return (
            <section key={status} className="column">
              <p className="mb-2 text-[13px] font-semibold">{STATUS_META[status].en} <span className="text-muted">{column.length}</span></p>
              <div className="space-y-2">
                {column.map((issue) => (
                  <button key={issue.id} className="card" data-stalled={isStalled(issue)} onClick={() => desk.openIssue(issue.id)}>
                    <span className="mono text-[11px] text-muted">{issue.id}</span>
                    <span className="mt-1 block text-left font-medium">{issue.title}</span>
                    <span className="mt-1 block text-[12px] text-muted">{personById(desk.ws, issue.agentId)?.name ?? "반납됨"}{issue.question && !issue.question.answer ? " · 질문" : ""}</span>
                  </button>
                ))}
              </div>
            </section>
          );
        })}
      </div>
      <h2 className="mb-2 mt-6 text-[15px] font-semibold">맡길 수 있는 일</h2>
      <ul className="grid gap-2 md:grid-cols-2">
        {queue.map((issue) => (
          <li key={issue.id} className="panel flex items-center justify-between gap-2 px-3 py-2">
            <button className="min-w-0 truncate text-left text-[13px]" onClick={() => desk.openIssue(issue.id)}>{issue.title}</button>
            <span className="flex shrink-0 gap-1">
              <Button onClick={() => desk.dispatch({ type: "claim", id: issue.id, agentId: "duet", actorId: desk.me.id })}>Duet</Button>
              <Button onClick={() => desk.dispatch({ type: "claim", id: issue.id, agentId: "grokbot", actorId: desk.me.id })}>Grokbot</Button>
            </span>
          </li>
        ))}
      </ul>
    </PageTitle>
  );
}

export function CalendarView() {
  const desk = useDesk();
  const today = todayKST();
  const [cursor, setCursor] = useState(() => today.slice(0, 7));
  const [year, month] = cursor.split("-").map(Number);
  const weeks = useMemo(() => monthMatrix(year, month), [year, month]);
  const shift = (delta: number) => {
    const date = new Date(Date.UTC(year, month - 1 + delta, 1));
    setCursor(date.toISOString().slice(0, 7));
  };
  return (
    <PageTitle kicker="Calendar" title="캘린더" body="마감일이 있는 이슈만 날짜에 올라가요.">
      <div className="mb-3 flex items-center justify-between">
        <Button onClick={() => shift(-1)}>이전</Button>
        <h2 className="text-[16px] font-semibold">{year}년 {month}월</h2>
        <Button onClick={() => shift(1)}>다음</Button>
      </div>
      <div className="panel overflow-hidden">
        <div className="grid grid-cols-7 border-b border-line text-center text-[11px] text-muted">
          {["일", "월", "화", "수", "목", "금", "토"].map((day) => <div key={day} className="py-2">{day}</div>)}
        </div>
        {weeks.map((week) => (
          <div key={week[0].date} className="grid grid-cols-7 border-b border-line last:border-0">
            {week.map((cell) => {
              const items = desk.ws.issues.filter((issue) => issue.due === cell.date);
              return (
                <div key={cell.date} className={`min-h-24 border-r border-line p-1 last:border-0 ${cell.inMonth ? "" : "opacity-40"} ${cell.date === today ? "bg-[var(--accent-soft)]" : ""}`}>
                  <p className="text-[11px] text-muted">{Number(cell.date.slice(8))}</p>
                  <ul className="space-y-1">
                    {items.slice(0, 3).map((issue) => <li key={issue.id}><button className="w-full truncate rounded bg-panel px-1 text-left text-[11px]" onClick={() => desk.openIssue(issue.id)}>{issue.title}</button></li>)}
                    {items.length > 3 ? <li className="text-[10px] text-muted">+{items.length - 3}</li> : null}
                  </ul>
                </div>
              );
            })}
          </div>
        ))}
      </div>
    </PageTitle>
  );
}

export function WorkloadView() {
  const desk = useDesk();
  const rows = desk.ws.people.map((person) => {
    const issues = desk.ws.issues.filter((issue) => issue.assigneeId === person.id && isOpen(issue));
    const points = issues.reduce((sum, issue) => sum + (issue.estimate ?? 1), 0);
    const overdue = issues.filter((issue) => isOverdue(issue)).length;
    return { person, issues, points, overdue };
  });
  return (
    <PageTitle kicker="Workload" title="워크로드" body="열린 이슈의 Estimate를 더해요. 추정이 없으면 1로 봐요. 8을 넘으면 한 사람에게 몰린 신호예요.">
      <ul className="space-y-3">
        {rows.map((row) => (
          <li key={row.person.id} className="panel p-4">
            <div className="mb-2 flex items-center gap-2">
              <Avatar person={row.person} />
              <div className="min-w-0 flex-1">
                <p className="font-semibold">{row.person.name} <span className="text-[12px] font-normal text-muted">{row.person.role}</span></p>
                <p className="text-[12px] text-muted">{row.issues.length}건 · {row.points}점{row.overdue ? ` · 지난 마감 ${row.overdue}` : ""}</p>
              </div>
            </div>
            <div className="h-2 overflow-hidden rounded-full bg-[var(--hover)]">
              <div className="h-full rounded-full" style={{ width: `${Math.min(100, (row.points / 8) * 100)}%`, background: row.points > 8 ? "var(--danger)" : "var(--accent)" }} />
            </div>
            <ul className="mt-2 flex flex-wrap gap-1">
              {row.issues.slice(0, 6).map((issue) => <li key={issue.id}><button className="pill" onClick={() => desk.openIssue(issue.id)}>{issue.id}</button></li>)}
            </ul>
          </li>
        ))}
      </ul>
    </PageTitle>
  );
}

export function SettingsView() {
  const desk = useDesk();
  const [notion, setNotion] = useState<{ token: boolean; envDatabase: boolean; envParent: boolean; envDocs: boolean } | null>(null);
  const [auth, setAuth] = useState<{ required: boolean } | null>(null);
  const [busy, setBusy] = useState("");
  const [message, setMessage] = useState("");
  const [parent, setParent] = useState(desk.ws.integration.docsParentPageId ?? "");
  const [databaseId, setDatabaseId] = useState(desk.ws.integration.issuesDatabaseId ?? "");

  useEffect(() => {
    void fetch("/api/notion/status").then((res) => res.json()).then(setNotion).catch(() => setNotion(null));
    void fetch("/api/auth").then((res) => res.json()).then(setAuth).catch(() => setAuth(null));
  }, []);

  const run = async (url: string, body: Record<string, unknown>) => {
    setBusy(url);
    setMessage("");
    const res = await fetch(url, { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify(body) });
    const data = await res.json();
    setBusy("");
    if (!res.ok) { setMessage(data.error || "실패했어요."); return data; }
    if (data.state) desk.dispatch({ type: "replace", state: data.state, persist: true });
    if (data.databaseId) {
      setDatabaseId(data.databaseId);
      desk.dispatch({ type: "setIntegration", patch: { issuesDatabaseId: data.databaseId } });
    }
    if (data.report) {
      const report = data.report as { created: number; updated: number; pulled: number; unchanged: number; errors: string[] };
      setMessage(`만들 ${report.created} · 갱신 ${report.updated} · 가져옴 ${report.pulled} · 그대로 ${report.unchanged}${report.errors.length ? ` · 오류 ${report.errors.join(" / ")}` : ""}`);
    } else if (data.databaseId) setMessage("데이터베이스를 만들었어요. 이제 이슈 동기화를 누르면 돼요.");
    return data;
  };

  const saveLabel = desk.persistence === "postgres" ? "Postgres에 저장해요." : desk.persistence === "sqlite" ? "이 컴퓨터의 SQLite에 저장해요." : "이 브라우저에만 저장해요. 데이터베이스를 연결하면 팀이 같이 봐요.";

  return (
    <PageTitle kicker="Settings" title="설정" body={saveLabel}>
      <div className="grid gap-4 lg:grid-cols-2">
        <section className="panel space-y-2 p-4">
          <h2 className="font-semibold">입장</h2>
          <p className="text-[13px] text-muted">{auth?.required ? "팀 패스코드가 켜져 있어요. 값은 화면에 나오지 않아요." : "TEAM_PASSCODE가 비어 있어서 누구나 들어올 수 있어요. 공개 주소라면 환경 변수로 막아 주세요."}</p>
          <Button onClick={async () => { await fetch("/api/auth", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ logout: true }) }); window.location.href = "/login"; }}>나가기</Button>
        </section>
        <section className="panel space-y-2 p-4">
          <h2 className="font-semibold">백업</h2>
          <p className="text-[13px] text-muted">연락처나 금액이 들어가지 않게, 내보내는 파일도 같은 규칙을 지켜 주세요.</p>
          <div className="flex flex-wrap gap-2">
            <Button onClick={() => {
              const blob = new Blob([JSON.stringify(desk.ws, null, 2)], { type: "application/json" });
              const url = URL.createObjectURL(blob);
              const a = document.createElement("a");
              a.href = url;
              a.download = "ark-desk.json";
              a.click();
              URL.revokeObjectURL(url);
            }}>JSON 내보내기</Button>
            <label className="btn">
              JSON 가져오기
              <input type="file" accept="application/json" className="hidden" onChange={async (event) => {
                const file = event.target.files?.[0];
                if (!file) return;
                try {
                  const parsed = JSON.parse(await file.text());
                  if (!isWorkspaceShape(parsed)) { setMessage("워크스페이스 형식이 아니에요."); return; }
                  desk.dispatch({ type: "replace", state: normalize(parsed as Workspace), persist: true });
                  setMessage("가져왔어요.");
                } catch {
                  setMessage("파일을 읽지 못했어요.");
                }
              }} />
            </label>
            <Button variant="danger" onClick={() => { if (window.confirm("처음 예시 데이터로 되돌릴까요? 지금 변경은 지워져요.")) desk.dispatch({ type: "replace", state: createSeed(), persist: true }); }}>예시로 되돌리기</Button>
          </div>
        </section>
        <section className="panel space-y-3 p-4 lg:col-span-2">
          <h2 className="font-semibold">Notion</h2>
          <p className="text-[13px] text-muted">
            토큰은 환경 변수 `NOTION_TOKEN`으로만 둬요. {notion?.token ? "서버에서 토큰을 감지했어요." : "토큰이 없어서 동기화 버튼은 안내만 하고 끝나요."}
            {notion?.envDatabase ? " 이슈 데이터베이스 ID는 환경 변수가 우선이에요." : ""}
          </p>
          <div className="grid gap-2 md:grid-cols-2">
            <label className="label">문서·스키마 상위 페이지 ID
              <input className="field" value={parent} onChange={(event) => setParent(event.target.value)} onBlur={() => desk.dispatch({ type: "setIntegration", patch: { docsParentPageId: parent.trim() || null } })} placeholder="32자리 ID" />
            </label>
            <label className="label">이슈 데이터베이스 ID
              <input className="field" value={databaseId} onChange={(event) => setDatabaseId(event.target.value)} onBlur={() => desk.dispatch({ type: "setIntegration", patch: { issuesDatabaseId: databaseId.trim() || null } })} />
            </label>
          </div>
          <div className="flex flex-wrap gap-2">
            <Button disabled={!!busy} onClick={() => run("/api/notion/schema", { parentPageId: parent })}>스키마 만들기</Button>
            <Button disabled={!!busy} onClick={() => run("/api/notion/sync", { state: desk.ws })}>이슈 동기화</Button>
            <Button disabled={!!busy} onClick={() => run("/api/notion/docs", { state: desk.ws, direction: "export" })}>문서 내보내기</Button>
            <Button disabled={!!busy} onClick={() => run("/api/notion/docs", { state: desk.ws, direction: "import" })}>문서 가져오기</Button>
          </div>
          {busy ? <p className="text-[12px] text-muted">Notion과 이야기하는 중이에요. 이슈가 많으면 조금 걸려요. 중간에 끊겨도 다시 누르면 이어서 해요.</p> : null}
          {message ? <p className="text-[13px]">{message}</p> : null}
        </section>
      </div>
      </PageTitle>
  );
}

function PageTitle({ kicker, title, body, action, children }: { kicker: string; title: string; body: string; action?: ReactNode; children: ReactNode }) {
  return (
    <div className="space-y-4">
      <header className="flex flex-wrap items-end justify-between gap-3">
        <div>
          <p className="text-[12px] text-muted">{kicker}</p>
          <h1 className="text-[26px] font-semibold tracking-tight">{title}</h1>
          <p className="mt-1 max-w-2xl text-[13.5px] text-muted">{body}</p>
        </div>
        {action}
      </header>
      {children}
    </div>
  );
}
