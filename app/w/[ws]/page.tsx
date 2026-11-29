import { metrics, resolveDay, eventInfo, q } from "@/lib/data";
import { evaluateRules } from "@/lib/rules";
import { inr, pct, day, num } from "@/lib/fmt";
import { Kpi, Section, Note, CallBadge, Th, Td, A, Tag } from "@/components/ui";
import { CashPath, Funnel } from "@/components/charts";

export default async function CashRoom({ params, searchParams }: { params: Promise<{ ws: string }>; searchParams: Promise<{ d?: string }> }) {
  const { ws } = await params; const sp = await searchParams;
  const d = await resolveDay(ws, sp.d);
  const ev = await eventInfo(ws);
  const [h, f, funnel, camps, rules] = await Promise.all([
    metrics.headline(ws, d), metrics.forecast(ws, d), metrics.funnel(ws, d), metrics.campaigns(ws, d), evaluateRules(ws, d),
  ]);
  const qs = sp.d ? `?d=${d}` : "";
  const warm = camps.filter((c: any) => c.warm), cold = camps.filter((c: any) => !c.warm);
  const sum = (xs: any[], k: string) => xs.reduce((s, x) => s + Number(x[k] ?? 0), 0);
  const rank: Record<string, number> = { ALERT: 0, STOP: 1, CHANGE: 2 };
  const top = rules.calls.filter((c) => c.call !== "SCALE").sort((a, b) => rank[a.call] - rank[b.call] || (b.amount ?? 0) - (a.amount ?? 0)).slice(0, 6);

  if (!h.has_payment_records) {
    // Supplied dataset: no invoices or payments. Say so, and show what timing would mean.
    const conf = await q(`select confirmed_value_inr v, first_confirmed_at::text c from v_opp_state($1,$2) where stage='partner_confirmed' and support_type='cash'`, [ws, d]);
    const day1 = ev.event_starts_at.slice(0, 10);
    const terms = [0, 15, 30, 45, 60].map((t) => ({ t, v: conf.filter((x: any) => (Date.parse(day1) - Date.parse(x.c.slice(0, 10))) / 864e5 > t).reduce((s: number, x: any) => s + Number(x.v), 0) }));
    const path = await metrics.signedPath(ws, d);
    return (
      <div>
        <h1 className="text-[24px] font-semibold mt-6 leading-snug">{h.signed_partnerships} partnerships signed for {inr(h.signed_value)}; how much of it was cash in the bank before the event is <span className="text-risk">not recorded</span>.</h1>
        <Note>Data as of {day(d)} · {h.days_to_event >= 0 ? `${h.days_to_event} days to the event` : `event was ${-h.days_to_event} days earlier`} · target version: {h.target_version}</Note>
        <div className="grid grid-cols-2 md:grid-cols-5 gap-3 mt-5">
          <Kpi label="Signed partnerships" value={`${h.signed_partnerships} / ${h.signed_goal}`} sub={`${pct(h.signed_partnerships / h.signed_goal)} of goal`} tag="D" />
          <Kpi label="Signed cash value" value={inr(h.signed_cash_value)} sub="reported amount, not bank receipt" tag="D" />
          <Kpi label="In-kind value" value={inr(h.signed_inkind_value)} sub="not cash" tag="D" />
          <Kpi label="Qualified brands" value={`${h.qualified_brands} / ${h.qualified_goal}`} tag="D" />
          <Kpi label="Open pipeline" value={inr(h.open_value)} sub={`${h.stale_open} of ${h.open_opps} stuck > 14 days`} tone={h.stale_open ? "risk" : "ink"} tag="D" />
        </div>
        <Section title="If sponsors paid on normal terms, how much would have arrived before the event?" kicker="What timing means">
          <div className="card p-4">
            <table className="w-full"><thead><tr><Th>Sponsor pays … days after signing</Th><Th r>Cash before the event</Th><Th r>Share of signed cash</Th></tr></thead>
              <tbody>{terms.map((r) => (<tr key={r.t}><Td>{r.t === 0 ? "Same day" : `${r.t} days`}</Td><Td r mono>{inr(r.v)}</Td><Td r mono>{pct(r.v / Math.max(1, h.signed_cash_value))}</Td></tr>))}</tbody></table>
            <Note>Scenario on the supplied records, not a measurement: the dataset holds no invoices or payments. Signing dates are the first partner_confirmed version of each standing cash deal.</Note>
          </div>
        </Section>
        <div className="grid md:grid-cols-2 gap-6">
          <Section title="Funnel" kicker="Prospects → cash">
            <div className="card p-4"><Funnel rows={funnel} /></div>
          </Section>
          <Section title="Warm vs cold channels" kicker="Where signatures came from">
            <div className="card p-4">
              <table className="w-full"><thead><tr><Th>Channel group</Th><Th r>Deals</Th><Th r>Signed</Th><Th r>Signed value</Th><Th r>Still open</Th></tr></thead><tbody>
                <tr><Td>Warm: introductions, inbound</Td><Td r mono>{sum(warm, "opps")}</Td><Td r mono>{sum(warm, "signed")}</Td><Td r mono>{inr(sum(warm, "signed_value"))}</Td><Td r mono>{inr(sum(warm, "open_value"))}</Td></tr>
                <tr><Td>Cold: email, LinkedIn</Td><Td r mono>{sum(cold, "opps")}</Td><Td r mono className="text-risk">{sum(cold, "signed")}</Td><Td r mono>{inr(sum(cold, "signed_value"))}</Td><Td r mono className="text-risk">{inr(sum(cold, "open_value"))}</Td></tr>
              </tbody></table>
              <Note>{num(sum(cold, "attempts"))} cold attempts, {sum(cold, "signed")} signed deals. Details on <A href={`/w/${ws}/pipeline${qs}`}>Pipeline</A>.</Note>
            </div>
          </Section>
        </div>
        <Attention calls={top} ws={ws} qs={qs} />
        <Section title="Signed partnerships over time" kicker="Records">
          <div className="card p-4">
            <CashPath collected={[]} signed={path.map((p: any) => ({ day: p.day, value: Number(p.signed_value) }))} startDay={ev.history_start} cutoff={d} legend="Confirmed value of signed partnerships (cash + in-kind); no payment records exist" />
          </div>
        </Section>
      </div>
    );
  }

  const path = await metrics.cashPath(ws, d);
  const goalPct = f?.cash_goal_inr ? f.forecast_by_day1 / f.cash_goal_inr : null;
  return (
    <div>
      <h1 className="text-[24px] font-semibold mt-6 leading-snug">
        {inr(f.collected_inr)} in the bank. Forecast by Day 1: {inr(f.forecast_by_day1)}{" "}
        {f.cash_goal_inr ? <>vs goal {inr(f.cash_goal_inr)} — <span className={f.gap_to_goal > 0 ? "text-risk" : "text-cash"}>{f.gap_to_goal > 0 ? `${inr(f.gap_to_goal)} short` : `${inr(-f.gap_to_goal)} ahead`}</span>.</> : null}
      </h1>
      <Note>Data as of {day(d)} · {h.days_to_event} days to Day 1 ({day(ev.event_starts_at)}) · cash counts only money received, excluding GST and in-kind · goal: {h.target_version}</Note>
      <div className="grid grid-cols-2 md:grid-cols-5 gap-3 mt-5">
        <Kpi label="Cash collected" value={inr(f.collected_inr)} sub={f.cash_goal_inr ? `${pct(f.collected_inr / f.cash_goal_inr)} of goal` : undefined} tone="cash" tag="SIM" />
        <Kpi label="Forecast by Day 1" value={inr(f.forecast_by_day1)} sub={goalPct ? `${pct(goalPct)} of goal` : undefined} tone={goalPct && goalPct < 1 ? "warn" : "cash"} tag="SIM" />
        <Kpi label="Owed, unlikely before Day 1" value={inr(f.at_risk_inr)} sub={`of ${inr(f.outstanding_inr)} still owed`} tone="risk" tag="SIM" />
        <Kpi label="Signed cash" value={inr(h.signed_cash_value)} sub={`${h.signed_partnerships} deals · in-kind ${inr(h.signed_inkind_value)} not counted`} tag="SIM" />
        <Kpi label="Open pipeline" value={inr(f.pipeline_open_value)} sub={`upside by Day 1 ≈ ${inr(f.pipeline_upside_by_day1)} (not in forecast)`} tag="A" />
      </div>
      <Section title="Cash path to Day 1" kicker="Received vs signed">
        <div className="card p-4">
          <CashPath collected={path.map((p: any) => ({ day: p.day, value: Number(p.collected) }))} signed={path.map((p: any) => ({ day: p.day, value: Number(p.signed_cash) }))}
            goal={f.cash_goal_inr} forecast={f.forecast_by_day1} cutoff={f.cutoff} startDay={ev.history_start} />
          <Note>Forecast = cash received + each unpaid amount × its chance of landing by {day(f.cutoff)}. Chances use the invoice due date, the sponsor segment's usual delay and a ± window (method on <A href={`/w/${ws}/data${qs}`}>Data</A>). Open deals are not in the forecast.</Note>
        </div>
      </Section>
      <Attention calls={top} ws={ws} qs={qs} />
      <div className="grid md:grid-cols-2 gap-6">
        <Section title="Funnel" kicker="Prospects → cash">
          <div className="card p-4"><Funnel rows={funnel} /></div>
        </Section>
        <Section title="Warm vs cold channels" kicker="Where cash comes from">
          <div className="card p-4">
            <table className="w-full"><thead><tr><Th>Channel group</Th><Th r>Deals</Th><Th r>Signed</Th><Th r>Signed cash</Th></tr></thead><tbody>
              <tr><Td>Warm: renewals, intros, inbound, self-serve</Td><Td r mono>{sum(warm, "opps")}</Td><Td r mono>{sum(warm, "signed")}</Td><Td r mono>{inr(sum(warm, "signed_cash_value"))}</Td></tr>
              <tr><Td>Cold: email, LinkedIn</Td><Td r mono>{sum(cold, "opps")}</Td><Td r mono className="text-risk">{sum(cold, "signed")}</Td><Td r mono>{inr(sum(cold, "signed_cash_value"))}</Td></tr>
            </tbody></table>
            <Note>{num(sum(cold, "attempts"))} cold outreach attempts produced {sum(cold, "signed")} signed deals. See <A href={`/w/${ws}/pipeline${qs}`}>Pipeline</A>.</Note>
          </div>
        </Section>
      </div>
    </div>
  );
}

function Attention({ calls, ws, qs }: { calls: any[]; ws: string; qs: string }) {
  if (!calls.length) return null;
  return (
    <Section title="Needs attention" kicker="From the rules on Decide" right={<A href={`/w/${ws}/decide${qs}`}>All calls →</A>}>
      <div className="card divide-y divide-line">
        {calls.map((c, i) => (
          <div key={i} className="p-3 grid grid-cols-[70px_1fr_auto] gap-3 items-start">
            <CallBadge call={c.call} />
            <div><div className="text-[14px] font-medium">{c.subject}</div><div className="text-[13px] text-mute">{c.why}. {c.action}</div></div>
            <div className="num text-[14px]">{c.amount ? inr(c.amount) : ""}</div>
          </div>))}
      </div>
    </Section>
  );
}
