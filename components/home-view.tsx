"use client";

import Link from "next/link";
import { STATUS_META, STATUSES } from "@/lib/constants";
import { activeCycle, isOpen, personName, projectProgress, triageReason } from "@/lib/query";
import { addDays, formatDay, formatLongDate, formatWhen, greeting, todayKST } from "@/lib/format";
import { useDesk } from "./providers";
import { Button, StatusPill } from "./ui";

export function HomeView() {
  const desk = useDesk();
  const today = todayKST();
  const open = desk.ws.issues.filter(isOpen);
  const mine = open.filter((issue) => issue.assigneeId === desk.me.id);
  const triage = desk.ws.issues.filter((issue) => triageReason(issue));
  const review = open.filter((issue) => issue.status === "in_review");
  const stalled = triage.filter((issue) => triageReason(issue)?.includes("방치"));
  const dueSoon = open.filter((issue) => issue.due && issue.due <= addDays(today, 7)).sort((a, b) => (a.due ?? "").localeCompare(b.due ?? ""));
  const cycle = activeCycle(desk.ws, today);
  const progress = projectProgress(desk.ws).slice(0, 6);
  const counts = STATUSES.map((status) => ({ status, n: desk.ws.issues.filter((issue) => issue.status === status).length }));
  const total = Math.max(1, desk.ws.issues.length);
  const recent = [...desk.ws.activities].sort((a, b) => b.createdAt.localeCompare(a.createdAt)).slice(0, 6);
  const mentions = desk.ws.comments.filter((comment) => comment.mentionIds.includes(desk.me.id)).slice(-4).reverse();
  const cyclePct = cycle ? Math.min(100, Math.max(0, Math.round(((Date.parse(`${today}T00:00:00+09:00`) - Date.parse(`${cycle.start}T00:00:00+09:00`)) / (Date.parse(`${cycle.end}T00:00:00+09:00`) - Date.parse(`${cycle.start}T00:00:00+09:00`))) * 100))) : 0;

  return (
    <div className="space-y-5">
      <header className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <p className="text-[12px] text-muted">{formatLongDate()}</p>
          <h1 className="mt-1 text-[28px] font-semibold tracking-tight">{greeting()}, {desk.me.name}</h1>
          <p className="mt-1 max-w-xl text-[14px] text-muted">열린 일 {open.length}건. 트리아지에 {triage.length}건이 먼저 손을 기다려요.</p>
        </div>
        {cycle ? (
          <Link href="/cycles" className="panel flex items-center gap-3 px-4 py-3">
            <Ring pct={cyclePct} />
            <span>
              <span className="block text-[13px] font-semibold">{cycle.name}</span>
              <span className="block text-[12px] text-muted">{cycle.goal}</span>
            </span>
          </Link>
        ) : null}
      </header>

      <section className="grid grid-cols-2 gap-3 lg:grid-cols-4">
        <Metric href="/issues" label="열린 이슈" value={open.length} hint="Done·Canceled 제외" />
        <Metric href="/triage" label="트리아지" value={triage.length} hint="담당 없음 · 질문 · 방치" warn={triage.length > 0} />
        <Metric href="/issues?status=in_review" label="In Review" value={review.length} hint="검토가 남았어요" />
        <Metric href="/agents" label="방치된 에이전트" value={stalled.length} hint="24시간 이상" warn={stalled.length > 0} />
      </section>

      <section className="grid gap-4 lg:grid-cols-5">
        <div className="panel p-4 lg:col-span-3">
          <div className="mb-3 flex items-center justify-between">
            <h2 className="text-[15px] font-semibold">내 업무</h2>
            <Link href="/my" className="text-[12px] text-muted hover:text-ink">모두 보기</Link>
          </div>
          <ul className="divide-y divide-[var(--line)]">
            {mine.slice(0, 6).map((issue) => (
              <li key={issue.id}>
                <button className="flex w-full items-center gap-3 py-2.5 text-left" onClick={() => desk.openIssue(issue.id)}>
                  <StatusPill status={issue.status} />
                  <span className="min-w-0 flex-1">
                    <span className="block truncate text-[14px] font-medium">{issue.title}</span>
                    <span className="mono text-[11px] text-muted">{issue.id}</span>
                  </span>
                  {issue.due ? <span className="text-[12px] text-muted">{formatDay(issue.due)}</span> : null}
                </button>
              </li>
            ))}
            {mine.length === 0 ? <li className="py-6 text-[13px] text-muted">배정된 열린 일이 없어요.</li> : null}
          </ul>
        </div>
        <div className="panel p-4 lg:col-span-2">
          <h2 className="mb-3 text-[15px] font-semibold">프로젝트</h2>
          <ul className="space-y-3">
            {progress.map((project) => (
              <li key={project.id}>
                <div className="mb-1 flex justify-between text-[12px]">
                  <Link href={`/projects/${project.id}`} className="font-medium hover:underline">{project.name}</Link>
                  <span className="text-muted">{project.done}/{project.total}</span>
                </div>
                <div className="h-1.5 overflow-hidden rounded-full bg-[var(--hover)]">
                  <div className="h-full rounded-full" style={{ width: `${project.pct}%`, background: project.color }} />
                </div>
              </li>
            ))}
          </ul>
        </div>
      </section>

      <section className="grid gap-4 lg:grid-cols-2">
        <div className="panel p-4">
          <h2 className="mb-3 text-[15px] font-semibold">상태</h2>
          <div className="flex h-3 overflow-hidden rounded-full">
            {counts.map((item) => <div key={item.status} style={{ width: `${(item.n / total) * 100}%`, background: barColor(item.status) }} title={`${STATUS_META[item.status].en} ${item.n}`} />)}
          </div>
          <ul className="mt-3 grid grid-cols-2 gap-2 text-[12px]">
            {counts.map((item) => (
              <li key={item.status} className="flex items-center justify-between">
                <span className="inline-flex items-center gap-2"><span className="h-2 w-2 rounded-full" style={{ background: barColor(item.status) }} />{STATUS_META[item.status].en}<span className="text-muted">{STATUS_META[item.status].ko}</span></span>
                <span className="tabular-nums">{item.n}</span>
              </li>
            ))}
          </ul>
        </div>
        <div className="panel p-4">
          <h2 className="mb-3 text-[15px] font-semibold">다가오는 마감</h2>
          <ul className="space-y-2">
            {dueSoon.slice(0, 5).map((issue) => (
              <li key={issue.id}>
                <button className="flex w-full items-center justify-between gap-3 text-left" onClick={() => desk.openIssue(issue.id)}>
                  <span className="truncate text-[13.5px]">{issue.title}</span>
                  <span className={`shrink-0 text-[12px] ${issue.due && issue.due < today ? "text-[var(--danger)]" : "text-muted"}`}>{issue.due}</span>
                </button>
              </li>
            ))}
            {dueSoon.length === 0 ? <li className="text-[13px] text-muted">일주일 안의 마감이 없어요.</li> : null}
          </ul>
          <h2 className="mb-2 mt-5 text-[15px] font-semibold">최근 활동</h2>
          <ul className="space-y-2">
            {recent.map((item) => (
              <li key={item.id} className="text-[12.5px] text-muted">
                <span className="text-ink">{personName(desk.ws, item.actorId)}</span> · {item.message.slice(0, 80)} · {formatWhen(item.createdAt)}
              </li>
            ))}
          </ul>
          {mentions.length ? (
            <p className="mt-3 text-[12px] text-muted">나를 호출한 댓글 {mentions.length}개. 내 업무에서 이어서 봐요.</p>
          ) : null}
        </div>
      </section>
      {desk.offline ? <p className="text-[12px] text-muted">서버에 연결하지 못해서 이 브라우저에 저장된 내용을 보여 드려요.</p> : null}
      <div className="flex gap-2">
        <Button variant="primary" onClick={() => desk.setCreateOpen(true)}>새 이슈</Button>
        <Link href="/docs" className="btn">위키 열기</Link>
      </div>
    </div>
  );
}

function Metric({ href, label, value, hint, warn = false }: { href: string; label: string; value: number; hint: string; warn?: boolean }) {
  return (
    <Link href={href} className="panel block px-4 py-3 hover:border-[var(--accent)]">
      <p className="text-[12px] text-muted">{label}</p>
      <p className={`mt-1 text-[28px] font-semibold tabular-nums tracking-tight ${warn ? "text-[var(--warn)]" : ""}`}>{value}</p>
      <p className="text-[11px] text-muted">{hint}</p>
    </Link>
  );
}

function Ring({ pct }: { pct: number }) {
  const r = 16;
  const c = 2 * Math.PI * r;
  return (
    <svg width="44" height="44" viewBox="0 0 44 44" aria-hidden>
      <circle cx="22" cy="22" r={r} fill="none" stroke="var(--line)" strokeWidth="4" />
      <circle cx="22" cy="22" r={r} fill="none" stroke="var(--accent)" strokeWidth="4" strokeDasharray={`${(c * pct) / 100} ${c}`} strokeLinecap="round" transform="rotate(-90 22 22)" />
    </svg>
  );
}

function barColor(status: string): string {
  if (status === "done") return "var(--good)";
  if (status === "in_progress") return "var(--warn)";
  if (status === "in_review") return "#7c6bd6";
  if (status === "todo") return "var(--info)";
  if (status === "canceled") return "var(--faint)";
  return "var(--line)";
}
