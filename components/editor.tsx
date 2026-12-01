"use client";

import { useEditor, EditorContent } from "@tiptap/react";
import StarterKit from "@tiptap/starter-kit";
import Placeholder from "@tiptap/extension-placeholder";
import TaskList from "@tiptap/extension-task-list";
import TaskItem from "@tiptap/extension-task-item";
import type { RichTextDoc } from "@/lib/types";

export function RichEditor({ content, onChange, placeholder = "내용을 적어 주세요." }: { content: RichTextDoc; onChange: (doc: RichTextDoc) => void; placeholder?: string }) {
  const editor = useEditor({
    immediatelyRender: false,
    shouldRerenderOnTransaction: true,
    extensions: [
      StarterKit.configure({ heading: { levels: [1, 2, 3] }, link: { openOnClick: false } }),
      Placeholder.configure({ placeholder }),
      TaskList,
      TaskItem.configure({ nested: true }),
    ],
    content,
    editorProps: { attributes: { class: "prose-ark" } },
    onUpdate: ({ editor: current }) => onChange(current.getJSON() as RichTextDoc),
  });

  if (!editor) return <div className="panel h-64 animate-pulse" />;

  const item = (label: string, active: boolean, run: () => void) => (
    <button type="button" className={`btn-ghost h-8 px-2 ${active ? "bg-[var(--hover)] text-ink" : ""}`} onClick={run}>{label}</button>
  );

  return (
    <div className="overflow-hidden rounded-2xl border border-line bg-panel">
      <div className="flex flex-wrap gap-1 border-b border-line px-2 py-1.5">
        {item("본문", editor.isActive("paragraph"), () => editor.chain().focus().setParagraph().run())}
        {item("제목", editor.isActive("heading", { level: 1 }), () => editor.chain().focus().toggleHeading({ level: 1 }).run())}
        {item("소제목", editor.isActive("heading", { level: 2 }), () => editor.chain().focus().toggleHeading({ level: 2 }).run())}
        {item("굵게", editor.isActive("bold"), () => editor.chain().focus().toggleBold().run())}
        {item("기울임", editor.isActive("italic"), () => editor.chain().focus().toggleItalic().run())}
        {item("목록", editor.isActive("bulletList"), () => editor.chain().focus().toggleBulletList().run())}
        {item("번호", editor.isActive("orderedList"), () => editor.chain().focus().toggleOrderedList().run())}
        {item("할 일", editor.isActive("taskList"), () => editor.chain().focus().toggleTaskList().run())}
        {item("인용", editor.isActive("blockquote"), () => editor.chain().focus().toggleBlockquote().run())}
        {item("코드", editor.isActive("codeBlock"), () => editor.chain().focus().toggleCodeBlock().run())}
        <button
          type="button"
          className="btn-ghost h-8 px-2"
          onClick={() => {
            const prev = (editor.getAttributes("link").href as string | undefined) ?? "";
            const href = window.prompt("링크 주소", prev || "https://");
            if (href === null) return;
            if (!href) editor.chain().focus().unsetLink().run();
            else editor.chain().focus().extendMarkRange("link").setLink({ href }).run();
          }}
        >링크</button>
      </div>
      <EditorContent editor={editor} className="px-5 py-4" />
    </div>
  );
}
