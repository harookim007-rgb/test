"use client";

import { useEffect, useState } from "react";
import { PRIORITIES, PRIORITY_META, STATUSES, STATUS_META } from "@/lib/constants";
import type { IssueTemplateBody, Priority, Status, TeamId } from "@/lib/types";
import { useDesk } from "./providers";
import { Button, Modal } from "./ui";

const empty = { title: "", description: "", teamId: "ops" as TeamId, assigneeId: "haru", priority: "medium" as Priority, status: "todo" as Status, due: "", projectId: "", labels: "", checklist: [] as string[] };

export function CreateIssue() {
  const desk = useDesk();
  const [form, setForm] = useState(empty);
  useEffect(() => {
    if (desk.createOpen) setForm({ ...empty, assigneeId: desk.me.kind === "human" ? desk.me.id : "haru", teamId: desk.me.teamId });
  }, [desk.createOpen, desk.me]);

  if (!desk.createOpen) return null;
  const templates = desk.ws.templates.filter((template) => template.kind === "issue");
  const set = (patch: Partial<typeof form>) => setForm((current) => ({ ...current, ...patch }));

  const submit = () => {
    if (!form.title.trim()) return;
    const id = `ARK-${desk.ws.counter}`;
    const labelIds = form.labels.split(",").map((item) => item.trim()).filter(Boolean);
    desk.dispatch({
      type: "createIssue",
      actorId: desk.me.id,
      checklist: form.checklist,
      draft: {
        title: form.title,
        description: form.description,
        teamId: form.teamId,
        assigneeId: form.assigneeId || null,
        priority: form.priority,
        status: form.status,
        due: form.due || null,
        projectId: form.projectId || null,
        labelIds,
      },
    });
    desk.setCreateOpen(false);
    desk.openIssue(id);
  };

  return (
    <Modal title="새 이슈" onClose={() => desk.setCreateOpen(false)} wide>
      <div className="mb-3 flex flex-wrap gap-2">
        {templates.map((template) => (
          <button
            key={template.id}
            className="pill hover:text-ink"
            onClick={() => {
              const body = template.content as IssueTemplateBody;
              set({ description: body.description, teamId: body.teamId, priority: body.priority, checklist: body.checklist, labels: (body.labelIds ?? []).join(", "), title: template.title || form.title });
            }}
          >
            {template.name}
          </button>
        ))}
      </div>
      <div className="grid gap-3 sm:grid-cols-2">
        <label className="label sm:col-span-2">제목
          <input autoFocus className="field" value={form.title} placeholder="할 일을 한 줄로" onChange={(event) => set({ title: event.target.value })} onKeyDown={(event) => { if ((event.metaKey || event.ctrlKey) && event.key === "Enter") submit(); }} />
        </label>
        <label className="label sm:col-span-2">설명
          <textarea className="field min-h-24" value={form.description} onChange={(event) => set({ description: event.target.value })} />
        </label>
        <label className="label">팀
          <select className="select" value={form.teamId} onChange={(event) => set({ teamId: event.target.value as TeamId })}>
            {desk.ws.teams.map((team) => <option key={team.id} value={team.id}>{team.name}</option>)}
          </select>
        </label>
        <label className="label">담당
          <select className="select" value={form.assigneeId} onChange={(event) => set({ assigneeId: event.target.value })}>
            <option value="">미지정</option>
            {desk.ws.people.map((person) => <option key={person.id} value={person.id}>{person.name}</option>)}
          </select>
        </label>
        <label className="label">Priority
          <select className="select" value={form.priority} onChange={(event) => set({ priority: event.target.value as Priority })}>
            {PRIORITIES.map((priority) => <option key={priority} value={priority}>{PRIORITY_META[priority].en} · {PRIORITY_META[priority].ko}</option>)}
          </select>
        </label>
        <label className="label">Status
          <select className="select" value={form.status} onChange={(event) => set({ status: event.target.value as Status })}>
            {STATUSES.map((status) => <option key={status} value={status}>{STATUS_META[status].en} · {STATUS_META[status].ko}</option>)}
          </select>
        </label>
        <label className="label">프로젝트
          <select className="select" value={form.projectId} onChange={(event) => set({ projectId: event.target.value })}>
            <option value="">없음</option>
            {desk.ws.projects.map((project) => <option key={project.id} value={project.id}>{project.name}</option>)}
          </select>
        </label>
        <label className="label">Due
          <input className="field" type="date" value={form.due} onChange={(event) => set({ due: event.target.value })} />
        </label>
        <label className="label sm:col-span-2">라벨 ID, 쉼표로
          <input className="field" value={form.labels} placeholder="operations, needs-human" onChange={(event) => set({ labels: event.target.value })} />
        </label>
      </div>
      <div className="mt-4 flex items-center justify-between gap-3">
        <p className="text-[12px] text-muted">⌘/Ctrl + Enter로 만들어요.</p>
        <Button variant="primary" disabled={!form.title.trim()} onClick={submit}>만들기</Button>
      </div>
    </Modal>
  );
}
