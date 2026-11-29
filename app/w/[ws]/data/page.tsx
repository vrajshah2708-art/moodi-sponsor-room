import { q, resolveDay, eventInfo, wsInfo, metrics } from "@/lib/data";
import { DEFINITIONS, CANNOT_ANSWER } from "@/lib/definitions";
import { day } from "@/lib/fmt";
import { Section, Note, Th, Td } from "@/components/ui";
import { PaymentForm, StageForm, UploadForm, ResetForm } from "@/components/Forms";
import { SOURCE_TABLES } from "@/lib/load";

export default async function Data({ params, searchParams }: { params: Promise<{ ws: string }>; searchParams: Promise<{ d?: string }> }) {
  const { ws } = await params; const d = await resolveDay(ws, (await searchParams).d);
  const ev = await eventInfo(ws); const info = wsInfo(ws);
  const counts = await Promise.all(SOURCE_TABLES.map(async (t) => {
    const [r] = await q(`select count(*)::int n, count(*) filter (where is_copy)::int copies from ${t} where ws=$1`.replace(", count(*) filter (where is_copy)::int copies", ["src_event", "src_targets"].includes(t) ? ", 0 copies" : ", count(*) filter (where is_copy)::int copies"), [ws]);
    return { t, ...r };
  }));
  const log = await q("select at::text, actor, action, detail from app_change_log where ws=$1 order by id desc limit 25", [ws]);
  const targets = await q("select * from src_targets where ws=$1 order by effective_at", [ws]);
  const invoices = (await metrics.receivables(ws, ev.history_end)).filter((r: any) => r.kind === "invoice");
  const opps = await metrics.opps(ws, ev.history_end);
  return (
    <div>
      <h1 className="text-[24px] font-semibold mt-6">{info.label}: what the records are, how they are cleaned, and what they cannot tell you.</h1>
      <Note>{info.description} Records: {day(ev.history_start)} → {day(ev.history_end)}. Event starts {day(ev.event_starts_at)}.</Note>
      <Section title="Change the data" kicker="Every page and the analyst read these records">
        <div className="card p-4 space-y-4">
          {invoices.length > 0 && <div><div className="text-[13px] font-medium mb-1">Record a payment</div><PaymentForm ws={ws} invoices={invoices} maxDay={ev.history_end} /></div>}
          <div><div className="text-[13px] font-medium mb-1">Change a deal stage</div><StageForm ws={ws} opps={opps} maxDay={ev.history_end} /></div>
          <div><div className="text-[13px] font-medium mb-1">Upload a workbook (same sheets and columns; replaces this workspace's records)</div><UploadForm ws={ws} /></div>
          <div className="flex items-center gap-3"><a className="underline text-[13px]" href={`/api/export?ws=${ws}`}>Download the current records (.xlsx)</a><ResetForm ws={ws} /></div>
        </div>
      </Section>
      <Section title="Cleaning report" kicker="Loaded rows and import copies">
        <div className="card overflow-x-auto"><table className="w-full"><thead><tr><Th>Table</Th><Th r>Rows kept</Th><Th r>Import copies (counted once)</Th></tr></thead><tbody>
          {counts.filter((c: any) => c.n > 0).map((c: any) => (<tr key={c.t}><Td mono>{c.t}</Td><Td r mono>{c.n}</Td><Td r mono>{c.copies}</Td></tr>))}
        </tbody></table></div>
      </Section>
      <Section title="Targets (versioned)" kicker="The goal in force on a day is the latest version effective by then">
        <div className="card overflow-x-auto"><table className="w-full"><thead><tr><Th>Effective</Th><Th>Version</Th><Th r>Qualified goal</Th><Th r>Partnerships goal</Th><Th r>Cash goal</Th></tr></thead><tbody>
          {targets.map((t: any, i: number) => (<tr key={i}><Td>{day(t.effective_at)}</Td><Td>{t.target_version}</Td><Td r mono>{t.qualified_brands_goal}</Td><Td r mono>{t.confirmed_partnerships_goal}</Td><Td r mono>{t.cash_goal_inr ? `₹${Number(t.cash_goal_inr).toLocaleString("en-IN")}` : "not set"}</Td></tr>))}
        </tbody></table></div>
      </Section>
      <Section title="Definitions and assumptions" kicker="Shared with the analyst">
        <div className="card divide-y divide-line">{Object.entries(DEFINITIONS).map(([k, v]) => (<div key={k} className="p-3 grid md:grid-cols-[220px_1fr] gap-2 text-[13px]"><div className="num text-mute">{k}</div><div>{v}</div></div>))}</div>
      </Section>
      <Section title="What these records cannot tell you" kicker="The analyst says so instead of guessing">
        <ul className="card p-4 list-disc ml-5 text-[14px] space-y-1">{CANNOT_ANSWER[info.kind].map((x) => <li key={x}>{x}</li>)}</ul>
      </Section>
      <Section title="Change log" kicker="Latest 25">
        <div className="card overflow-x-auto"><table className="w-full"><thead><tr><Th>When (server time)</Th><Th>Who</Th><Th>What</Th><Th>Detail</Th></tr></thead><tbody>
          {log.map((l: any, i: number) => (<tr key={i}><Td mono className="text-[12px]">{l.at.slice(0, 19)}</Td><Td>{l.actor}</Td><Td>{l.action}</Td><Td className="text-[12px] num break-all">{String(l.detail ?? "").slice(0, 220)}</Td></tr>))}
        </tbody></table></div>
      </Section>
    </div>
  );
}
