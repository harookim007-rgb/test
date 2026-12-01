"use client";

import Link from "next/link";
import { useSearchParams } from "next/navigation";
import { useState } from "react";
import { PRIORITY_RANK, STATUS_META } from "@/lib/constants";
import { formatDay, todayKST } from "@/lib/format";
import { goalProgress, krProgress } from "@/lib/kpi";
import { isOpen, personName } from "@/lib/query";
import type { Workspace } from "@/lib/types";
import { useDesk } from "./providers";
import { Ring } from "./spark";

export function HomeView() {
  const desk = useDesk();
  const embedOn = useSearchParams().get("embed") === "1";
  const embed = embedOn ? "?embed=1" : "";
  const [scope, setScope] = useState<"mine" | "team">("mine");
  const rings = kpiRings(desk.ws);
  const tasks = desk.ws.issues
    .filter((issue) => isOpen(issue) && (scope === "team" || issue.assigneeId === desk.me.id))
    .slice()
    .sort((a, b) => (PRIORITY_RANK[a.priority] - PRIORITY_RANK[b.priority]) || ((a.due ?? "9999").localeCompare(b.due ?? "9999")));

  return (
    <div className="mx-auto w-full max-w-3xl">
      {embedOn ? null : (
        <header className="mb-8">
          <h1 className="text-[22px] font-semibold tracking-tight">전체 업무</h1>
          <p className="mt-1 text-[13px] text-muted">{todayKST()} · {desk.me.name}</p>
        </header>
      )}

      <section className="grid grid-cols-2 gap-3 sm:grid-cols-4">
        {rings.map((ring) => (
          <Link key={ring.href + ring.label} href={`${ring.href}${embed}`} className="flex min-w-0 flex-col items-center gap-3 rounded-lg border border-line bg-panel px-2 py-5">
            <Ring pct={ring.pct} size={68} />
            <span className="w-full truncate text-center text-[12px] text-muted">{ring.label}</span>
          </Link>
        ))}
      </section>

      <section className="mt-10">
        <div className="mb-3 flex items-center justify-between gap-3">
          <div className="flex items-center gap-4 text-[13px]">
            <button type="button" className={scope === "mine" ? "font-medium text-ink" : "text-muted"} onClick={() => setScope("mine")}>내 업무</button>
            <button type="button" className={scope === "team" ? "font-medium text-ink" : "text-muted"} onClick={() => setScope("team")}>팀 업무</button>
          </div>
          <Link href={`/issues${embed}`} className="text-[12px] text-muted hover:text-ink">모두 보기</Link>
        </div>
        <ul className="overflow-hidden rounded-lg border border-line bg-panel">
          {tasks.slice(0, 12).map((issue) => (
            <li key={issue.id} className="border-b border-line last:border-0">
              <button type="button" className="flex w-full min-w-0 items-center gap-3 px-3 py-2.5 text-left hover:bg-[var(--hover)]" onClick={() => desk.openIssue(issue.id)}>
                <span className="mono w-16 shrink-0 text-[11px] text-faint">{issue.id}</span>
                <span className="min-w-0 flex-1 truncate text-[14px]">{issue.title}</span>
                {scope === "team" ? <span className="hidden shrink-0 text-[12px] text-muted sm:inline">{personName(desk.ws, issue.assigneeId)}</span> : null}
                <span className="shrink-0 text-[12px] text-muted">{STATUS_META[issue.status].en}</span>
                <span className="w-12 shrink-0 text-right text-[12px] text-faint">{issue.due ? formatDay(issue.due) : ""}</span>
              </button>
            </li>
          ))}
          {tasks.length === 0 ? <li className="px-3 py-8 text-center text-[13px] text-muted">열린 업무가 없어요.</li> : null}
        </ul>
      </section>
    </div>
  );
}

function kpiRings(ws: Workspace): { label: string; pct: number; href: string }[] {
  const company = ws.goals.find((goal) => goal.level === "company");
  const top = company ? [{ label: "회사", pct: goalProgress(ws, company), href: `/goals/${company.id}` }] : [];
  const picks = ws.keyResults.slice(0, 3).map((kr) => ({
    label: kr.title,
    pct: krProgress(kr),
    href: `/goals/${kr.goalId}`,
  }));
  return [...top, ...picks].slice(0, 4);
}
