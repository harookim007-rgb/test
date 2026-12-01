"use client";

import Link from "next/link";
import { useState } from "react";
import { krProgress, krStatus } from "@/lib/kpi";
import { isOpen } from "@/lib/query";
import type { TeamId } from "@/lib/types";
import { useDesk } from "./providers";
import { Ring, StatusChip } from "./spark";
import { Avatar, Button } from "./ui";

export function MembersView({ id }: { id?: string }) {
  const desk = useDesk();
  const people = desk.ws.people.filter((person) => person.kind === "human");
  const focus = id ? people.find((person) => person.id === id) : null;
  return (
    <div className="mx-auto max-w-4xl space-y-8">
      <header className="flex flex-wrap items-end justify-between gap-3">
        <div>
          <p className="text-[13px] text-muted">멤버</p>
          <h1 className="mt-1 text-[32px] font-semibold tracking-tight">{focus ? focus.name : "멤버"}</h1>
          <p className="mt-2 text-[14px] text-muted">역할과 주 업무는 여기서 고쳐요. 공개 저장소라 사람 이름 대신 역할로 둬도 됩니다.</p>
        </div>
      </header>
      {focus ? <MemberDetail id={focus.id} /> : (
        <ul className="space-y-3">
          {people.map((person) => (
            <li key={person.id} className="rounded-2xl border border-line bg-panel p-4">
              <div className="mb-3 flex items-center gap-3">
                <Avatar person={person} size={36} />
                <Link href={`/members/${person.id}`} className="font-semibold hover:underline">{person.name}</Link>
              </div>
              <div className="grid gap-2 sm:grid-cols-2">
                <label className="label">이름<input className="field" defaultValue={person.name} onBlur={(event) => desk.dispatch({ type: "updatePerson", id: person.id, patch: { name: event.target.value } })} /></label>
                <label className="label">역할<input className="field" defaultValue={person.role} onBlur={(event) => desk.dispatch({ type: "updatePerson", id: person.id, patch: { role: event.target.value } })} /></label>
                <label className="label sm:col-span-2">주 업무<input className="field" defaultValue={person.focus} onBlur={(event) => desk.dispatch({ type: "updatePerson", id: person.id, patch: { focus: event.target.value } })} /></label>
              </div>
            </li>
          ))}
        </ul>
      )}
      {!focus ? <AddMember /> : null}
    </div>
  );
}

function MemberDetail({ id }: { id: string }) {
  const desk = useDesk();
  const person = desk.ws.people.find((item) => item.id === id);
  if (!person) return <p>멤버가 없어요.</p>;
  const kpis = desk.ws.keyResults.filter((kr) => kr.ownerId === person.id);
  const tasks = desk.ws.issues.filter((issue) => issue.assigneeId === person.id && isOpen(issue));
  return (
    <div className="space-y-6">
      <Link href="/members" className="text-[13px] text-muted">모든 멤버</Link>
      <div className="flex items-center gap-3">
        <Avatar person={person} size={48} />
        <div>
          <p className="text-[20px] font-semibold">{person.role}</p>
          <p className="text-[14px] text-muted">{person.focus}</p>
        </div>
      </div>
      <section className="space-y-2">
        <h2 className="text-[15px] font-semibold">KPI</h2>
        {kpis.map((kr) => (
          <Link key={kr.id} href={`/goals/${kr.goalId}`} className="flex items-center gap-3 rounded-xl border border-line px-3 py-2">
            <span className="min-w-0 flex-1 truncate">{kr.title}</span>
            <StatusChip status={krStatus(kr)} />
            <Ring pct={krProgress(kr)} size={44} />
          </Link>
        ))}
      </section>
      <section className="space-y-2">
        <h2 className="text-[15px] font-semibold">지금 하는 일</h2>
        {tasks.map((issue) => (
          <button key={issue.id} className="block text-left text-[14px] hover:underline" onClick={() => desk.openIssue(issue.id)}>{issue.title}</button>
        ))}
      </section>
    </div>
  );
}

function AddMember() {
  const desk = useDesk();
  const [name, setName] = useState({ name: "", role: "", focus: "", teamId: "ops" as TeamId });
  return (
    <form className="flex flex-wrap gap-2" onSubmit={(event) => {
      event.preventDefault();
      if (!name.name.trim()) return;
      desk.dispatch({ type: "createPerson", person: { name: name.name, role: name.role || "멤버", focus: name.focus, teamId: name.teamId } });
      setName({ name: "", role: "", focus: "", teamId: "ops" });
    }}>
      <input className="field w-32" placeholder="이름 또는 역할" value={name.name} onChange={(event) => setName({ ...name, name: event.target.value })} />
      <input className="field w-36" placeholder="역할" value={name.role} onChange={(event) => setName({ ...name, role: event.target.value })} />
      <input className="field min-w-[180px] flex-1" placeholder="주 업무" value={name.focus} onChange={(event) => setName({ ...name, focus: event.target.value })} />
      <Button type="submit">멤버 추가</Button>
    </form>
  );
}
