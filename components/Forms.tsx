"use client";
import { useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { createTask, updateTask, deleteTask, setThreshold, resetThresholds, setCampaignStatus, updateCampaign, recordPayment, changeStage, uploadWorkbook, resetWorkspace } from "@/app/actions";

function useAct() {
  const [pending, start] = useTransition(); const [msg, setMsg] = useState<string | null>(null); const router = useRouter();
  const run = (fn: () => Promise<any>, ok = "Saved") => start(async () => { try { await fn(); setMsg(ok); router.refresh(); } catch (e: any) { setMsg(`Error: ${e.message}`); } });
  return { pending, msg, run };
}
const inp = "border border-line rounded-lg px-2.5 py-1.5 text-[14px] bg-white";
const btn = "bg-brand text-white rounded-lg px-3.5 py-1.5 text-[14px] font-semibold disabled:opacity-50";

export function ThresholdRow({ ws, t }: { ws: string; t: any }) {
  const [v, setV] = useState(String(t.value)); const [n, setN] = useState(String(t.min_sample)); const { pending, msg, run } = useAct();
  return (<div className="flex flex-wrap items-center gap-2">
    <label className="text-[12px] text-mute">value</label><input className={`${inp} w-24 num`} value={v} onChange={(e) => setV(e.target.value)} />
    <label className="text-[12px] text-mute">min sample</label><input className={`${inp} w-24 num`} value={n} onChange={(e) => setN(e.target.value)} />
    <button disabled={pending} className={btn} onClick={() => run(() => setThreshold(ws, t.id, Number(v), Number(n)))}>Apply</button>
    {msg && <span className="text-[12px] text-mute">{msg}</span>}
  </div>);
}
export function ResetThresholds({ ws }: { ws: string }) { const { pending, run } = useAct(); return <button disabled={pending} className="text-[13px] underline" onClick={() => run(() => resetThresholds(ws))}>Reset all thresholds</button>; }

export function CallToTask({ ws, call }: { ws: string; call: any }) {
  const { pending, msg, run } = useAct();
  if (msg === "Task created") return <span className="text-[12px] text-cash">Task created</span>;
  return <button disabled={pending} className="text-[13px] font-semibold text-brand border border-brand/30 bg-brandbg rounded-lg px-3 py-1 whitespace-nowrap" onClick={() => run(() => createTask(ws, {
    title: `${call.call === "STOP" ? "Stop" : call.call === "SCALE" ? "Scale" : "Act on"}: ${call.subject}`.slice(0, 140), detail: call.action,
    priority: call.call === "ALERT" || call.rule === "overdue" ? "P0" : "P1", evidence: `${call.why} (rule ${call.rule}: value ${call.value}, threshold ${call.threshold}, n=${call.n})`,
    sponsor_campaign_id: ["stop_channel", "scale_channel", "opt_out"].includes(call.rule) ? call.subject_id : null,
    opportunity_id: call.rule === "stale_deal" ? call.subject_id : null,
  }, "rule"), "Task created")}>Make task</button>;
}

export function TaskBoard({ ws, tasks, owners }: { ws: string; tasks: any[]; owners: string[] }) {
  const { pending, msg, run } = useAct();
  const cols = [["todo", "To do"], ["doing", "Doing"], ["blocked", "Blocked"], ["done", "Done"]] as const;
  const today = new Date().toISOString().slice(0, 10);
  return (<div>
    {msg && <div className="text-[12px] text-mute mb-2">{msg}</div>}
    <div className="grid md:grid-cols-4 gap-3">
      {cols.map(([k, label]) => (<div key={k} className="bg-[#ebe9e3] rounded-2xl p-3 min-h-[160px]">
        <div className="text-[14px] font-semibold px-1 mb-3 flex justify-between"><span>{label}</span><span className="text-mute num">{tasks.filter((t) => t.status === k).length}</span></div>
        <div className="space-y-2">{tasks.filter((t) => t.status === k).map((t) => (
          <div key={t.id} className="card p-3.5 text-[14px] shadow-[0_1px_2px_rgba(0,0,0,.04)]">
            <div className="flex justify-between gap-2"><span className="font-medium">{t.title}</span><span className={`num text-[12px] font-semibold px-1.5 rounded ${t.priority === "P0" ? "bg-riskbg text-risk" : "bg-line text-mute"}`}>{t.priority}</span></div>
            {t.detail && <div className="text-[12px] text-mute mt-1">{t.detail}</div>}
            <div className="text-[12px] text-mute mt-1">{t.owner_name ?? "unassigned"}{t.due_date ? ` · due ${t.due_date.slice(0, 10)}` : ""}{t.due_date && t.due_date.slice(0, 10) < today && t.status !== "done" ? " · overdue" : ""}</div>
            {t.source !== "manual" && <div className="text-[11px] mt-1"><span className="px-1.5 py-0.5 rounded bg-brandbg text-brand font-medium">{t.source === "analyst" ? "from analyst, confirmed" : "from rule"}</span></div>}
            {t.evidence && <div className="text-[11px] text-mute mt-1">Why: {t.evidence}</div>}
            <div className="flex flex-wrap gap-1 mt-2">
              <select disabled={pending} className={inp} value={t.status} onChange={(e) => run(() => updateTask(ws, t.id, { status: e.target.value }))}>
                {cols.map(([v, l]) => <option key={v} value={v}>{l}</option>)}</select>
              <select disabled={pending} className={inp} value={t.owner_name ?? ""} onChange={(e) => run(() => updateTask(ws, t.id, { owner_name: e.target.value }))}>
                <option value="">owner…</option>{owners.map((o) => <option key={o}>{o}</option>)}</select>
              <button disabled={pending} className="text-[12px] text-mute underline" onClick={() => run(() => deleteTask(ws, t.id), "Deleted")}>delete</button>
            </div>
          </div>))}</div>
      </div>))}
    </div>
  </div>);
}

export function NewTask({ ws, owners, campaigns }: { ws: string; owners: string[]; campaigns: { id: string; name: string }[] }) {
  const { pending, msg, run } = useAct();
  return (<form className="card p-4 flex flex-wrap gap-2 items-end" action={(fd) => run(() => createTask(ws, {
    title: fd.get("title"), detail: fd.get("detail") || null, owner_name: fd.get("owner") || null, due_date: fd.get("due") || null,
    priority: fd.get("priority"), sponsor_campaign_id: fd.get("campaign") || null }), "Task created")}>
    <input name="title" required placeholder="Task" className={`${inp} flex-1 min-w-[220px]`} />
    <input name="detail" placeholder="Detail (optional)" className={`${inp} flex-1 min-w-[200px]`} />
    <select name="owner" className={inp}><option value="">owner…</option>{owners.map((o) => <option key={o}>{o}</option>)}</select>
    <select name="campaign" className={inp}><option value="">campaign…</option>{campaigns.map((c) => <option key={c.id} value={c.id}>{c.name}</option>)}</select>
    <input name="due" type="date" className={inp} />
    <select name="priority" className={inp} defaultValue="P1"><option>P0</option><option>P1</option><option>P2</option></select>
    <button disabled={pending} className={btn}>Add task</button>{msg && <span className="text-[12px] text-mute">{msg}</span>}
  </form>);
}

export function CampaignEdit({ ws, id, owner, budget, spent, owners }: { ws: string; id: string; owner: string; budget: number | null; spent: number | null; owners: string[] }) {
  const [o, setO] = useState(owner ?? ""); const [b, setB] = useState(budget == null ? "" : String(budget)); const [sp, setSp] = useState(spent == null ? "" : String(spent));
  const { pending, msg, run } = useAct();
  const num = (x: string) => (x.trim() === "" ? null : Math.round(Number(x.replace(/[,₹\s]/g, ""))));
  return (<div className="flex flex-wrap items-center gap-1.5">
    <select className={`${inp} w-[130px]`} value={o} onChange={(e) => setO(e.target.value)}>{[owner, ...owners.filter((x) => x !== owner)].map((x) => <option key={x} value={x}>{x}</option>)}</select>
    <input className={`${inp} w-[96px] num`} placeholder="budget ₹" value={b} onChange={(e) => setB(e.target.value)} title="Budget, ₹" />
    <input className={`${inp} w-[96px] num`} placeholder="spent ₹" value={sp} onChange={(e) => setSp(e.target.value)} title="Spent to date, ₹" />
    <button disabled={pending} className={btn} onClick={() => run(() => updateCampaign(ws, id, { owner_name: o, budget_inr: num(b), spent_inr: num(sp) }))}>Save</button>
    {msg && <span className="text-[12px] text-mute">{msg}</span>}
  </div>);
}

export function CampaignStatus({ ws, id, status }: { ws: string; id: string; status: string }) {
  const { pending, run } = useAct();
  return <select disabled={pending} className={inp} value={status} onChange={(e) => run(() => setCampaignStatus(ws, id, e.target.value))}>
    <option value="active">active</option><option value="paused">paused</option><option value="stopped">stopped</option></select>;
}

export function PaymentForm({ ws, invoices, maxDay }: { ws: string; invoices: any[]; maxDay: string }) {
  const { pending, msg, run } = useAct();
  return (<form className="flex flex-wrap gap-2 items-end" action={(fd) => run(() => recordPayment(ws, String(fd.get("inv")), Number(fd.get("amt")), String(fd.get("on"))), "Payment recorded — numbers updated")}>
    <select name="inv" required className={`${inp} max-w-[320px]`}>{invoices.map((i) => <option key={i.invoice_id} value={i.invoice_id}>{i.invoice_id} · {i.brand_name} · owed ₹{Number(i.outstanding_inr).toLocaleString("en-IN")}</option>)}</select>
    <input name="amt" type="number" min="1" required placeholder="Amount ₹" className={`${inp} w-32 num`} />
    <input name="on" type="date" required defaultValue={maxDay} max={maxDay} className={inp} />
    <button disabled={pending} className={btn}>Record payment</button>{msg && <span className="text-[12px] text-mute">{msg}</span>}
  </form>);
}

export function StageForm({ ws, opps, maxDay }: { ws: string; opps: any[]; maxDay: string }) {
  const { pending, msg, run } = useAct();
  return (<form className="flex flex-wrap gap-2 items-end" action={(fd) => run(() => changeStage(ws, String(fd.get("opp")), String(fd.get("stage")), String(fd.get("on")), fd.get("val") ? Number(fd.get("val")) : undefined), "Stage changed — numbers updated")}>
    <select name="opp" required className={`${inp} max-w-[320px]`}>{opps.map((o) => <option key={o.opportunity_id} value={o.opportunity_id}>{o.opportunity_id} · {o.opportunity_name} · {o.stage}</option>)}</select>
    <select name="stage" className={inp}>{["prospecting", "contacted", "proposal_sent", "negotiating", "partner_confirmed", "lost", "withdrawn"].map((s) => <option key={s}>{s}</option>)}</select>
    <input name="val" type="number" placeholder="Confirmed ₹ (if confirmed)" className={`${inp} w-48 num`} />
    <input name="on" type="date" required defaultValue={maxDay} max={maxDay} className={inp} />
    <button disabled={pending} className={btn}>Change stage</button>{msg && <span className="text-[12px] text-mute">{msg}</span>}
  </form>);
}

export function UploadForm({ ws }: { ws: string }) {
  const { pending, msg, run } = useAct();
  return (<form className="flex flex-wrap gap-2 items-center" action={(fd) => run(() => uploadWorkbook(ws, fd), "Workbook loaded — every page now reads it")}>
    <input name="file" type="file" accept=".xlsx" required className="text-[13px]" />
    <button disabled={pending} className={btn}>Upload and replace records</button>{msg && <span className="text-[12px] text-mute">{msg}</span>}
  </form>);
}
export function ResetForm({ ws }: { ws: string }) {
  const { pending, msg, run } = useAct();
  return (<span><button disabled={pending} className="border border-line rounded-lg px-3 py-1.5 text-[14px] bg-white" onClick={() => run(() => resetWorkspace(ws), "Original workbook reloaded")}>Reset to original workbook</button>{msg && <span className="text-[12px] text-mute ml-2">{msg}</span>}</span>);
}
