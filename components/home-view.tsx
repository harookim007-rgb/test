"use client";

import Link from "next/link";
import { useEffect, useState } from "react";
import { addDays, formatLongDate, todayKST } from "@/lib/format";
import { attentionCount, goalProgress, krProgress, krStatus, overallProgress, trendPoints } from "@/lib/kpi";
import { isOpen } from "@/lib/query";
import type { Person } from "@/lib/types";
import { useDesk } from "./providers";
import { Ring, Spark, StatusChip } from "./spark";
import { Avatar } from "./ui";

interface CalendarPayload {
  connected: boolean;
  preview: boolean;
  events: { id: string; title: string; start: string }[];
}

export function HomeView() {
  const desk = useDesk();
  const today = todayKST();
  const progress = overallProgress(desk.ws);
  const attention = attentionCount(desk.ws, today);
  const due = desk.ws.issues.filter((issue) => isOpen(issue) && issue.due && issue.due <= addDays(today, 7)).length;
  const company = desk.ws.goals.find((goal) => goal.level === "company");
  const people = desk.ws.people.filter((person) => person.kind === "human" && person.id !== "ops");
  const [calendar, setCalendar] = useState<CalendarPayload | null>(null);

  useEffect(() => {
    void fetch("/api/integrations/calendar").then((res) => res.json()).then(setCalendar).catch(() => setCalendar(null));
  }, []);

  return (
    <div className="mx-auto max-w-6xl space-y-8">
      <header className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <p className="text-[13px] text-muted">{formatLongDate()}</p>
          <h1 className="mt-1 text-[32px] font-semibold tracking-tight">전체 업무</h1>
          <p className="mt-1 text-[14px] text-muted">팀의 목표와 지금 하는 일을 한 화면에서 봐요.</p>
        </div>
        {company ? (
          <Link href={`/goals/${company.id}`} className="flex items-center gap-3 rounded-2xl border border-line bg-panel px-4 py-3">
            <Ring pct={goalProgress(desk.ws, company)} />
            <span>
              <span className="block text-[12px] text-muted">회사 목표</span>
              <span className="block max-w-[220px] text-[14px] font-semibold">{company.title}</span>
            </span>
          </Link>
        ) : null}
      </header>

      <section className="grid gap-3 sm:grid-cols-3">
        <Stat label="전체 진행" value={`${progress}%`} hint="회사 목표 평균" />
        <Stat label="주의 · 이탈" value={String(attention)} hint="손을 볼 KPI" warn={attention > 0} />
        <Stat label="이번 주 마감" value={String(due)} hint="7일 안의 업무" />
      </section>

      {calendar ? (
        <section className="rounded-2xl border border-line bg-panel px-4 py-3">
          <div className="mb-2 flex items-baseline justify-between">
            <h2 className="text-[14px] font-semibold">이번 주 일정</h2>
            {calendar.preview ? <span className="text-[12px] text-muted">예시 · 캘린더 연결 전</span> : <span className="text-[12px] text-muted">Google Calendar</span>}
          </div>
          {calendar.events.length === 0 ? <p className="text-[13px] text-muted">이번 주 일정이 없어요.</p> : (
            <ul className="flex flex-wrap gap-2">
              {calendar.events.slice(0, 4).map((event) => (
                <li key={event.id} className="rounded-full bg-[var(--hover)] px-3 py-1 text-[13px]">{event.title}</li>
              ))}
            </ul>
          )}
        </section>
      ) : null}

      <section className="grid gap-4 md:grid-cols-2 xl:grid-cols-3">
        {people.map((person) => <PersonCard key={person.id} person={person} />)}
      </section>
    </div>
  );
}

function Stat({ label, value, hint, warn = false }: { label: string; value: string; hint: string; warn?: boolean }) {
  return (
    <div className="rounded-2xl border border-line bg-panel px-5 py-4">
      <p className="text-[13px] text-muted">{label}</p>
      <p className={`mt-1 text-[32px] font-semibold tabular-nums tracking-tight ${warn ? "text-[var(--warn)]" : ""}`}>{value}</p>
      <p className="text-[12px] text-muted">{hint}</p>
    </div>
  );
}

function PersonCard({ person }: { person: Person }) {
  const desk = useDesk();
  const kpis = desk.ws.keyResults.filter((kr) => kr.ownerId === person.id).slice(0, 2);
  const tasks = desk.ws.issues.filter((issue) => issue.assigneeId === person.id && isOpen(issue)).slice(0, 3);
  return (
    <article className="rounded-2xl border border-line bg-panel p-4">
      <Link href={`/members/${person.id}`} className="flex items-center gap-3">
        <Avatar person={person} size={36} />
        <span className="min-w-0">
          <span className="block text-[15px] font-semibold">{person.name}</span>
          <span className="block truncate text-[13px] text-muted">{person.role}</span>
        </span>
      </Link>
      <p className="mt-3 text-[13px] leading-relaxed text-muted">{person.focus}</p>
      <div className="mt-4 space-y-3">
        {kpis.map((kr) => (
          <Link key={kr.id} href={`/goals/${kr.goalId}`} className="block">
            <span className="flex items-center justify-between gap-2 text-[13px]">
              <span className="truncate font-medium">{kr.title}</span>
              <StatusChip status={krStatus(kr)} />
            </span>
            <span className="mt-1 block h-1.5 overflow-hidden rounded-full bg-[var(--hover)]">
              <span className="block h-full rounded-full bg-accent" style={{ width: `${krProgress(kr)}%` }} />
            </span>
            <span className="mt-1 flex items-center justify-between text-[11px] text-muted">
              <span>{kr.current}{kr.unit} / {kr.target}{kr.unit}</span>
              <Spark points={trendPoints(desk.ws.checkIns, kr.id)} target={kr.target} />
            </span>
          </Link>
        ))}
        {kpis.length === 0 ? <p className="text-[12px] text-muted">맡은 KPI가 없어요.</p> : null}
      </div>
      <ul className="mt-4 space-y-1 border-t border-line pt-3">
        {tasks.map((issue) => (
          <li key={issue.id}>
            <button className="w-full truncate text-left text-[13px] hover:underline" onClick={() => desk.openIssue(issue.id)}>{issue.title}</button>
          </li>
        ))}
        {tasks.length === 0 ? <li className="text-[12px] text-muted">열린 업무 없음</li> : null}
      </ul>
    </article>
  );
}
