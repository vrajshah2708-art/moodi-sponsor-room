"use client";
import { useState, useRef, useEffect } from "react";
import { useRouter, useSearchParams } from "next/navigation";
import { confirmProposal } from "@/app/actions";

type Msg = { role: "user" | "assistant"; content: string; evidence?: any[]; proposals?: any[]; as_of?: string; error?: boolean };
const SUGGEST: Record<string, string[]> = {
  "moodi-2026": [
    "Will we hit the cash goal by Day 1? What closes the gap?",
    "Which invoices are least likely to land before Day 1?",
    "If the title sponsor signs tomorrow with a 50% advance, what happens to the forecast?",
    "Which channel should we stop, and why?",
    "Create a chase task for the riskiest overdue invoice",
  ],
  "campusfest-2025": [
    "How much sponsorship cash was collected before the event?",
    "Which channels produced the signed deals, and which produced none?",
    "How much of the open pipeline is stale, and from where?",
    "What was the win rate of warm vs cold channels?",
    "Did sponsor activations increase attendance?",
  ],
};

export function Analyst({ ws }: { ws: string }) {
  const [open, setOpen] = useState(false);
  const [msgs, setMsgs] = useState<Msg[]>([]);
  const [input, setInput] = useState("");
  const [busy, setBusy] = useState(false);
  const sp = useSearchParams(); const router = useRouter();
  const end = useRef<HTMLDivElement>(null);
  useEffect(() => { end.current?.scrollIntoView({ behavior: "smooth" }); }, [msgs, busy]);
  useEffect(() => { setMsgs([]); }, [ws]);
  useEffect(() => { const f = () => setOpen(true); window.addEventListener("open-analyst", f); return () => window.removeEventListener("open-analyst", f); }, []);

  async function ask(text: string) {
    if (!text.trim() || busy) return;
    const next = [...msgs, { role: "user" as const, content: text.trim() }];
    setMsgs(next); setInput(""); setBusy(true);
    try {
      const r = await fetch("/api/chat", { method: "POST", headers: { "content-type": "application/json" },
        body: JSON.stringify({ ws, d: sp.get("d"), messages: next.map(({ role, content }) => ({ role, content })) }) });
      const j = await r.json();
      setMsgs([...next, j.error ? { role: "assistant", content: j.error, error: true } :
        { role: "assistant", content: j.text || "(no answer)", evidence: j.evidence, proposals: j.proposals, as_of: j.as_of }]);
    } catch (e: any) {
      setMsgs([...next, { role: "assistant", content: `Network error: ${e.message}`, error: true }]);
    } finally { setBusy(false); }
  }

  async function confirm(mi: number, p: any) {
    try {
      await confirmProposal(ws, p);
      setMsgs((m) => m.map((x, i) => i === mi ? { ...x, proposals: x.proposals?.map((y) => y.id === p.id ? { ...y, _done: "confirmed" } : y) } : x));
      router.refresh();
    } catch (e: any) {
      setMsgs((m) => m.map((x, i) => i === mi ? { ...x, proposals: x.proposals?.map((y) => y.id === p.id ? { ...y, _done: `failed: ${e.message}` } : y) } : x));
    }
  }
  const dismiss = (mi: number, id: string) => setMsgs((m) => m.map((x, i) => i === mi ? { ...x, proposals: x.proposals?.map((y) => y.id === id ? { ...y, _done: "dismissed" } : y) } : x));

  return (
    <>
      {!open && <button onClick={() => setOpen(true)} className="lg:hidden fixed bottom-5 right-5 z-30 bg-brand text-white rounded-full px-5 py-3 shadow-lg text-[14px] font-semibold">Ask the analyst</button>}
      {open && (
        <aside className="fixed z-30 bottom-0 right-0 md:bottom-5 md:right-5 w-full md:w-[480px] h-[85vh] md:h-[680px] bg-white border border-line md:rounded-2xl shadow-2xl flex flex-col">
          <div className="flex items-center justify-between px-4 py-3 border-b border-line">
            <div><div className="font-semibold text-[15px]">Ask the analyst</div>
              <div className="text-[12px] text-mute">Answers from this workspace's records{sp.get("d") ? ` as of ${sp.get("d")}` : ""}. Changes need your confirmation.</div></div>
            <div className="flex gap-2">
              {msgs.length > 0 && <button onClick={() => setMsgs([])} className="text-[12px] text-mute underline">Clear</button>}
              <button onClick={() => setOpen(false)} className="text-[18px] leading-none px-2" aria-label="Close">×</button>
            </div>
          </div>
          <div className="flex-1 overflow-y-auto px-4 py-3 space-y-4">
            {msgs.length === 0 && (
              <div className="space-y-2">
                <div className="text-[13px] text-mute">Try one of these, or ask anything about the pipeline, invoices, channels or tasks:</div>
                {(SUGGEST[ws] ?? []).map((s) => <button key={s} onClick={() => ask(s)} className="block w-full text-left text-[13px] px-3 py-2 rounded-lg border border-line hover:border-brand hover:bg-brandbg">{s}</button>)}
              </div>)}
            {msgs.map((m, i) => (
              <div key={i} className={m.role === "user" ? "text-right" : ""}>
                <div className={`inline-block text-left text-[14px] leading-relaxed whitespace-pre-wrap rounded-lg px-3 py-2 max-w-[92%] ${m.role === "user" ? "bg-brand text-white" : m.error ? "bg-riskbg" : "bg-paper"}`}>{m.content}</div>
                {m.proposals?.map((p) => (
                  <div key={p.id} className="mt-2 border border-brand rounded-lg p-3 text-[13px] bg-white">
                    <div className="font-semibold">Proposed {p.kind === "task" ? "task" : p.kind === "payment" ? "payment record" : p.kind === "stage" ? "stage change" : "campaign status"}</div>
                    <div className="mt-1">{p.kind === "task" ? <>{p.title}{p.owner_name ? ` · ${p.owner_name}` : ""}{p.due_date ? ` · due ${p.due_date}` : ""} · {p.priority}</> :
                      p.kind === "payment" ? <>₹{Number(p.amount_inr).toLocaleString("en-IN")} received on {p.received_on} against {p.invoice_id}</> :
                      p.kind === "stage" ? <>{p.opportunity_id} → {p.stage.replaceAll("_", " ")} on {p.on}</> : <>{p.sponsor_campaign_id} → {p.status}: {p.reason}</>}</div>
                    {p.evidence && <div className="text-mute mt-1">Why: {p.evidence}</div>}
                    {p._done ? <div className="mt-2 text-[12px] text-mute">{p._done}</div> :
                      <div className="mt-2 flex gap-2"><button onClick={() => confirm(i, p)} className="bg-brand text-white rounded px-3 py-1">Confirm</button>
                        <button onClick={() => dismiss(i, p.id)} className="border border-line rounded px-3 py-1">Dismiss</button></div>}
                  </div>))}
                {m.evidence && m.evidence.length > 0 && (
                  <details className="mt-1 text-[12px] text-mute">
                    <summary className="cursor-pointer">Evidence: {m.evidence.length} step{m.evidence.length > 1 ? "s" : ""}{m.as_of ? ` · data as of ${m.as_of}` : ""}</summary>
                    <ol className="mt-1 space-y-1 list-decimal ml-4">
                      {m.evidence.map((e, j) => (<li key={j}><span className="num">{e.tool}</span> — {e.summary}{e.rows !== undefined ? ` (${e.rows} rows)` : ""}
                        {e.sql && <pre className="num whitespace-pre-wrap bg-paper rounded p-1 mt-0.5 text-[11px]">{e.sql}</pre>}</li>))}
                    </ol>
                  </details>)}
              </div>))}
            {busy && <div className="text-[13px] text-mute">Reading the records…</div>}
            <div ref={end} />
          </div>
          <form onSubmit={(e) => { e.preventDefault(); ask(input); }} className="border-t border-line p-3 flex gap-2">
            <input value={input} onChange={(e) => setInput(e.target.value)} placeholder="Ask about cash, deals, channels, tasks…" className="flex-1 border border-line rounded-lg px-3 py-2 text-[14px]" />
            <button disabled={busy} className="bg-brand text-white rounded-lg px-4 text-[14px] disabled:opacity-50">Ask</button>
          </form>
        </aside>)}
    </>
  );
}
