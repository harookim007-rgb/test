"use client";

import Link from "next/link";
import { useRouter, useSearchParams } from "next/navigation";
import { useEffect, useRef, useState, type ReactNode } from "react";
import { uid } from "@/lib/constants";
import type { RichTextDoc, Template } from "@/lib/types";
import { useDesk } from "./providers";
import { Button, Modal } from "./ui";
import { RichEditor } from "./editor";

export function DocsScreen({ id }: { id?: string }) {
  const desk = useDesk();
  const router = useRouter();
  const params = useSearchParams();
  const [picker, setPicker] = useState(false);
  const [parentForNew, setParentForNew] = useState<string | null>(null);
  const doc = desk.ws.documents.find((item) => item.id === (id ?? "doc-wiki")) ?? desk.ws.documents[0];

  useEffect(() => {
    if (params.get("create") === "1") {
      setPicker(true);
      setParentForNew(null);
    }
  }, [params]);

  const create = (template?: Template) => {
    const nextId = uid("doc");
    const content = template && template.kind === "doc" ? template.content as RichTextDoc : { type: "doc" as const, content: [{ type: "paragraph" }] };
    desk.dispatch({
      type: "createDoc",
      id: nextId,
      title: template?.title || "새 문서",
      parentId: parentForNew,
      icon: template?.kind === "doc" ? "📝" : "📄",
      content,
      actorId: desk.me.id,
    });
    setPicker(false);
    router.push(`/docs/${nextId}`);
  };

  const tree = (parentId: string | null, depth = 0): ReactNode =>
    desk.ws.documents
      .filter((item) => item.parentId === parentId)
      .sort((a, b) => a.title.localeCompare(b.title, "ko"))
      .map((item) => (
        <div key={item.id}>
          <Link href={`/docs/${item.id}`} className={`block truncate rounded-lg px-2 py-1 text-[13px] ${item.id === doc?.id ? "bg-panel font-semibold" : "text-muted hover:text-ink"}`} style={{ paddingLeft: 8 + depth * 12 }}>
            {item.icon} {item.title}
          </Link>
          {tree(item.id, depth + 1)}
        </div>
      ));

  if (!doc) {
    return (
      <div className="space-y-3">
        <h1 className="text-[26px] font-semibold">문서</h1>
        <Button variant="primary" onClick={() => setPicker(true)}>첫 문서 만들기</Button>
        {picker ? <TemplateModal onClose={() => setPicker(false)} onPick={create} templates={desk.ws.templates.filter((item) => item.kind === "doc")} /> : null}
      </div>
    );
  }

  const linked = desk.ws.links.filter((link) => link.docId === doc.id);
  const docId = useRef(doc.id);
  docId.current = doc.id;
  const timer = useRef<number | null>(null);

  return (
    <div className="grid gap-4 lg:grid-cols-[220px_1fr]">
      <aside className="space-y-2">
        <div className="flex items-center justify-between">
          <h1 className="text-[15px] font-semibold">문서</h1>
          <Button onClick={() => { setParentForNew(null); setPicker(true); }}>새로</Button>
        </div>
        <div>{tree(null)}</div>
      </aside>
      <article className="min-w-0 space-y-3">
        <div className="flex flex-wrap items-center gap-2">
          <input className="w-16 bg-transparent text-center text-[24px]" value={doc.icon} onChange={(event) => desk.dispatch({ type: "updateDoc", id: doc.id, patch: { icon: event.target.value.slice(0, 2) } })} aria-label="아이콘" />
          <input className="field min-w-0 flex-1 text-[22px] font-semibold" value={doc.title} onChange={(event) => desk.dispatch({ type: "updateDoc", id: doc.id, patch: { title: event.target.value } })} />
        </div>
        <div className="flex flex-wrap gap-2">
          <label className="label min-w-40">상위 문서
            <select className="select" value={doc.parentId ?? ""} onChange={(event) => desk.dispatch({ type: "updateDoc", id: doc.id, patch: { parentId: event.target.value || null } })}>
              <option value="">없음</option>
              {desk.ws.documents.filter((item) => item.id !== doc.id).map((item) => <option key={item.id} value={item.id}>{item.title}</option>)}
            </select>
          </label>
          <Button onClick={() => { setParentForNew(doc.id); setPicker(true); }}>하위 문서</Button>
          <Button variant="danger" onClick={() => { desk.dispatch({ type: "deleteDoc", id: doc.id }); router.push("/docs"); }}>삭제</Button>
        </div>
        <RichEditor key={doc.id} content={doc.content} onChange={(content) => {
          if (timer.current) window.clearTimeout(timer.current);
          const idNow = docId.current;
          timer.current = window.setTimeout(() => desk.dispatch({ type: "updateDoc", id: idNow, patch: { content } }), 500);
        }} />
        <div className="panel p-3">
          <p className="mb-2 text-[12px] font-semibold text-muted">연결된 이슈</p>
          <ul className="space-y-1">
            {linked.map((link) => {
              const issue = desk.ws.issues.find((item) => item.id === link.issueId);
              if (!issue) return null;
              return (
                <li key={link.issueId} className="flex items-center justify-between gap-2 text-[13px]">
                  <button className="hover:underline" onClick={() => desk.openIssue(issue.id)}>{issue.id} · {issue.title}</button>
                  <button className="text-muted" onClick={() => desk.dispatch({ type: "unlinkDoc", docId: doc.id, issueId: issue.id })}>해제</button>
                </li>
              );
            })}
          </ul>
          <select className="select mt-2" value="" onChange={(event) => { if (event.target.value) desk.dispatch({ type: "linkDoc", docId: doc.id, issueId: event.target.value }); }}>
            <option value="">이슈 연결</option>
            {desk.ws.issues.map((issue) => <option key={issue.id} value={issue.id}>{issue.id} {issue.title}</option>)}
          </select>
        </div>
      </article>
      {picker ? <TemplateModal onClose={() => setPicker(false)} onPick={create} templates={desk.ws.templates.filter((item) => item.kind === "doc")} /> : null}
    </div>
  );
}

function TemplateModal({ templates, onClose, onPick }: { templates: Template[]; onClose: () => void; onPick: (template?: Template) => void }) {
  return (
    <Modal title="문서 만들기" onClose={onClose}>
      <div className="grid gap-2">
        <button className="panel px-3 py-2 text-left" onClick={() => onPick()}>
          <span className="block font-medium">빈 문서</span>
          <span className="text-[12px] text-muted">바로 쓰기 시작해요.</span>
        </button>
        {templates.map((template) => (
          <button key={template.id} className="panel px-3 py-2 text-left" onClick={() => onPick(template)}>
            <span className="block font-medium">{template.name}</span>
            <span className="text-[12px] text-muted">{template.description}</span>
          </button>
        ))}
      </div>
    </Modal>
  );
}
