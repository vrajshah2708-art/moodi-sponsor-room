"use client";
import { useState } from "react";
export function EvalRunner({ cases }: { cases: { id: string; ws: string; question: string }[] }) {
  const [engine, setEngine] = useState<any>(null); const [busy, setBusy] = useState(false);
  const [res, setRes] = useState<Record<string, any>>({});
  async function runEngine() { setBusy(true); try { setEngine(await (await fetch("/api/evals?suite=engine")).json()); } finally { setBusy(false); } }
  async function runAll() {
    setBusy(true);
    for (const c of cases) {
      setRes((r) => ({ ...r, [c.id]: { running: true } }));
      try { const j = await (await fetch(`/api/evals?suite=analyst&case=${c.id}`)).json(); setRes((r) => ({ ...r, [c.id]: j })); }
      catch (e: any) { setRes((r) => ({ ...r, [c.id]: { error: e.message } })); }
      await new Promise((ok) => setTimeout(ok, 4000));   // stay under the free-tier rate limit
    }
    setBusy(false);
  }
  const done = Object.values(res).filter((x: any) => x.pass !== undefined); const passed = done.filter((x: any) => x.pass).length;
  return (<div className="space-y-6">
    <div className="card p-4">
      <div className="flex items-center justify-between"><div><div className="font-semibold">Engine suite (deterministic)</div><div className="text-[13px] text-mute">Metric parity with an independent recomputation, cleaning rules, no future leakage, forecast consistency on the live data, read-only SQL, exact calculator.</div></div>
        <button disabled={busy} onClick={runEngine} className="bg-ink text-paper rounded px-3 py-1.5 text-[13px] disabled:opacity-50">Run engine suite</button></div>
      {engine && <div className="mt-3">{engine.error ? <div className="text-risk text-[13px]">{engine.error}</div> : <>
        <div className="text-[14px] font-medium">{engine.passed} / {engine.total} passed</div>
        <ul className="mt-2 space-y-1 text-[13px]">{engine.checks.map((c: any) => <li key={c.id}><span className={c.pass ? "text-cash" : "text-risk"}>{c.pass ? "PASS" : "FAIL"}</span> <span className="num">{c.id}</span> {c.name} — <span className="text-mute">{c.detail}</span></li>)}</ul></>}</div>}
    </div>
    <div className="card p-4">
      <div className="flex items-center justify-between"><div><div className="font-semibold">Analyst suite (live model)</div><div className="text-[13px] text-mute">{cases.length} questions graded in code against numbers computed live from the records. Runs one at a time (~1 minute) to respect rate limits.</div></div>
        <button disabled={busy} onClick={runAll} className="bg-ink text-paper rounded px-3 py-1.5 text-[13px] disabled:opacity-50">Run analyst suite</button></div>
      {done.length > 0 && <div className="text-[14px] font-medium mt-3">{passed} / {done.length} passed</div>}
      <div className="mt-3 divide-y divide-line">{cases.map((c) => { const r = res[c.id]; return (<div key={c.id} className="py-2 text-[13px]">
        <div><span className="num text-mute">{c.id}</span> <span className="text-mute">[{c.ws}]</span> {c.question} {r?.running ? <span className="text-mute">… running</span> : r?.pass === true ? <b className="text-cash">PASS</b> : r?.pass === false ? <b className="text-risk">FAIL</b> : r?.error ? <span className="text-risk">{r.error}</span> : null}</div>
        {r?.answer && <details className="mt-1"><summary className="cursor-pointer text-mute">answer · rule: {r.rule} · tools: {r.tools?.join(", ")} · {Math.round(r.ms / 100) / 10}s</summary><div className="whitespace-pre-wrap mt-1 bg-paper rounded p-2">{r.answer}</div></details>}
      </div>); })}</div>
    </div>
  </div>);
}
