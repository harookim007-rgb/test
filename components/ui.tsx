import type { ButtonHTMLAttributes, ReactNode } from "react";
import { PRIORITY_META, STATUS_META } from "@/lib/constants";
import type { Person, Priority, Status } from "@/lib/types";

export function Button({
  variant = "default",
  className = "",
  ...props
}: ButtonHTMLAttributes<HTMLButtonElement> & { variant?: "default" | "primary" | "ghost" | "danger" }) {
  const cls = variant === "primary" ? "btn-primary" : variant === "ghost" ? "btn-ghost" : variant === "danger" ? "btn-danger" : "btn";
  return <button className={`${cls} ${className}`} {...props} />;
}

export function Avatar({ person, size = 22 }: { person?: Pick<Person, "name" | "color" | "kind"> | null; size?: number }) {
  return (
    <span
      className="avatar"
      style={{ width: size, height: size, background: person?.color ?? "var(--faint)", fontSize: Math.max(10, size * 0.46) }}
      title={person?.name ?? "미지정"}
    >
      {person?.name.slice(0, 1) ?? "?"}
    </span>
  );
}

export function StatusPill({ status }: { status: Status }) {
  const meta = STATUS_META[status];
  return <span className={`pill tone-${meta.tone}`}>{meta.en}</span>;
}

export function PriorityMark({ priority }: { priority: Priority }) {
  const color = priority === "urgent" ? "var(--danger)" : priority === "high" ? "var(--warn)" : priority === "medium" ? "var(--info)" : "var(--faint)";
  return (
    <span className="inline-flex items-center gap-1.5 text-[12px] text-muted" title={PRIORITY_META[priority].ko}>
      <span className="inline-block h-2 w-2 rounded-full" style={{ background: color }} />
      {PRIORITY_META[priority].en}
    </span>
  );
}

export function Modal({ title, onClose, children, wide = false }: { title: string; onClose: () => void; children: ReactNode; wide?: boolean }) {
  return (
    <div className="fixed inset-0 z-50 flex items-start justify-center bg-black/40 p-4 pt-[10vh]" onMouseDown={onClose}>
      <div
        role="dialog"
        aria-modal
        aria-label={title}
        className={`panel shadow-pop max-h-[80vh] w-full overflow-auto p-4 ${wide ? "max-w-3xl" : "max-w-lg"}`}
        onMouseDown={(event) => event.stopPropagation()}
      >
        <div className="mb-3 flex items-center justify-between gap-3">
          <h2 className="text-[16px] font-semibold tracking-tight">{title}</h2>
          <Button variant="ghost" onClick={onClose} aria-label="닫기">닫기</Button>
        </div>
        {children}
      </div>
    </div>
  );
}

export function Empty({ title, body, action }: { title: string; body: string; action?: ReactNode }) {
  return (
    <div className="panel px-6 py-10 text-center">
      <p className="text-[16px] font-semibold">{title}</p>
      <p className="mx-auto mt-1 max-w-md text-[13px] text-muted">{body}</p>
      {action ? <div className="mt-4">{action}</div> : null}
    </div>
  );
}
