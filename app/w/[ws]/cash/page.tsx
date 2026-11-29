import { metrics, resolveDay } from "@/lib/data";
import { inr, pct, day } from "@/lib/fmt";
import { Section, Th, Td, Note, Kpi } from "@/components/ui";

export default async function Receivables({ params, searchParams }: { params: Promise<{ ws: string }>; searchParams: Promise<{ d?: string }> }) {
  const { ws } = await params; const d = await resolveDay(ws, (await searchParams).d);
  const f = await metrics.forecast(ws, d);
  if (!f) return (
    <div className="mt-8 card p-6 max-w-[760px]">
      <h1 className="text-[22px] font-semibold">This dataset has no invoices or payments.</h1>
      <p className="mt-3 text-[15px] leading-relaxed">The supplied CampusFest workbook records partner_confirmed values, which it describes as reported amounts and not proof of bank receipt. There is no invoice, due date or payment table, so cash collected, overdue amounts and a Day-1 cash forecast <b>cannot be computed</b> here. The analyst will say the same.</p>
      <p className="mt-3 text-[15px] leading-relaxed">The Cash room shows a scenario instead: how much signed cash would have arrived before the event if sponsors paid 0–60 days after signing. The Mood Indigo 2026 workspace shows what this page looks like with invoices and payments.</p>
    </div>);
  const rec = await metrics.receivables(ws, d);
  const bySeg = Object.values(rec.reduce((m: any, r: any) => { const k = r.segment ?? "—"; m[k] ??= { seg: k, out: 0, exp: 0 }; m[k].out += Number(r.outstanding_inr); m[k].exp += Number(r.expected_by_day1); return m; }, {})) as any[];
  return (
    <div>
      <h1 className="text-[24px] font-semibold mt-6">{inr(f.outstanding_inr)} is owed; about {inr(f.expected_from_receivables)} of it is likely to land by {day(f.cutoff)}.</h1>
      <Note>Data as of {day(d)}. Amounts exclude GST. Probability = chance the payment arrives by the eve of Day 1 (method on the Data page).</Note>
      <div className="grid grid-cols-2 md:grid-cols-4 gap-3 mt-5">
        <Kpi label="Collected" value={inr(f.collected_inr)} tone="cash" />
        <Kpi label="Owed" value={inr(f.outstanding_inr)} />
        <Kpi label="Likely by Day 1" value={inr(f.expected_from_receivables)} tone="cash" />
        <Kpi label="Unlikely by Day 1" value={inr(f.at_risk_inr)} tone="risk" />
      </div>
      <Section title="By sponsor segment" kicker="Who pays slowly">
        <div className="card overflow-x-auto"><table className="w-full"><thead><tr><Th>Segment</Th><Th r>Owed</Th><Th r>Likely by Day 1</Th><Th r>Share likely</Th></tr></thead><tbody>
          {bySeg.sort((a, b) => b.out - a.out).map((s) => (<tr key={s.seg}><Td>{s.seg}</Td><Td r mono>{inr(s.out)}</Td><Td r mono>{inr(s.exp)}</Td><Td r mono>{pct(s.exp / Math.max(1, s.out))}</Td></tr>))}
        </tbody></table></div>
      </Section>
      <Section title={`Open receivables (${rec.length})`} kicker="Least likely first">
        <div className="card overflow-x-auto">
          <table className="w-full min-w-[960px]"><thead><tr><Th>Sponsor</Th><Th>Invoice</Th><Th r>Owed</Th><Th>Due</Th><Th>Status</Th><Th>Expected</Th><Th r>Chance by Day 1</Th><Th r>Likely</Th><Th>PO / vendor code</Th></tr></thead><tbody>
            {rec.map((r: any) => (<tr key={r.ref_id + r.kind}>
              <Td><div>{r.brand_name}</div><div className="text-[12px] text-mute">{r.segment}</div></Td>
              <Td><div className="num text-[13px]">{r.kind === "invoice" ? r.ref_id : "not invoiced yet"}</div><div className="text-[12px] text-mute">{r.milestone ?? ""}</div></Td>
              <Td r mono>{inr(r.outstanding_inr)}</Td><Td>{r.due_at ? day(r.due_at) : "—"}</Td>
              <Td className={r.status === "overdue" ? "text-risk" : ""}>{r.status}{r.days_overdue ? ` · ${r.days_overdue}d` : ""}</Td>
              <Td>{day(r.expected_date)}</Td>
              <Td r mono className={Number(r.p_by_day1) < 0.5 ? "text-risk" : "text-cash"}>{pct(r.p_by_day1)}</Td><Td r mono>{inr(r.expected_by_day1)}</Td>
              <Td className="text-[12px]">{r.kind === "invoice" ? `${r.po ? "PO ✓" : "no PO"} · ${r.vendor_code ? "vendor code ✓" : "no vendor code"}` : "—"}</Td>
            </tr>))}
          </tbody></table>
        </div>
        <Note>Record a payment on the Data page or ask the analyst to propose one; the forecast updates immediately.</Note>
      </Section>
    </div>
  );
}
