"use client";

import Link from "next/link";
import { usePathname, useSearchParams } from "next/navigation";
import { useEffect, useState } from "react";
import { Icon, Mark, paths } from "./icons";
import { Avatar, Button, Modal } from "./ui";
import { useDesk } from "./providers";
import { Palette } from "./palette";
import { IssueDrawer } from "./issue-drawer";
import { CreateIssue } from "./create-issue";
import { AssistantPanel } from "./assistant-panel";

const NAV = [
  { href: "/", label: "홈", icon: paths.home },
  { href: "/goals", label: "목표", icon: paths.check },
  { href: "/issues", label: "업무", icon: paths.stack },
  { href: "/members", label: "멤버", icon: paths.users },
];

const MORE = [
  { href: "/docs", label: "문서", icon: paths.doc },
  { href: "/calendar", label: "일정", icon: paths.cal },
  { href: "/triage", label: "트리아지", icon: paths.inbox },
  { href: "/projects", label: "프로젝트", icon: paths.folder },
  { href: "/cycles", label: "사이클", icon: paths.cycle },
  { href: "/agents", label: "에이전트", icon: paths.bot },
  { href: "/workload", label: "워크로드", icon: paths.users },
];

function typingTarget(target: EventTarget | null): boolean {
  if (!(target instanceof HTMLElement)) return false;
  const tag = target.tagName;
  return tag === "INPUT" || tag === "TEXTAREA" || tag === "SELECT" || target.isContentEditable;
}

export function Shell({ children }: { children: React.ReactNode }) {
  const pathname = usePathname();
  const params = useSearchParams();
  const embed = params.get("embed") === "1";
  const desk = useDesk();
  const [navOpen, setNavOpen] = useState(false);
  const [whoOpen, setWhoOpen] = useState(false);
  const [assistantOpen, setAssistantOpen] = useState(false);
  const [assistantOn, setAssistantOn] = useState(false);
  const [theme, setTheme] = useState<"light" | "dark">("light");

  useEffect(() => {
    setTheme(document.documentElement.classList.contains("dark") ? "dark" : "light");
    void fetch("/api/assistant").then((res) => res.json()).then((data) => setAssistantOn(Boolean(data.enabled))).catch(() => setAssistantOn(false));
  }, []);

  const toggleTheme = () => {
    const next = document.documentElement.classList.contains("dark") ? "light" : "dark";
    document.documentElement.classList.toggle("dark", next === "dark");
    localStorage.setItem("ark-theme", next);
    setTheme(next);
  };

  useEffect(() => {
    const onKey = (event: KeyboardEvent) => {
      if (event.isComposing) return;
      const meta = event.metaKey || event.ctrlKey;
      if (meta && event.key.toLowerCase() === "k") {
        event.preventDefault();
        desk.setPaletteOpen(true);
        return;
      }
      if (event.key === "Escape") {
        if (desk.paletteOpen) return desk.setPaletteOpen(false);
        if (desk.createOpen) return desk.setCreateOpen(false);
        if (desk.helpOpen) return desk.setHelpOpen(false);
        if (desk.issueId) desk.openIssue(null);
        return;
      }
      if (typingTarget(event.target) || meta) return;
      if (event.key === "c" && !desk.paletteOpen && !desk.createOpen) {
        event.preventDefault();
        desk.setCreateOpen(true);
      }
      if (event.key === "?") desk.setHelpOpen(true);
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [desk]);

  if (pathname === "/login") return <>{children}</>;

  if (!desk.ready) {
    return (
      <div className="grid min-h-screen place-items-center gap-3 text-muted">
        <Mark />
        <p>Ark Desk를 준비하고 있어요</p>
      </div>
    );
  }

  const active = (href: string) => href === "/" ? pathname === "/" : pathname === href || pathname.startsWith(`${href}/`);
  const saveLabel = desk.persistence === "postgres" ? "Postgres" : desk.persistence === "sqlite" ? "SQLite" : "이 브라우저";

  const side = (
    <div className="flex h-full flex-col bg-[var(--sidebar)]">
      <Link href="/" className="flex items-center gap-2.5 px-4 py-4 text-accent" onClick={() => setNavOpen(false)}>
        <Mark size={30} />
        <span>
          <span className="block text-[15px] font-semibold tracking-tight text-ink">Ark Desk</span>
          <span className="block text-[11px] text-muted">Ark Academy</span>
        </span>
      </Link>
      <nav className="flex-1 space-y-0.5 overflow-auto px-2">
        {NAV.map((item) => (
          <Link
            key={item.href}
            href={item.href}
            onClick={() => setNavOpen(false)}
            className={`flex items-center gap-2.5 rounded-md px-2.5 py-1.5 text-[13px] ${active(item.href) ? "bg-[var(--hover)] font-medium text-ink" : "text-muted hover:bg-[var(--hover)] hover:text-ink"}`}
          >
            <Icon d={item.icon} size={15} />
            <span className="flex-1">{item.label}</span>
          </Link>
        ))}
        <p className="px-2.5 pb-1 pt-5 text-[11px] text-faint">더 보기</p>
        {MORE.map((item) => (
          <Link
            key={item.href}
            href={item.href}
            onClick={() => setNavOpen(false)}
            className={`flex items-center gap-2.5 rounded-md px-2.5 py-1.5 text-[13px] ${active(item.href) ? "bg-[var(--hover)] font-medium text-ink" : "text-muted hover:bg-[var(--hover)] hover:text-ink"}`}
          >
            <Icon d={item.icon} size={15} />
            <span>{item.label}</span>
          </Link>
        ))}
        {assistantOn ? (
          <button type="button" className="flex w-full items-center gap-2.5 rounded-md px-2.5 py-1.5 text-left text-[13px] text-muted hover:bg-[var(--hover)] hover:text-ink" onClick={() => { setAssistantOpen(true); setNavOpen(false); }}>
            <Icon d={paths.bot} size={15} /> 도우미
          </button>
        ) : null}
      </nav>
      <div className="border-t border-line p-2">
        <Link href="/settings" onClick={() => setNavOpen(false)} className={`flex items-center gap-2.5 rounded-lg px-2.5 py-2 text-[13.5px] ${active("/settings") ? "bg-panel font-semibold" : "text-muted hover:bg-panel/70"}`}>
          <Icon d={paths.gear} size={16} /> 설정
        </Link>
      </div>
    </div>
  );

  return (
    <div className="min-h-screen overflow-x-clip">
      {embed ? null : <aside className="fixed inset-y-0 left-0 z-30 hidden w-[220px] border-r border-line lg:block">{side}</aside>}
      {navOpen && !embed ? (
        <div className="fixed inset-0 z-40 lg:hidden" onClick={() => setNavOpen(false)}>
          <div className="absolute inset-0 bg-black/30" />
          <div className="absolute inset-y-0 left-0 w-[240px] border-r border-line bg-[var(--sidebar)]" onClick={(event) => event.stopPropagation()}>{side}</div>
        </div>
      ) : null}
      <div className={embed ? "" : "lg:pl-[220px]"}>
        {embed ? null : (
        <header className="sticky top-0 z-20 flex h-12 items-center gap-2 border-b border-line bg-paper px-3 md:px-5">
          <button className="btn-ghost h-9 w-9 lg:hidden" aria-label="메뉴" onClick={() => setNavOpen(true)}><Icon d={paths.menu} /></button>
          <button className="btn hidden min-w-0 flex-1 justify-between overflow-hidden text-muted sm:flex sm:max-w-md" onClick={() => desk.setPaletteOpen(true)}>
            <span className="inline-flex min-w-0 items-center gap-2 truncate"><Icon d={paths.search} size={15} /> 검색, 이동, 만들기</span>
            <span className="inline-flex gap-1"><span className="kbd">⌘</span><span className="kbd">K</span></span>
          </button>
          <button className="btn-ghost h-9 w-9 sm:hidden" aria-label="검색" onClick={() => desk.setPaletteOpen(true)}><Icon d={paths.search} /></button>
          <div className="ml-auto flex items-center gap-1.5">
            <span className="hidden items-center gap-1.5 text-[12px] text-muted lg:inline-flex" title="저장 위치">
              <span className="inline-block h-1.5 w-1.5 rounded-full" style={{ background: desk.save === "error" ? "var(--danger)" : desk.save === "saving" ? "var(--warn)" : "var(--good)" }} />
              {desk.save === "saving" ? "저장 중" : desk.save === "error" ? "저장 실패" : saveLabel}
            </span>
            <button className="btn-ghost h-9 w-9" aria-label="테마" onClick={toggleTheme}><Icon d={theme === "dark" ? paths.sun : paths.moon} /></button>
            <Button variant="primary" onClick={() => desk.setCreateOpen(true)}><Icon d={paths.plus} size={15} /> 새 업무</Button>
            <div className="relative">
              <button className="btn h-9 pl-1.5 pr-2" onClick={() => setWhoOpen((open) => !open)}>
                <Avatar person={desk.me} size={22} />
                <span className="hidden sm:inline">{desk.me.name}</span>
              </button>
              {whoOpen ? (
                <div className="panel shadow-pop absolute right-0 mt-1 w-56 p-1" onMouseLeave={() => setWhoOpen(false)}>
                  <p className="px-2 py-1 text-[11px] text-muted">지금 이 사람으로 기록해요</p>
                  {desk.ws.people.map((person) => (
                    <button key={person.id} className="flex w-full items-center gap-2 rounded-lg px-2 py-1.5 text-left hover:bg-[var(--hover)]" onClick={() => { desk.setMe(person.id); setWhoOpen(false); }}>
                      <Avatar person={person} />
                      <span className="min-w-0 flex-1">
                        <span className="block text-[13px]">{person.name}</span>
                        <span className="block text-[11px] text-muted">{person.role}</span>
                      </span>
                      {person.kind === "agent" ? <span className="pill">Agent</span> : null}
                    </button>
                  ))}
                </div>
              ) : null}
            </div>
          </div>
        </header>
        )}
        <main className={embed ? "px-4 py-5" : "px-4 py-6 md:px-8"}>{children}</main>
      </div>
      <Palette />
      <IssueDrawer />
      <CreateIssue />
      {embed ? null : <AssistantPanel open={assistantOpen} onClose={() => setAssistantOpen(false)} />}
      {desk.helpOpen ? (
        <Modal title="단축키" onClose={() => desk.setHelpOpen(false)}>
          <ul className="space-y-2 text-[14px]">
            <li className="flex justify-between"><span>검색과 이동</span><span className="inline-flex gap-1"><span className="kbd">⌘/Ctrl</span><span className="kbd">K</span></span></li>
            <li className="flex justify-between"><span>새 이슈</span><span className="kbd">C</span></li>
            <li className="flex justify-between"><span>목록에서 이동</span><span className="inline-flex gap-1"><span className="kbd">J</span><span className="kbd">K</span></span></li>
            <li className="flex justify-between"><span>닫기</span><span className="kbd">Esc</span></li>
          </ul>
          <p className="mt-3 text-[12px] text-muted">한글 입력 중에는 영문 입력으로 바꾸면 단축키가 먹어요.</p>
        </Modal>
      ) : null}
      <div className="pointer-events-none fixed inset-x-0 bottom-4 z-50 flex flex-col items-center gap-2">
        {desk.toasts.map((item) => <div key={item.id} className="pointer-events-auto rounded-full bg-ink px-3 py-1.5 text-[13px] text-[var(--paper)] shadow-pop">{item.text}</div>)}
      </div>
    </div>
  );
}
