"use client";

import Link from "next/link";
import { useEffect, useMemo, useState } from "react";
import { INTENT_META, PRIORITIES, PRIORITY_META, STATUSES, STATUS_META } from "@/lib/constants";
import { formatWhen, todayKST } from "@/lib/format";
import { isOverdue, isStalled, personName } from "@/lib/query";
import type { CommentIntent, Priority, Status, TeamId } from "@/lib/types";
import { useDesk } from "./providers";
import { Avatar, Button, PriorityMark, StatusPill } from "./ui";

export function IssueDrawer() {
  const desk = useDesk();
  const issue = desk.ws.issues.find((item) => item.id === desk.issueId) ?? null;
  const [title, setTitle] = useState("");
  const [description, setDescription] = useState("");
  const [comment, setComment] = useState("");
  const [intent, setIntent] = useState<CommentIntent>("update");
  const [check, setCheck] = useState("");
  const [sub, setSub] = useState("");
  const [askTo, setAskTo] = useState("haru");
  const [askText, setAskText] = useState("");
  const [askOpts, setAskOpts] = useState("A) 예, B) 아니오");
  const [handoff, setHandoff] = useState("");
  const [labelName, setLabelName] = useState("");
  const [confirmDelete, setConfirmDelete] = useState(false);

  useEffect(() => {
    if (!issue) return;
    setTitle(issue.title);
    setDescription(issue.description);
    setComment("");
    setConfirmDelete(false);
  }, [issue?.id]);

  const mentions = useMemo(() => {
    const match = comment.match(/@([^\s@]*)$/);
    if (!match) return [];
    const q = match[1].toLowerCase();
    return desk.ws.people.filter((person) => person.name.toLowerCase().includes(q)).slice(0, 5);
  }, [comment, desk.ws.people]);

  if (!desk.issueId) return null;

  const close = () => desk.openIssue(null);
  if (!issue) {
    return (
      <aside className="fixed inset-y-0 right-0 z-40 flex w-full flex-col border-l border-line bg-panel p-5 sm:w-[440px]">
        <p>이 이슈를 찾지 못했어요.</p>
        <Button className="mt-3" onClick={close}>닫기</Button>
      </aside>
    );
  }

  const patch = (next: Parameters<typeof desk.dispatch>[0] extends infer A ? A extends { type: "updateIssue"; patch: infer P } ? P : never : never) => {
    desk.dispatch({ type: "updateIssue", id: issue.id, actorId: desk.me.id, patch: next });
  };
  const comments = desk.ws.comments.filter((item) => item.issueId === issue.id).slice().reverse();
  const checks = desk.ws.checklist.filter((item) => item.issueId === issue.id).sort((a, b) => a.position - b.position);
  const children = desk.ws.issues.filter((item) => item.parentId === issue.id);
  const links = desk.ws.links.filter((item) => item.issueId === issue.id);
  const stalled = isStalled(issue);
  const activities = desk.ws.activities.filter((item) => item.issueId === issue.id).slice().reverse().slice(0, 12);

  const sendComment = () => {
    if (!comment.trim()) return;
    desk.dispatch({ type: "comment", issueId: issue.id, actorId: desk.me.id, body: comment, intent });
    setComment("");
  };

  return (
    <div className="fixed inset-0 z-40 flex justify-end bg-black/30" onMouseDown={close}>
      <aside className="flex h-full w-full flex-col overflow-auto border-l border-line bg-panel sm:w-[460px]" onMouseDown={(event) => event.stopPropagation()} role="dialog" aria-label={issue.id}>
        <div className="sticky top-0 z-10 flex items-center justify-between gap-2 border-b border-line bg-panel px-4 py-3">
          <div className="min-w-0">
            <p className="mono text-[12px] text-muted">{issue.id}</p>
            <div className="mt-1 flex flex-wrap items-center gap-1.5">
              <StatusPill status={issue.status} />
              <PriorityMark priority={issue.priority} />
              {issue.inferred ? <span className="pill">상태 추정</span> : null}
              {stalled ? <span className="pill tone-amber">방치</span> : null}
            </div>
          </div>
          <Button variant="ghost" onClick={close}>닫기</Button>
        </div>
        <div className="space-y-4 px-4 py-4">
          <input className="field text-[16px] font-semibold" value={title} onChange={(event) => setTitle(event.target.value)} onBlur={() => { if (title.trim() && title !== issue.title) patch({ title: title.trim() }); }} />
          <textarea className="field min-h-24" value={description} onChange={(event) => setDescription(event.target.value)} onBlur={() => { if (description !== issue.description) patch({ description }); }} />
          {stalled ? <p className="rounded-xl bg-[var(--warn-soft)] px-3 py-2 text-[13px] text-[var(--warn)]">에이전트가 맡은 뒤 24시간 넘게 업데이트가 없어요.</p> : null}

          <div className="grid grid-cols-2 gap-2">
            <label className="label">Status
              <select className="select" value={issue.status} onChange={(event) => patch({ status: event.target.value as Status })}>
                {STATUSES.map((status) => <option key={status} value={status}>{STATUS_META[status].en}</option>)}
              </select>
            </label>
            <label className="label">Priority
              <select className="select" value={issue.priority} onChange={(event) => patch({ priority: event.target.value as Priority })}>
                {PRIORITIES.map((priority) => <option key={priority} value={priority}>{PRIORITY_META[priority].en}</option>)}
              </select>
            </label>
            <label className="label">담당
              <select className="select" value={issue.assigneeId ?? ""} onChange={(event) => patch({ assigneeId: event.target.value || null })}>
                <option value="">미지정</option>
                {desk.ws.people.map((person) => <option key={person.id} value={person.id}>{person.name}</option>)}
              </select>
            </label>
            <label className="label">팀
              <select className="select" value={issue.teamId} onChange={(event) => patch({ teamId: event.target.value as TeamId })}>
                {desk.ws.teams.map((team) => <option key={team.id} value={team.id}>{team.name}</option>)}
              </select>
            </label>
            <label className="label">프로젝트
              <select className="select" value={issue.projectId ?? ""} onChange={(event) => patch({ projectId: event.target.value || null })}>
                <option value="">없음</option>
                {desk.ws.projects.map((project) => <option key={project.id} value={project.id}>{project.name}</option>)}
              </select>
            </label>
            <label className="label">Cycle
              <select className="select" value={issue.cycleId ?? ""} onChange={(event) => patch({ cycleId: event.target.value || null })}>
                <option value="">없음</option>
                {desk.ws.cycles.map((cycle) => <option key={cycle.id} value={cycle.id}>{cycle.name}</option>)}
              </select>
            </label>
            <label className="label">KPI
              <select className="select" value={issue.keyResultId ?? ""} onChange={(event) => patch({ keyResultId: event.target.value || null, kpiContribution: event.target.value ? issue.kpiContribution ?? 1 : null })}>
                <option value="">연결 없음</option>
                {desk.ws.keyResults.map((kr) => <option key={kr.id} value={kr.id}>{kr.title}</option>)}
              </select>
            </label>
            <label className="label">Due
              <input className="field" type="date" value={issue.due ?? ""} onChange={(event) => patch({ due: event.target.value || null })} />
            </label>
            <label className="label">Estimate
              <select className="select" value={issue.estimate ?? ""} onChange={(event) => patch({ estimate: event.target.value ? Number(event.target.value) : null })}>
                <option value="">없음</option>
                {[1, 2, 3, 5, 8].map((point) => <option key={point} value={point}>{point}</option>)}
              </select>
            </label>
          </div>
          {issue.due && isOverdue(issue, todayKST()) ? <p className="text-[12px] text-[var(--danger)]">마감이 지났어요.</p> : null}

          <div>
            <p className="mb-1 text-[12px] font-semibold text-muted">라벨</p>
            <div className="flex flex-wrap gap-1.5">
              {desk.ws.labels.map((label) => {
                const on = issue.labelIds.includes(label.id);
                return <button key={label.id} className="pill" style={{ outline: on ? `1px solid ${label.color}` : undefined, color: on ? label.color : undefined }} onClick={() => patch({ labelIds: on ? issue.labelIds.filter((id) => id !== label.id) : [...issue.labelIds, label.id] })}>{label.name}</button>;
              })}
            </div>
            <div className="mt-2 flex gap-2">
              <input className="field" placeholder="새 라벨" value={labelName} onChange={(event) => setLabelName(event.target.value)} />
              <Button onClick={() => { if (!labelName.trim()) return; desk.dispatch({ type: "createLabel", name: labelName, color: "#57534e" }); setLabelName(""); }}>추가</Button>
            </div>
          </div>

          <div className="rounded-xl border border-line p-3">
            <p className="text-[12px] font-semibold text-muted">에이전트</p>
            <p className="mt-1 text-[13px]">{issue.agentId ? `${personName(desk.ws, issue.agentId)}가 맡고 있어요.` : "맡은 에이전트 없음"}</p>
            {issue.handoff ? <p className="mt-1 text-[13px] text-muted">인계: {issue.handoff}</p> : null}
            <div className="mt-2 flex flex-wrap gap-2">
              <Button onClick={() => desk.dispatch({ type: "claim", id: issue.id, agentId: "duet", actorId: desk.me.id })}>Duet가 맡기</Button>
              <Button onClick={() => desk.dispatch({ type: "claim", id: issue.id, agentId: "grokbot", actorId: desk.me.id })}>Grokbot이 맡기</Button>
              <Button onClick={() => desk.dispatch({ type: "comment", issueId: issue.id, actorId: desk.me.id, body: "완료, 검토를 요청해요.", intent: "done" })}>검토 요청</Button>
            </div>
            <div className="mt-2 flex gap-2">
              <input className="field" placeholder="인계 메모" value={handoff} onChange={(event) => setHandoff(event.target.value)} />
              <Button onClick={() => { desk.dispatch({ type: "handback", id: issue.id, note: handoff, actorId: desk.me.id }); setHandoff(""); }}>반납</Button>
            </div>
          </div>

          {issue.question ? (
            <div className="rounded-xl bg-[var(--warn-soft)] p-3">
              <p className="text-[13px] font-semibold">{personName(desk.ws, issue.question.toId)}에게 질문</p>
              <p className="mt-1 text-[14px]">{issue.question.text}</p>
              <div className="mt-2 flex flex-wrap gap-2">
                {issue.question.options.map((option) => (
                  <Button key={option} variant={issue.question?.answer === option ? "primary" : "default"} onClick={() => desk.dispatch({ type: "answer", id: issue.id, option, actorId: desk.me.id })}>
                    {option}{issue.question?.answer === option ? " · 선택" : ""}
                  </Button>
                ))}
              </div>
            </div>
          ) : null}

          <div className="rounded-xl border border-line p-3">
            <p className="mb-2 text-[12px] font-semibold text-muted">사람에게 묻기</p>
            <div className="grid gap-2">
              <select className="select" value={askTo} onChange={(event) => setAskTo(event.target.value)}>
                {desk.ws.people.map((person) => <option key={person.id} value={person.id}>{person.name}</option>)}
              </select>
              <input className="field" placeholder="질문" value={askText} onChange={(event) => setAskText(event.target.value)} />
              <input className="field" placeholder="보기, 쉼표로" value={askOpts} onChange={(event) => setAskOpts(event.target.value)} />
              <Button disabled={!askText.trim()} onClick={() => { desk.dispatch({ type: "ask", id: issue.id, toId: askTo, text: askText, options: askOpts.split(","), actorId: desk.me.id }); setAskText(""); }}>질문하고 대기</Button>
            </div>
          </div>

          <div>
            <p className="mb-1 text-[12px] font-semibold text-muted">체크리스트</p>
            <ul className="space-y-1">
              {checks.map((item) => (
                <li key={item.id} className="flex items-center gap-2">
                  <input type="checkbox" checked={item.done} onChange={() => desk.dispatch({ type: "toggleCheck", id: item.id })} />
                  <span className={`flex-1 text-[13px] ${item.done ? "text-muted line-through" : ""}`}>{item.title}</span>
                  <button className="text-[12px] text-muted" onClick={() => desk.dispatch({ type: "deleteCheck", id: item.id })}>삭제</button>
                </li>
              ))}
            </ul>
            <div className="mt-2 flex gap-2">
              <input className="field" placeholder="항목" value={check} onChange={(event) => setCheck(event.target.value)} onKeyDown={(event) => { if (event.key === "Enter") { desk.dispatch({ type: "addCheck", issueId: issue.id, title: check }); setCheck(""); } }} />
              <Button onClick={() => { desk.dispatch({ type: "addCheck", issueId: issue.id, title: check }); setCheck(""); }}>추가</Button>
            </div>
          </div>

          <div>
            <p className="mb-1 text-[12px] font-semibold text-muted">하위 이슈</p>
            <ul className="space-y-1">
              {children.map((child) => (
                <li key={child.id}><button className="text-left text-[13px] hover:underline" onClick={() => desk.openIssue(child.id)}>{child.id} · {child.title}</button></li>
              ))}
            </ul>
            <div className="mt-2 flex gap-2">
              <input className="field" placeholder="하위 이슈 제목" value={sub} onChange={(event) => setSub(event.target.value)} />
              <Button onClick={() => {
                if (!sub.trim()) return;
                const id = `ARK-${desk.ws.counter}`;
                desk.dispatch({ type: "createIssue", actorId: desk.me.id, draft: { title: sub, parentId: issue.id, teamId: issue.teamId, projectId: issue.projectId, assigneeId: issue.assigneeId, priority: issue.priority } });
                setSub("");
                desk.openIssue(id);
              }}>추가</Button>
            </div>
          </div>

          <div>
            <p className="mb-1 text-[12px] font-semibold text-muted">연결된 문서</p>
            <ul className="space-y-1">
              {links.map((link) => {
                const doc = desk.ws.documents.find((item) => item.id === link.docId);
                if (!doc) return null;
                return (
                  <li key={link.docId} className="flex items-center justify-between gap-2 text-[13px]">
                    <Link href={`/docs/${doc.id}`} className="hover:underline">{doc.icon} {doc.title}</Link>
                    <button className="text-muted" onClick={() => desk.dispatch({ type: "unlinkDoc", docId: doc.id, issueId: issue.id })}>해제</button>
                  </li>
                );
              })}
            </ul>
            <select className="select mt-2" value="" onChange={(event) => { if (event.target.value) desk.dispatch({ type: "linkDoc", docId: event.target.value, issueId: issue.id }); }}>
              <option value="">문서 연결</option>
              {desk.ws.documents.map((doc) => <option key={doc.id} value={doc.id}>{doc.title}</option>)}
            </select>
          </div>

          <div>
            <p className="mb-2 text-[12px] font-semibold text-muted">댓글 · @{desk.ws.people.map((person) => person.name).join(" @")}</p>
            <ul className="space-y-2">
              {comments.map((item) => (
                <li key={item.id} className="rounded-xl bg-[var(--hover)] px-3 py-2">
                  <p className="text-[13px]">{item.body}</p>
                  <p className="mt-1 text-[11px] text-muted">{INTENT_META[item.intent].mark} {personName(desk.ws, item.authorId)} · {formatWhen(item.createdAt)}</p>
                </li>
              ))}
            </ul>
            <div className="relative mt-2 grid gap-2">
              {mentions.length > 0 ? (
                <div className="panel absolute bottom-full mb-1 w-full p-1">
                  {mentions.map((person) => (
                    <button key={person.id} className="flex w-full items-center gap-2 rounded-lg px-2 py-1 hover:bg-[var(--hover)]" onClick={() => setComment((value) => value.replace(/@([^\s@]*)$/, `@${person.name} `))}>
                      <Avatar person={person} size={18} /> {person.name}
                    </button>
                  ))}
                </div>
              ) : null}
              <select className="select" value={intent} onChange={(event) => setIntent(event.target.value as CommentIntent)}>
                {(["note", "start", "update", "done", "handback"] as CommentIntent[]).map((item) => <option key={item} value={item}>{INTENT_META[item].mark} {INTENT_META[item].ko}</option>)}
              </select>
              <textarea className="field min-h-16" placeholder="진행을 한 줄로. @이름 으로 호출" value={comment} onChange={(event) => setComment(event.target.value)} />
              <Button variant="primary" disabled={!comment.trim()} onClick={sendComment}>올리기</Button>
              <p className="text-[11px] text-muted">시작은 In Progress, 완료는 In Review, 반납은 Todo로 같이 옮겨요.</p>
            </div>
          </div>

          <details>
            <summary className="cursor-pointer text-[13px] text-muted">활동 {activities.length}</summary>
            <ul className="mt-2 space-y-1">
              {activities.map((item) => <li key={item.id} className="text-[12px] text-muted">{formatWhen(item.createdAt)} · {personName(desk.ws, item.actorId)} · {item.message}</li>)}
            </ul>
          </details>

          <p className="text-[12px] text-muted">출처: {issue.source}{issue.linearUrl ? <> · <a className="underline" href={issue.linearUrl} target="_blank" rel="noreferrer">Linear</a></> : null}</p>
          <p className="text-[12px] text-muted">업데이트 {formatWhen(issue.updatedAt)}</p>
          {confirmDelete ? (
            <div className="flex gap-2">
              <Button variant="danger" onClick={() => { desk.dispatch({ type: "deleteIssue", id: issue.id, actorId: desk.me.id }); close(); }}>정말 삭제</Button>
              <Button onClick={() => setConfirmDelete(false)}>취소</Button>
            </div>
          ) : <Button variant="danger" onClick={() => setConfirmDelete(true)}>이슈 삭제</Button>}
        </div>
      </aside>
    </div>
  );
}
