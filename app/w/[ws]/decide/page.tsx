import { resolveDay, q, metrics, wsInfo } from "@/lib/data";
import { evaluateRules } from "@/lib/rules";
import { inr, day, pct, num } from "@/lib/fmt";
import { PageHead, Section, Note, CallBadge, Card, Chip } from "@/components/ui";
import { ThresholdRow, ResetThresholds, CallToTask } from "@/components/Forms";

const GROUPS: [string, string, string][] = [
  ["ALERT", "Alert", "The whole plan is off pace"], ["STOP", "Stop", "Effort that is not turning into signatures"],
  ["CHANGE", "Change", "Deals and money that need a different move this week"], ["SCALE", "Scale", "Channels earning more hours and introductions"]];

export default async function Decide({ params, searchParams }: { params: Promise<{ ws: string }>; searchParams: Promise<{ d?: string }> }) {
  const { ws } = await params; const d = await resolveDay(ws, (await searchParams).d);
  const { calls, th } = await evaluateRules(ws, d);
  calls.sort((a, b) => (b.amount ?? 0) - (a.amount ?? 0));
  const counts = Object.fromEntries(GROUPS.map(([k]) => [k, calls.filter((c) => c.call === k).length]));
  const bets = wsInfo(ws).kind === "simulated" ? await betSignals(ws, d) : null;
  const decisions = await q("select * from app_decision where ws=$1 order by created_at desc limit 20", [ws]);
  return (<div>
    <PageHead title="Decide">
      On {day(d)} the rules make <b>{calls.length} calls</b>: {GROUPS.filter(([k]) => counts[k]).map(([k, l]) => `${counts[k]} ${l.toLowerCase()}`).join(", ")}.
      {" "}Same records and thresholds always give the same calls; move the date to replay any day, or edit a threshold below and every page recomputes.
    </PageHead>

    {bets && (<Section title="The plan's five bets" kicker="Each bet's early signal against its scale / change / stop lines (slide 3 of the plan)">
      <div className="grid md:grid-cols-2 xl:grid-cols-5 gap-4">
        {bets.map((b) => (<div key={b.n} className="card p-4 flex flex-col">
          <div className="flex items-center justify-between"><span className="text-[13px] font-semibold text-mute">BET {b.n}</span><CallBadge call={b.call} /></div>
          <div className="text-[17px] font-semibold mt-1.5 leading-snug">{b.name}</div>
          <div className="num text-[26px] font-semibold mt-3 leading-tight">{b.value}</div>
          <div className="text-[13.5px] text-mute">{b.metric}</div>
          <div className="text-[13.5px] mt-3 pt-3 border-t border-line/70 leading-snug">{b.line}</div>
        </div>))}
      </div>
    </Section>)}

    {GROUPS.filter(([k]) => counts[k]).map(([k, label, sub]) => (
      <Section key={k} title={`${label} · ${counts[k]}`} kicker={sub}>
        <div className="grid md:grid-cols-2 gap-4">
          {calls.filter((c) => c.call === k).map((c, i) => (<div key={i} className="card p-4 flex flex-col">
            <div className="flex items-start justify-between gap-3">
              <div className="flex items-center gap-2.5 min-w-0"><CallBadge call={c.call} /><span className="text-[16.5px] font-semibold truncate">{c.subject}</span></div>
              {c.amount ? <span className="num text-[17px] font-semibold whitespace-nowrap">{inr(c.amount)}</span> : null}</div>
            <p className="text-[15px] mt-2 leading-snug">{c.why}.</p>
            <div className="flex flex-wrap items-center gap-2 mt-2 text-[13px] text-mute">
              <Chip>{c.rule.replaceAll("_", " ")}</Chip><span className="num">value {fmtV(c.value)} vs threshold {fmtV(c.threshold)}</span><span className="num">· n = {c.n}</span></div>
            <div className="mt-3 pt-3 border-t border-line/70 flex items-center justify-between gap-3">
              <p className="text-[14.5px]"><b>Move:</b> {c.action}</p><CallToTask ws={ws} call={c} /></div>
          </div>))}
        </div>
      </Section>))}

    <Section title="Thresholds" kicker="Editable; every page and the analyst use the new value at once" right={<ResetThresholds ws={ws} />}>
      <div className="card divide-y divide-line/70">{th.map((t) => (<div key={t.id} className="px-5 py-4 flex flex-wrap justify-between gap-4 items-center">
        <div><div className="font-semibold text-[15.5px]">{t.label}</div><div className="text-[13.5px] text-mute max-w-[720px]">{t.explain}</div></div>
        <ThresholdRow ws={ws} t={t} /></div>))}</div>
    </Section>
    {decisions.length > 0 && (<Section title="Decision log">
      <div className="card divide-y divide-line/70">{decisions.map((x: any) => (<div key={x.id} className="px-5 py-3 text-[14.5px] flex gap-3"><CallBadge call={x.call} /> {x.subject} · {x.reasoning}</div>))}</div>
    </Section>)}
  </div>);
}

const fmtV = (v: any) => (typeof v === "number" ? (Math.abs(v) < 1 && v !== 0 ? v.toFixed(2) : Math.round(v * 100) / 100).toLocaleString("en-IN") : String(v));

async function betSignals(ws: string, d: string) {
  const [camps, f, rec, inv] = await Promise.all([metrics.campaigns(ws, d), metrics.forecast(ws, d), metrics.receivables(ws, d), metrics.inventory(ws, d)]);
  const [adv] = await q(`select count(distinct opportunity_id) filter (where milestone like 'advance%')::int a, count(distinct opportunity_id)::int n
    from src_invoices where ws=$1 and not is_copy and issued_at <= f_cut($2) and issued_at >= '2026-10-01'`, [ws, d]);
  const [lag] = await q(`select percentile_cont(0.5) within group (order by extract(epoch from (i.first_issue - o.first_confirmed_at))/86400) m from v_opp_state($1,$2) o
    join (select opportunity_id, min(issued_at) first_issue from src_invoices where ws=$1 and not is_copy group by 1) i using (opportunity_id)
    where o.first_confirmed_at >= f_cut($2) - interval '45 days' and i.first_issue <= f_cut($2)`, [ws, d]);
  const warm = camps.filter((c: any) => c.warm), cold = camps.filter((c: any) => !c.warm);
  const S = (xs: any[], k: string) => xs.reduce((s, x) => s + Number(x[k] ?? 0), 0);
  const overdue = rec.filter((r: any) => r.status === "overdue");
  const slot = (id: string) => inv.find((s: any) => s.slot_id === id);
  const packs = slot("S60"), tops = slot("S71");
  const accept = adv.n ? adv.a / adv.n : 0;
  return [
    { n: 1, name: "Warm desk", value: `${S(warm, "signed")} of ${S(camps, "signed")}`, metric: `signed deals from warm channels · cold: ${num(S(cold, "attempts"))} attempts, ${S(cold, "signed")} signed`,
      call: S(cold, "signed") === 0 && S(cold, "attempts") > 0 ? "SCALE" : "HOLD", line: "Stop a channel at ≥ 5 deals, 0 signed, ≥ 2 stuck > 14 d, or opt-outs > 5%." },
    { n: 2, name: "Collections desk", value: inr(S(overdue, "outstanding_inr")), metric: `overdue on ${overdue.length} invoices · signature → invoice ${lag?.m == null ? "—" : `${Math.round(Number(lag.m))} days`} (median, last 45 d)`,
      call: overdue.length ? "CHANGE" : "SCALE", line: "Overdue > 7 days → daily chase. Chance by Day 1 < 50% on ≥ ₹2 L → ask for an advance or escalate to AP." },
    { n: 3, name: "Advance clause", value: pct(accept), metric: `of deals invoiced since 1 Oct took the 50% advance (${adv.a} of ${adv.n})`,
      call: accept >= 0.4 ? "SCALE" : accept < 0.2 ? "CHANGE" : "HOLD", line: "≥ 40% → make it the default. < 20% → offer 30% or a bigger bonus." },
    { n: 4, name: "Self-serve packs", value: packs ? `${packs.sold} / ${packs.units}` : "—", metric: packs ? `packs sold · ${inr(packs.sold_value)}, paid at checkout` : "",
      call: packs && packs.sold >= packs.units ? "SCALE" : packs && packs.sold < 5 ? "STOP" : "HOLD", line: "Sold out → add 20 packs. < 5 sold in 2 weeks, or a core deal downgraded → close the store." },
    { n: 5, name: "Barter top-ups", value: tops ? `${tops.sold}` : "—", metric: tops ? `partners added cash · ${inr(tops.sold_value)}` : "",
      call: "HOLD", line: "Asked only inside renewal calls. < 10% acceptance or one partner walks → stop asking." },
  ] as { n: number; name: string; value: string; metric: string; call: string; line: string }[];
}
