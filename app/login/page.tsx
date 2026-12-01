"use client";

import { useState } from "react";
import { safeNext } from "@/lib/format";
import { Mark } from "@/components/icons";

export default function LoginPage() {
  const [passcode, setPasscode] = useState("");
  const [error, setError] = useState("");
  const [pending, setPending] = useState(false);

  const submit = async (event: React.FormEvent) => {
    event.preventDefault();
    setPending(true);
    setError("");
    const res = await fetch("/api/auth", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ passcode }),
    });
    const data = await res.json();
    setPending(false);
    if (!res.ok) {
      setError(data.error || "들어가지 못했어요.");
      return;
    }
    const next = safeNext(new URLSearchParams(window.location.search).get("next"));
    window.location.href = next;
  };

  return (
    <div className="grid min-h-screen md:grid-cols-2">
      <section className="hidden flex-col justify-between bg-[#1c1915] p-10 text-[#f3efe6] md:flex">
        <div className="text-[#e39280]"><Mark size={36} /></div>
        <div>
          <p className="text-[13px] text-[#b1a89c]">Ark Academy</p>
          <h1 className="mt-2 max-w-sm text-[36px] font-semibold leading-tight tracking-tight">이슈와 문서가 같은 책상 위에.</h1>
          <p className="mt-4 max-w-sm text-[14px] text-[#b1a89c]">운영, 개발, 교육이 상태와 마감, 회의록을 한곳에서 봐요.</p>
        </div>
        <p className="text-[12px] text-[#8e867b]">학생 이름과 금액, 계좌는 여기 적지 않아요.</p>
      </section>
      <section className="flex items-center justify-center px-6 py-16">
        <form onSubmit={submit} className="w-full max-w-sm">
          <div className="mb-6 text-accent md:hidden"><Mark /></div>
          <h2 className="text-[24px] font-semibold tracking-tight">팀 패스코드</h2>
          <p className="mt-1 text-[13px] text-muted">환경 변수에 패스코드가 없으면 빈 칸으로 들어가도 돼요.</p>
          <label className="label mt-6">패스코드
            <input className="field" type="password" autoFocus value={passcode} onChange={(event) => setPasscode(event.target.value)} autoComplete="current-password" />
          </label>
          {error ? <p className="mt-2 text-[13px] text-[var(--danger)]">{error}</p> : null}
          <button className="btn-primary mt-4 h-10 w-full" disabled={pending} type="submit">{pending ? "확인 중" : "들어가기"}</button>
        </form>
      </section>
    </div>
  );
}
