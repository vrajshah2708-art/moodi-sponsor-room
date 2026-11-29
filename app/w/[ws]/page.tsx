import { metrics, resolveDay, eventInfo, q, season, projection, bankedByCampaign, budgets } from "@/lib/data";
import { evaluateRules } from "@/lib/rules";
import { inr, pct, day, num } from "@/lib/fmt";
import { PageHead, Kpi, Card, Section, CallBadge, Th, Td, Tag, FunnelBars, Chip, A, Note } from "@/components/ui";
import { SeasonChart } from "@/components/SeasonChart";

const shortDay = (s: string) => new Date(s.slice(0, 10) + "T00:00:00Z").toLocaleDateString("en-GB", { day: "numeric", month: "short", timeZone: "UTC" });

export default async function Measure({ params, searchParams }: { params: Promise<{ ws: string }>; searchParams: Promise<{ d?: string }> }) {
  const { ws } = await params; const sp = await searchParams;
  const d = await resolveDay(ws, sp.d);
  const ev = await eventInfo(ws);
  const day1 = ev.event_starts_at.slice(0, 10);
  const [h, f, funnel, camps, rules, ser, owners, targets, bud] = await Promise.all([
    metrics.headline(ws, d), metrics.forecast(ws, d), metrics.funnel(ws, d), metrics.campaigns(ws, d), evaluateRules(ws, d), season(ws, d),
    q("select sponsor_campaign_id, owner_name from src_campaigns where ws=$1 and not is_copy", [ws]),
    q("select effective_at::date::text d from src_targets where ws=$1 order by effective_at", [ws]), budgets(ws),
  ]);
  const qs = sp.d ? `?d=${d}` : "";
  const markers = targets.slice(1).filter((t: any) => t.d <= d).map((t: any) => ({ day: t.d, label: "Goal revised" }));
  const fv = (k: string) => funnel.find((x: any) => x.stage === k)?.value ?? 0;
  const callFor = (id: string) => rules.calls.find((c) => c.subject_id === id && ["stop_channel", "scale_channel", "opt_out"].includes(c.rule));
  const owner = (id: string) => bud.find((o: any) => o.sponsor_campaign_id === id)?.owner_name ?? owners.find((o: any) => o.sponsor_campaign_id === id)?.owner_name ?? "";
  const bOf = (id: string) => bud.find((o: any) => o.sponsor_campaign_id === id);

  // ---------- Supplied dataset: no invoices or payments ----------
  if (!h.has_payment_records) {
    const conf = await q(`select confirmed_value_inr v, first_confirmed_at::text c from v_opp_state($1,$2) where stage='partner_confirmed' and support_type='cash'`, [ws, d]);
    const terms = [0, 15, 30, 45, 60].map((t) => ({ t, v: conf.filter((x: any) => (Date.parse(day1) - Date.parse(x.c.slice(0, 10))) / 864e5 > t).reduce((s: number, x: any) => s + Number(x.v), 0) }));
    const end = ev.history_end > day1 ? ev.history_end : day1;
    return (<div>
      <PageHead title="Measure" right={<Chip>{h.target_version}</Chip>}>
        <b>{h.signed_partnerships} partnerships</b> signed for <b>{inr(h.signed_value)}</b>{h.days_to_event > 0 ? ` with ${h.days_to_event} days to go` : ""}. How much of it reached the bank before the event is <b className="text-risk">not recorded</b>: the dataset has no invoices or payments.
      </PageHead>
      <div className="grid grid-cols-2 xl:grid-cols-5 gap-4 mt-5">
        <Kpi label="Signed partnerships" value={num(h.signed_partnerships)} sub={`of ${h.signed_goal} goal · ${pct(h.signed_partnerships / h.signed_goal)}`} progress={h.signed_partnerships / h.signed_goal} />
        <Kpi label="Signed cash value" value={inr(h.signed_cash_value)} sub="reported amount, not money received" progress={null} />
        <Kpi label="Qualified brands" value={num(h.qualified_brands)} sub={`of ${h.qualified_goal} goal · ${pct(h.qualified_brands / h.qualified_goal)}`} progress={h.qualified_brands / h.qualified_goal} />
        <Kpi label="Open pipeline" value={inr(h.open_value)} sub={`${h.stale_open} of ${h.open_opps} deals stuck > 14 days`} progress={h.open_opps ? h.stale_open / h.open_opps : 0} tone="risk" />
        <Kpi label="Cash collected" value={<span className="text-mute">Not recorded</span>} sub="no payment records in the supplied data" progress={null} />
      </div>
      <div className="grid xl:grid-cols-[1.45fr_1fr] gap-4 mt-4">
        <Card title="Signed partnerships against the goal" sub="Cumulative standing partnerships. Steps in the goal line are target revisions.">
          <SeasonChart unit="count" start={ev.history_start} end={end} markers={[...markers, { day: day1, label: "Event" }]} series={[
            { key: "g", label: "Partnerships goal", color: "#6b6a75", step: true, points: ser.map((s: any) => ({ day: s.day, v: s.deals_goal })) },
            { key: "s", label: "Signed", color: "#4338ca", points: ser.map((s: any) => ({ day: s.day, v: s.signed_n })) },
          ]} />
        </Card>
        <Card title="Sponsor funnel" sub="Distinct brands, then opportunities. Black tick = goal.">
          <FunnelBars rows={[
            { label: "Prospects", value: fv("Prospects"), display: num(fv("Prospects")) },
            { label: "Contacted", sub: `${pct(fv("Contacted") / Math.max(1, fv("Prospects")))} of the stage above`, value: fv("Contacted"), display: num(fv("Contacted")) },
            { label: "Conversations", sub: `${pct(fv("Conversations") / Math.max(1, fv("Contacted")))} of the stage above`, value: fv("Conversations"), display: num(fv("Conversations")) },
            { label: "Proposals", sub: "opportunities", value: fv("Proposals"), display: num(fv("Proposals")) },
            { label: "Signed", sub: `${pct(fv("Signed") / Math.max(1, fv("Proposals")))} of proposals`, value: fv("Signed"), display: num(fv("Signed")), goal: h.signed_goal },
          ]} />
          <div className="border-t border-line mt-5 pt-4">
            <div className="text-[12.5px] font-semibold tracking-[.06em] text-mute">BELOW THE FUNNEL: MONEY</div>
            <p className="text-[15px] mt-1.5">Cash collected: <b>not recorded</b>. {inr(h.signed_cash_value)} cash and {inr(h.signed_inkind_value)} in-kind are reported values. The Mood Indigo season shows what this room looks like with invoices and payments.</p>
          </div>
        </Card>
      </div>
      <Section title="If sponsors had paid on normal terms" kicker="Scenario on the supplied records, not a measurement">
        <div className="card overflow-hidden"><table className="w-full"><thead><tr><Th>Sponsor pays … days after signing</Th><Th r>Cash before the event</Th><Th r>Share of signed cash</Th><Th></Th></tr></thead>
          <tbody>{terms.map((r) => (<tr key={r.t}><Td>{r.t === 0 ? "Same day" : `${r.t} days`}</Td><Td r mono>{inr(r.v)}</Td><Td r mono>{pct(r.v / Math.max(1, h.signed_cash_value))}</Td>
            <Td className="w-[30%]"><div className="h-2 rounded-full bg-line/70"><div className="h-full rounded-full bg-brand" style={{ width: `${(r.v / Math.max(1, h.signed_cash_value)) * 100}%` }} /></div></Td></tr>))}</tbody></table></div>
        <Note>Signing day = first partner_confirmed version of each standing cash deal. Typical corporate terms are 30–60 days, so most of this money would have arrived after the event.</Note>
      </Section>
      <Campaigns camps={camps} callFor={callFor} owner={owner} qs={qs} ws={ws} banked={null} bOf={bOf} />
    </div>);
  }

  // ---------- Simulated Mood Indigo season ----------
  const [proj, rec, banked, inv, slips] = await Promise.all([projection(ws, d), metrics.receivables(ws, d), bankedByCampaign(ws, d), metrics.inventory(ws, d),
    q(`select s.segment, f_seg_slip($1,$2,s.segment) learned, f_seg_default_slip(s.segment) dflt from (select distinct segment from src_brands where ws=$1 and segment is not null) s order by 1`, [ws, d])]);
  const last = proj[proj.length - 1];
  const goal = Number(f.cash_goal_inr);
  const fc = Number(f.forecast_by_day1);
  const invOwed = rec.filter((r: any) => r.kind === "invoice"), notInv = rec.filter((r: any) => r.kind !== "invoice");
  const sumk = (xs: any[], k: string) => xs.reduce((s, x) => s + Number(x[k] ?? 0), 0);
  const cashSlots = inv.filter((s: any) => !["Barter", "Barter top-up", "Self-serve pack"].includes(s.tier));
  const units = sumk(cashSlots, "units"), sold = sumk(cashSlots, "sold");
  const bigUnsold = cashSlots.filter((s: any) => s.sold === 0 && s.list_price_inr >= 3_000_000).map((s: any) => s.slot_name);
  const invoiced = Number(ser[ser.length - 1]?.invoiced ?? 0);
  const spent = bud.reduce((a: number, b: any) => a + Number(b.spent_inr ?? 0), 0), budget = bud.reduce((a: number, b: any) => a + Number(b.budget_inr ?? 0), 0);
  const gapTone = fc >= goal * 0.95 ? "cash" : fc >= goal * 0.85 ? "warn" : "risk";
  return (<div>
    <PageHead title="Measure" right={<Chip>{h.target_version}</Chip>}>
      <b>{inr(f.collected_inr)}</b> banked and <b>{inr(h.signed_cash_value)}</b> signed with {h.days_to_event} days to go. On today's invoices this lands at about <b>{inr(fc)} by Day 1</b>,{" "}
      {fc < goal ? <><b className="text-risk">{inr(goal - fc)} short</b> of the goal of {inr(goal)}.</> : <><b className="text-cash">{inr(fc - goal)} ahead</b> of the goal of {inr(goal)}.</>}
    </PageHead>
    <div className="grid grid-cols-2 xl:grid-cols-5 gap-4 mt-5">
      <Kpi label="Day-1 forecast" value={inr(fc)} sub={<>Range {inr(last?.low)}–{inr(last?.high)} · goal {inr(goal)}</>} progress={fc / goal} tone={gapTone} />
      <Kpi label="Banked" value={inr(f.collected_inr)} sub={`of ${inr(goal)} goal · ${pct(f.collected_inr / goal)}`} progress={f.collected_inr / goal} tone="cash" />
      <Kpi label="Owed to us" value={inr(f.outstanding_inr)} sub={<>{inr(f.expected_from_receivables)} likely by Day 1 · <span className="text-risk">{inr(f.at_risk_inr)} at risk</span></>} progress={f.expected_from_receivables / Math.max(1, f.outstanding_inr)} />
      <Kpi label="Signed cash" value={inr(h.signed_cash_value)} sub={`${h.signed_partnerships} deals of ${h.signed_goal} goal · in-kind ${inr(h.signed_inkind_value)} not counted`} progress={h.signed_partnerships / h.signed_goal} />
      <Kpi label="Spend" value={inr(spent)} sub={<>of {inr(budget)} budget · ₹{Math.round(Number(f.collected_inr) / Math.max(1, spent))} banked per ₹1 · {sold}/{units} core slots sold</>} progress={spent / Math.max(1, budget)} tone="ink" tag="A" />
    </div>
    <div className="grid xl:grid-cols-[1.45fr_1fr] gap-4 mt-4">
      <Card title="Cash against the goal" sub="Cumulative ₹, excluding GST. The dashed line is the expected cash path to Day 1 from today's invoices; the shaded band is an ~80% range.">
        <SeasonChart unit="inr" start={ev.history_start} end={f.cutoff} markers={[...markers, { day: f.cutoff, label: "Day 1" }]} band={proj.map((p: any) => ({ day: p.day, lo: Number(p.low), hi: Number(p.high) }))}
          series={[
            { key: "g", label: "Cash goal", color: "#6b6a75", step: true, points: ser.map((s: any) => ({ day: s.day, v: s.cash_goal === null ? null : Number(s.cash_goal) })) },
            { key: "s", label: "Signed cash", color: "#a9a5f0", points: ser.map((s: any) => ({ day: s.day, v: Number(s.signed_cash) })) },
            { key: "i", label: "Invoiced", color: "#4338ca", points: ser.map((s: any) => ({ day: s.day, v: Number(s.invoiced) })) },
            { key: "b", label: "Banked", color: "#0f8a6a", points: ser.map((s: any) => ({ day: s.day, v: Number(s.banked) })) },
            { key: "p", label: "Expected by Day 1", color: "#0f8a6a", dash: true, points: proj.map((p: any) => ({ day: p.day, v: Number(p.expected) })) },
          ]} />
      </Card>
      <Card title="Cash funnel" sub="Rupees at each stage, excluding GST. Black tick = the cash goal.">
        <FunnelBars rows={[
          { label: "Signed cash", value: h.signed_cash_value, display: inr(h.signed_cash_value) },
          { label: "Invoiced", sub: `${pct(invoiced / Math.max(1, h.signed_cash_value))} of signed`, value: invoiced, display: inr(invoiced) },
          { label: "Banked", sub: `${pct(f.collected_inr / Math.max(1, invoiced))} of invoiced`, value: f.collected_inr, display: inr(f.collected_inr), goal, tone: "#0f8a6a" },
          { label: "By Day 1, expected", sub: "banked + likely", value: fc, display: inr(fc), goal, tone: "#7fc8b2" },
        ]} />
        <div className="border-t border-line mt-5 pt-4">
          <div className="text-[12.5px] font-semibold tracking-[.06em] text-mute">ABOVE THE RUPEES: BRANDS AND DEALS, NOT MONEY</div>
          <div className="flex flex-wrap gap-x-6 gap-y-1 mt-2 text-[15px]">
            <span><b className="num">{num(fv("Prospects"))}</b> prospects</span><span><b className="num">{num(fv("Conversations"))}</b> conversations</span>
            <span><b className="num">{num(fv("Proposals"))}</b> proposals</span><span><b className="num">{num(fv("Signed"))}</b> signed deals</span></div>
          <p className="text-[13.5px] text-mute mt-2">Brands and deals are counted, never converted into rupees: a ₹75 L title and a ₹75k pack are both one deal.</p>
        </div>
      </Card>
    </div>

    <Section title="How the forecast is built" right="Uses only what was known on the selected day">
      <div className="card divide-y divide-line/70">
        {[
          ["Banked so far", "Payments received, excluding GST", inr(f.collected_inr), "From records"],
          ["Owed on issued invoices", `${invOwed.length} invoices; ${invOwed.filter((r: any) => r.status === "overdue").length} overdue`, inr(sumk(invOwed, "outstanding_inr")), "From records"],
          ["Signed, not yet invoiced", `${notInv.length} deals; assumed invoiced in 3 days`, inr(sumk(notInv, "outstanding_inr")), "From records"],
          ["Usual delay past the due date", slips.map((s: any) => `${s.segment} ${Math.round(Number(s.learned ?? s.dflt))}d${s.learned === null ? "*" : ""}`).join(" · "), "by segment", "Assumption"],
          ["Chance each amount lands by " + shortDay(f.cutoff), "Uniform within ± max(7, terms ÷ 2) days of the expected date", `${inr(f.expected_from_receivables)} of ${inr(f.outstanding_inr)}`, "Assumption"],
          ["Open deals", "Not in the forecast; shown as upside if signed now with a 50% advance", `+${inr(f.pipeline_upside_by_day1)} upside`, "Assumption"],
        ].map(([a, b, c, t]) => (<div key={a} className="grid md:grid-cols-[300px_1fr_200px_120px] gap-3 px-5 py-3.5 items-center">
          <div className="text-[15.5px] font-medium">{a}</div><div className="text-[14px] text-mute">{b}</div><div className="num text-[16px] font-semibold md:text-right">{c}</div><div className="md:text-right"><Tag t={t as any} /></div></div>))}
        <div className="grid md:grid-cols-[300px_1fr_200px_120px] gap-3 px-5 py-4 items-center bg-brandbg/50 rounded-b-[14px]">
          <div className="text-[16px] font-semibold">Day-1 forecast</div><div className="text-[14px] text-mute">Banked + Σ (owed × chance of landing by {shortDay(f.cutoff)})</div>
          <div className="num text-[18px] font-semibold md:text-right">{inr(fc)}</div><div /></div>
      </div>
      <Note>* default delay for the segment: no late-paid invoice from that segment yet this season. Delays are learned from this season's late payments as they arrive.</Note>
    </Section>
    <Campaigns camps={camps} callFor={callFor} owner={owner} qs={qs} ws={ws} banked={banked} bOf={bOf} />
  </div>);
}

function Campaigns({ camps, callFor, owner, qs, ws, banked, bOf }: { camps: any[]; callFor: (id: string) => any; owner: (id: string) => string; qs: string; ws: string; banked: any[] | null; bOf: (id: string) => any }) {
  const rows = [...camps].sort((a, b) => Number(b.signed_cash_value) - Number(a.signed_cash_value));
  const bk = (id: string) => Number(banked?.find((b: any) => b.sponsor_campaign_id === id)?.banked ?? 0);
  return (<Section title="Campaigns" right={<A href={`/w/${ws}/decide${qs}`}>See the reasoning in Decide →</A>}>
    <div className="card overflow-x-auto"><table className="w-full min-w-[1150px]"><thead><tr>
      <Th>Campaign</Th><Th>Call</Th><Th r>Attempts</Th><Th r>Brands</Th><Th r>Proposals</Th><Th r>Signed</Th><Th r>Win rate</Th><Th r>Signed cash</Th>{banked && <Th r>Banked</Th>}<Th r>Open value</Th><Th r>Days to sign</Th><Th r>Spend / budget</Th></tr></thead>
      <tbody>{rows.map((c) => { const call = callFor(c.sponsor_campaign_id); return (<tr key={c.sponsor_campaign_id} className="hover:bg-paper/60">
        <Td><div className="font-semibold">{c.campaign_name}</div><div className="text-[13px] text-mute">{owner(c.sponsor_campaign_id)} · {c.warm ? "warm" : "cold"}{c.status !== "active" ? ` · ${c.status}` : ""}</div></Td>
        <Td>{call ? <CallBadge call={call.call} /> : <span className="text-mute text-[13px]">—</span>}</Td>
        <Td r mono>{num(c.attempts)}</Td><Td r mono>{num(c.brands_touched)}</Td><Td r mono>{num(c.proposals)}</Td>
        <Td r mono className={Number(c.signed) === 0 ? "text-risk font-semibold" : ""}>{num(c.signed)}</Td>
        <Td r mono>{c.win_rate === null ? "—" : pct(c.win_rate)}</Td><Td r mono>{inr(c.signed_cash_value)}</Td>{banked && <Td r mono className="text-cash">{inr(bk(c.sponsor_campaign_id))}</Td>}
        <Td r mono>{inr(c.open_value)}</Td><Td r mono>{c.median_days_to_sign === null ? "—" : `${Math.round(Number(c.median_days_to_sign))}d`}</Td>
        <Td r mono className="text-[14px]">{bOf(c.sponsor_campaign_id)?.budget_inr == null ? <span className="text-mute">not recorded</span> : <>{inr(bOf(c.sponsor_campaign_id).spent_inr)}<span className="text-mute"> / {inr(bOf(c.sponsor_campaign_id).budget_inr)}</span></>}</Td></tr>); })}</tbody></table></div>
    <Note>Attribution = the campaign the deal originated from. Win rate = signed ÷ (signed + lost + withdrawn). Days to sign = median days from opportunity to signature. Spend and budgets are edited on Execute; simulated-season values are assumptions.</Note>
  </Section>);
}
