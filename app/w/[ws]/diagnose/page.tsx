import { metrics, resolveDay, q, bankedByCampaign, brandOutcomes } from "@/lib/data";
import { inr, pct, num, day, stage } from "@/lib/fmt";
import { PageHead, Card, Section, Th, Td, Heat, StackBar, Note, Bar } from "@/components/ui";

const OUT_ORDER: [string, string][] = [["Signed", "#4338ca"], ["Deal open", "#8b85e8"], ["Deal lost or withdrawn", "#d94848"], ["Talked, no deal", "#c98a06"], ["Opted out", "#f0a3a3"], ["Contacted, no reply", "#c9c7d1"], ["Not contacted yet", "#e5e3dc"]];

export default async function Diagnose({ params, searchParams }: { params: Promise<{ ws: string }>; searchParams: Promise<{ d?: string }> }) {
  const { ws } = await params; const d = await resolveDay(ws, (await searchParams).d);
  const [h, f, camps, outcomes, opps, banked] = await Promise.all([metrics.headline(ws, d), metrics.forecast(ws, d), metrics.campaigns(ws, d), brandOutcomes(ws, d), metrics.opps(ws, d), bankedByCampaign(ws, d)]);
  const money = !!f;
  const totBrands = outcomes.reduce((s: number, o: any) => s + o.n, 0);
  const cold = camps.filter((c: any) => !c.warm), all = camps;
  const S = (xs: any[], k: string) => xs.reduce((s, x) => s + Number(x[k] ?? 0), 0);
  const coldShare = S(cold, "attempts") / Math.max(1, S(all, "attempts"));
  const bk = (id: string) => Number(banked.find((b: any) => b.sponsor_campaign_id === id)?.banked ?? 0);
  const base = {
    reply: S(all, "conversations") / Math.max(1, S(all, "brands_touched")), prop: S(all, "proposals") / Math.max(1, S(all, "conversations")),
    win: S(all, "signed") / Math.max(1, S(all, "signed") + S(all, "lost")), opt: S(all, "opt_outs") / Math.max(1, S(all, "brands_touched")),
    apd: S(all, "attempts") / Math.max(1, S(all, "signed")), bank: money ? S(banked, "banked") / Math.max(1, S(all, "signed_cash_value")) : null,
    days: (() => { const v = all.map((c: any) => c.median_days_to_sign).filter((x: any) => x !== null).map(Number).sort((a: number, b: number) => a - b); return v.length ? v[Math.floor(v.length / 2)] : null; })(),
  };
  const stuck = opps.filter((o: any) => o.is_open && o.days_in_stage > 14).sort((a: any, b: any) => Number(b.proposed_value_inr) - Number(a.proposed_value_inr));
  const rec = money ? await metrics.receivables(ws, d) : [];
  const segs = Object.values(rec.reduce((m: any, r: any) => { const k = r.segment ?? "—"; m[k] ??= { seg: k, out: 0, exp: 0, n: 0 }; m[k].out += Number(r.outstanding_inr); m[k].exp += Number(r.expected_by_day1); m[k].n++; return m; }, {})).sort((a: any, b: any) => b.out - a.out) as any[];
  const slips = money ? await q(`select s.segment, coalesce(f_seg_slip($1,$2,s.segment), f_seg_default_slip(s.segment)) slip, max(b.pay_terms_days) terms from (select distinct segment from src_brands where ws=$1) s join src_brands b on b.ws=$1 and b.segment=s.segment group by 1`, [ws, d]) : [];
  const inv = money ? await metrics.inventory(ws, d) : [];
  const tiers = Object.values(inv.reduce((m: any, s: any) => { m[s.tier] ??= { tier: s.tier, units: 0, sold: 0, bids: 0, sv: 0, lv: 0 }; const t = m[s.tier]; t.units += s.units; t.sold += s.sold; t.bids += s.open_bids; t.sv += Number(s.sold_value); t.lv += Number(s.list_value); return m; }, {})) as any[];
  const leak = money ? Number(f.at_risk_inr) : Number(h.stale_open_value);

  return (<div>
    <PageHead title="Diagnose">
      {money ? <>The biggest leak is <b className="text-risk">{inr(leak)}</b> of signed cash that is unlikely to reach the bank by Day 1. </> :
        <>The biggest leak is <b className="text-risk">{inr(leak)}</b> of open pipeline that has not moved in two weeks. </>}
      Cold channels took <b>{pct(coldShare)}</b> of outreach attempts and returned <b>{S(cold, "signed")}</b> signed deals.
    </PageHead>

    {money && (<Card className="mt-5" title={`Where ${inr(Number(f.collected_inr) + Number(f.outstanding_inr) + Number(h.signed_inkind_value))} of signed value sits`} sub="Signed deals by what has happened to their money, as of the selected day.">
      <StackBar parts={[
        { label: "Banked", value: Number(f.collected_inr), display: inr(f.collected_inr), color: "#0f8a6a" },
        { label: "Owed, likely by Day 1", value: Number(f.expected_from_receivables), display: inr(f.expected_from_receivables), color: "#7fc8b2" },
        { label: "Owed, unlikely by Day 1", value: Number(f.at_risk_inr), display: inr(f.at_risk_inr), color: "#d94848" },
        { label: "In-kind (never cash)", value: Number(h.signed_inkind_value), display: inr(h.signed_inkind_value), color: "#c9c7d1" },
      ]} />
    </Card>)}

    <Card className="mt-4" title={`Where ${num(totBrands)} prospect brands ended up`} sub="Each brand counted once, by its furthest state on the selected day.">
      <StackBar parts={OUT_ORDER.map(([k, c]) => { const n = outcomes.find((o: any) => o.state === k)?.n ?? 0; return { label: k, value: n, display: num(n), color: c }; })} />
    </Card>

    <Section title="Stage by stage, per campaign" right="Blue is better than the all-campaign figure, red is worse.">
      <div className="card overflow-x-auto"><table className="w-full min-w-[1050px]"><thead><tr>
        <Th>Campaign</Th><Th r>Reply rate</Th><Th r>Reply → proposal</Th><Th r>Win rate</Th><Th r>Days to sign</Th><Th r>Opted out</Th><Th r>Attempts per deal</Th>{money && <Th r>Signed cash banked</Th>}<Th r>Signed cash</Th></tr></thead>
        <tbody>
          {camps.map((c: any) => { const reply = c.conversations / Math.max(1, c.brands_touched), prop = c.conversations ? Math.min(1, c.proposals / c.conversations) : null, win = c.signed + c.lost ? c.signed / (c.signed + c.lost) : null;
            return (<tr key={c.sponsor_campaign_id}>
              <Td><span className="font-semibold">{c.campaign_name}</span> <span className="text-[13px] text-mute">· {c.warm ? "warm" : "cold"}</span></Td>
              <Heat v={reply} base={base.reply} fmt={(x) => pct(x)} /><Heat v={prop} base={base.prop} fmt={(x) => pct(x)} /><Heat v={win} base={base.win} fmt={(x) => pct(x)} />
              <Heat v={c.median_days_to_sign === null ? null : Number(c.median_days_to_sign)} base={base.days} better={false} fmt={(x) => `${Math.round(x)}d`} />
              <Heat v={c.opt_outs / Math.max(1, c.brands_touched)} base={base.opt} better={false} fmt={(x) => pct(x, 1)} />
              <Heat v={c.signed ? c.attempts / c.signed : null} base={base.apd} better={false} fmt={(x) => x.toFixed(1)}>{c.signed ? undefined : <span className="text-risk font-semibold">{num(c.attempts)}, none</span>}</Heat>
              {money && <Heat v={Number(c.signed_cash_value) ? bk(c.sponsor_campaign_id) / Number(c.signed_cash_value) : null} base={base.bank} fmt={(x) => pct(x)} />}
              <Td r mono>{inr(c.signed_cash_value)}</Td></tr>); })}
          <tr className="bg-paper/70 font-semibold"><Td>All campaigns</Td><Td r mono>{pct(base.reply)}</Td><Td r mono>{pct(base.prop)}</Td><Td r mono>{pct(base.win)}</Td><Td r mono>{base.days === null ? "—" : `${Math.round(base.days)}d`}</Td>
            <Td r mono>{pct(base.opt, 1)}</Td><Td r mono>{base.apd.toFixed(1)}</Td>{money && <Td r mono>{pct(base.bank)}</Td>}<Td r mono>{inr(S(all, "signed_cash_value"))}</Td></tr>
        </tbody></table></div>
      <Note>Reply rate = brands with a two-way signal ÷ brands touched. Reply → proposal = proposals ÷ replying brands, capped at 100% (barter partners often get several proposals). Win rate = signed ÷ (signed + lost). Attempts per deal = outreach attempts ÷ signed deals. Days to sign = median, opportunity to signature.</Note>
    </Section>

    {money && (<div className="grid xl:grid-cols-[1fr_1.35fr] gap-4 mt-9">
      <Card title="Who pays late" sub="Money owed by sponsor segment, and how much of it is likely before Day 1.">
        <table className="w-full"><thead><tr><Th>Segment</Th><Th r>Terms + delay</Th><Th r>Owed</Th><Th>Likely by Day 1</Th></tr></thead><tbody>
          {segs.map((s) => { const sl = slips.find((x: any) => x.segment === s.seg); return (<tr key={s.seg}><Td>{s.seg}</Td>
            <Td r mono className="text-[14px]">{sl ? `${sl.terms}+${Math.round(Number(sl.slip))}d` : "—"}</Td><Td r mono>{inr(s.out)}</Td>
            <Td><div className="flex items-center gap-3"><div className="w-28"><Bar value={s.exp} max={s.out} tone={s.exp / s.out < 0.5 ? "risk" : "cash"} /></div><span className="num text-[14px]">{pct(s.exp / Math.max(1, s.out))}</span></div></Td></tr>); })}
        </tbody></table>
      </Card>
      <Card title="Least likely to land before Day 1" sub="Invoices and signed-not-invoiced deals, biggest risk first.">
        <table className="w-full"><thead><tr><Th>Sponsor</Th><Th>Status</Th><Th r>Owed</Th><Th>Chance by Day 1</Th></tr></thead><tbody>
          {[...rec].sort((a: any, b: any) => (Number(b.outstanding_inr) - Number(b.expected_by_day1)) - (Number(a.outstanding_inr) - Number(a.expected_by_day1))).slice(0, 8).map((r: any) => (<tr key={r.kind + r.ref_id}>
            <Td><div className="font-medium">{r.brand_name}</div><div className="text-[13px] text-mute">{r.segment} · {r.kind === "invoice" ? r.milestone : "not invoiced"}</div></Td>
            <Td className={`text-[14px] ${r.status === "overdue" ? "text-risk font-medium" : ""}`}>{r.status}{r.days_overdue ? ` ${r.days_overdue}d` : ""}{r.kind === "invoice" ? <div className="text-[12.5px] text-mute">due {day(r.due_at)}</div> : null}</Td>
            <Td r mono>{inr(r.outstanding_inr)}</Td>
            <Td><div className="flex items-center gap-3"><div className="w-24"><Bar value={Number(r.p_by_day1)} max={1} tone={Number(r.p_by_day1) < 0.5 ? "risk" : "cash"} /></div><span className="num text-[14px]">{pct(r.p_by_day1)}</span></div></Td></tr>))}
        </tbody></table>
      </Card>
    </div>)}

    <div className={`grid ${money ? "xl:grid-cols-[1.35fr_1fr]" : ""} gap-4 mt-4`}>
      <Card title={`Stuck deals (${stuck.length})`} sub="Open deals with no stage change for more than 14 days, biggest first.">
        {stuck.length === 0 ? <p className="text-[15px] text-mute">None.</p> :
          <table className="w-full"><thead><tr><Th>Deal</Th><Th>Stage</Th><Th r>Days</Th><Th r>Proposed</Th><Th>Channel</Th></tr></thead><tbody>
            {stuck.slice(0, 10).map((o: any) => (<tr key={o.opportunity_id}><Td><div className="font-medium">{o.opportunity_name}</div><div className="text-[13px] text-mute">{o.owner_name}</div></Td>
              <Td className="text-[14px]">{stage(o.stage)}</Td><Td r mono className="text-risk">{o.days_in_stage}</Td><Td r mono>{inr(o.proposed_value_inr)}</Td>
              <Td className="text-[14px]">{o.campaign_name}<span className="text-mute"> · {o.warm ? "warm" : "cold"}</span></Td></tr>))}
          </tbody></table>}
      </Card>
      {money && (<Card title="What is left to sell" sub="Sponsorship slots by tier. List prices are assumptions.">
        <table className="w-full"><thead><tr><Th>Tier</Th><Th r>Sold</Th><Th>Sell-through</Th><Th r>Open bids</Th></tr></thead><tbody>
          {tiers.map((t) => (<tr key={t.tier}><Td>{t.tier}<div className="text-[13px] text-mute num">{inr(t.sv)}{t.tier !== "Barter" ? ` of ${inr(t.lv)}` : " in-kind"}</div></Td><Td r mono>{t.sold}/{t.units}</Td>
            <Td><div className="w-28"><Bar value={t.sold} max={t.units} tone={t.sold / t.units < 0.5 ? "warn" : "brand"} /></div></Td><Td r mono>{t.bids}</Td></tr>))}
        </tbody></table>
      </Card>)}
    </div>
  </div>);
}
