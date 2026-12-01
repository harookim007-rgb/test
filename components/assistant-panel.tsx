"use client";

import { useEffect, useState } from "react";
import { useDesk } from "./providers";
import { Button } from "./ui";

export function AssistantPanel() {
  const desk = useDesk();
  const [enabled, setEnabled] = useState(false);
  const [open, setOpen] = useState(false);
  const [prompt, setPrompt] = useState("");
  const [answer, setAnswer] = useState("");
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    void fetch("/api/assistant").then((res) => res.json()).then((data) => setEnabled(Boolean(data.enabled))).catch(() => setEnabled(false));
  }, []);

  if (!enabled) return null;

  const ask = async (text: string) => {
    setBusy(true);
    setAnswer("");
    const res = await fetch("/api/assistant", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ prompt: text, state: desk.ws, actorId: desk.me.id }),
    });
    const data = await res.json();
    setBusy(false);
    if (data.state) desk.dispatch({ type: "replace", state: data.state, persist: true });
    setAnswer(data.text || data.error || "답이 없어요.");
  };

  return (
    <>
      <button className="btn-primary fixed bottom-5 right-5 z-30 shadow-pop" onClick={() => setOpen(true)}>도우미</button>
      {open ? (
        <div className="fixed inset-0 z-50 flex justify-end bg-black/30" onMouseDown={() => setOpen(false)}>
          <aside className="flex h-full w-full max-w-md flex-col bg-panel p-5" onMouseDown={(event) => event.stopPropagation()}>
            <div className="mb-4 flex items-center justify-between">
              <h2 className="text-[18px] font-semibold">도우미</h2>
              <Button variant="ghost" onClick={() => setOpen(false)}>닫기</Button>
            </div>
            <div className="flex flex-wrap gap-2">
              <Button onClick={() => void ask("팀 현황을 다섯 문장 안으로 요약해 줘.")}>팀 현황</Button>
              <Button onClick={() => void ask("주의인 KPI의 이번 주 체크인 초안을 적어 줘. 저장하지는 마.")}>체크인 초안</Button>
            </div>
            <textarea className="field mt-4 min-h-24" placeholder="물어보거나, 업무를 만들어 달라고 하세요." value={prompt} onChange={(event) => setPrompt(event.target.value)} />
            <Button className="mt-2" variant="primary" disabled={busy || !prompt.trim()} onClick={() => void ask(prompt)}>{busy ? "생각 중" : "보내기"}</Button>
            {answer ? <p className="mt-4 whitespace-pre-wrap text-[14px] leading-relaxed">{answer}</p> : null}
          </aside>
        </div>
      ) : null}
    </>
  );
}
