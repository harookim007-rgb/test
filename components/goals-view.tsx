"use client";

import Link from "next/link";
import { useState } from "react";
import { fanoutNote } from "./notify-client";
import { goalProgress, krProgress, krStatus, trendPoints } from "@/lib/kpi";
import { personName } from "@/lib/query";
import { useDesk } from "./providers";
import { Ring, Spark, StatusChip } from "./spark";
import { Button } from "./ui";

export function GoalsView({ id }: { id?: string }) {
  const desk = useDesk();
  const focus = id ? desk.ws.goals.find((goal) => goal.id === id) : null;
  const company = desk.ws.goals.filter((goal) => goal.level === "company");
  const rest = desk.ws.goals.filter((goal) => goal.level !== "company");
  const shown = focus ? [focus] : [...company, ...rest];

  return (
    <div className="mx-auto max-w-4xl space-y-8">
      <header>
        <p className="text-[13px] text-muted">목표 · KPI</p>
        <h1 className="mt-1 text-[32px] font-semibold tracking-tight">{focus ? focus.title : "목표"}</h1>
        <p className="mt-2 max-w-xl text-[14px] text-muted">회사 목표 아래에 사람별 목표와 핵심 결과를 둬요. 실적은 달마다 쌓이고, 끝난 업무가 숫자를 올려요.</p>
      </header>
      {shown.map((goal) => {
        const krs = desk.ws.keyResults.filter((kr) => kr.goalId === goal.id);
        return (
          <section key={goal.id} className="space-y-3">
            <div className="flex items-center gap-4">
              <Ring pct={goalProgress(desk.ws, goal)} />
              <div>
                <h2 className="text-[18px] font-semibold">{goal.title}</h2>
                <p className="text-[13px] text-muted">{goal.description}</p>
              </div>
            </div>
            <ul className="space-y-3">
              {krs.map((kr) => <KrRow key={kr.id} krId={kr.id} open={Boolean(focus)} />)}
            </ul>
            {focus ? <AddKr goalId={goal.id} /> : <Link href={`/goals/${goal.id}`} className="text-[13px] text-muted hover:text-ink">체크인</Link>}
          </section>
        );
      })}
    </div>
  );
}

function KrRow({ krId, open }: { krId: string; open: boolean }) {
  const desk = useDesk();
  const kr = desk.ws.keyResults.find((item) => item.id === krId);
  const [value, setValue] = useState("");
  const [comment, setComment] = useState("");
  if (!kr) return null;
  const history = desk.ws.checkIns.filter((item) => item.keyResultId === kr.id).slice().reverse().slice(0, 4);
  const tasks = desk.ws.issues.filter((issue) => issue.keyResultId === kr.id && issue.status !== "canceled");
  const submit = async () => {
    const next = Number(value);
    if (Number.isNaN(next)) return;
    desk.dispatch({ type: "checkIn", keyResultId: kr.id, value: next, comment, actorId: desk.me.id });
    await fanoutNote(`${kr.title} 체크인 ${next}${kr.unit}. ${comment}`.trim());
    setValue("");
    setComment("");
  };
  return (
    <li className="rounded-2xl border border-line bg-panel p-4">
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div>
          <p className="font-medium">{kr.title}</p>
          <p className="mt-1 text-[13px] text-muted">{personName(desk.ws, kr.ownerId)} · {kr.current}{kr.unit} / {kr.target}{kr.unit}{kr.due ? ` · ${kr.due}` : ""}</p>
        </div>
        <StatusChip status={krStatus(kr)} />
      </div>
      <div className="mt-3 h-1.5 overflow-hidden rounded-full bg-[var(--hover)]">
        <div className="h-full rounded-full bg-accent" style={{ width: `${krProgress(kr)}%` }} />
      </div>
      <div className="mt-3 flex items-end justify-between gap-4">
        <Spark points={trendPoints(desk.ws.checkIns, kr.id)} target={kr.target} />
        <span className="text-[12px] text-muted">{krProgress(kr)}%</span>
      </div>
      {open ? (
        <div className="mt-4 space-y-3 border-t border-line pt-4">
          <div className="flex flex-wrap gap-2">
            <input className="field w-28" inputMode="decimal" placeholder="실적" value={value} onChange={(event) => setValue(event.target.value)} />
            <input className="field min-w-0 flex-1" placeholder="이번 달 메모" value={comment} onChange={(event) => setComment(event.target.value)} />
            <Button variant="primary" onClick={() => void submit()}>체크인</Button>
          </div>
          <ul className="space-y-1 text-[13px] text-muted">
            {history.map((item) => <li key={item.id}>{item.period} · {item.value}{kr.unit} · {item.comment}</li>)}
          </ul>
          {tasks.length ? (
            <ul className="space-y-1 text-[13px]">
              {tasks.slice(0, 5).map((issue) => (
                <li key={issue.id}><button className="hover:underline" onClick={() => desk.openIssue(issue.id)}>{issue.id} · {issue.title}</button></li>
              ))}
            </ul>
          ) : null}
        </div>
      ) : null}
    </li>
  );
}

function AddKr({ goalId }: { goalId: string }) {
  const desk = useDesk();
  const [title, setTitle] = useState("");
  const [target, setTarget] = useState("100");
  const [unit, setUnit] = useState("%");
  return (
    <form className="flex flex-wrap gap-2" onSubmit={(event) => {
      event.preventDefault();
      if (!title.trim()) return;
      desk.dispatch({
        type: "createKeyResult",
        actorId: desk.me.id,
        keyResult: { goalId, title, ownerId: desk.me.id, unit, start: 0, current: 0, target: Number(target) || 1, due: null },
      });
      setTitle("");
    }}>
      <input className="field min-w-[180px] flex-1" placeholder="핵심 결과" value={title} onChange={(event) => setTitle(event.target.value)} />
      <input className="field w-24" value={target} onChange={(event) => setTarget(event.target.value)} />
      <input className="field w-16" value={unit} onChange={(event) => setUnit(event.target.value)} />
      <Button type="submit">추가</Button>
    </form>
  );
}
