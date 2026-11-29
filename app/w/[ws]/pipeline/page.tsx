import { metrics, resolveDay } from "@/lib/data";
import { inr, pct, num, day, stage } from "@/lib/fmt";
import { Section, Th, Td, Note, Tag } from "@/components/ui";
import { Bar } from "@/components/charts";

export default async function Pipeline({ params, searchParams }: { params: Promise<{ ws: string }>; searchParams: Promise<{ d?: string }> }) {
  const { ws } = await params; const d = await resolveDay(ws, (await searchParams).d);
  const [camps, opps] = await Promise.all([metrics.campaigns(ws, d), metrics.opps(ws, d)]);
  const open = opps.filter((o: any) => o.is_open).sort((a: any, b: any) => b.days_in_stage - a.days_in_stage);
  const maxAtt = Math.max(...camps.map((c: any) => c.attempts));
  const warmSigned = camps.filter((c: any) => c.warm).reduce((s: number, c: any) => s + c.signed, 0);
  const allSigned = camps.reduce((s: number, c: any) => s + c.signed, 0);
  return (
    <div>
      <h1 className="text-[24px] font-semibold mt-6">{warmSigned} of {allSigned} signed deals came from warm channels; {open.filter((o: any) => o.days_in_stage > 14).length} open deals have not moved in two weeks.</h1>
      <Note>Data as of {day(d)}. Effort = outreach attempts; outcomes = deals. Counts are different populations: attempts, brands, opportunities.</Note>
      <Section title="Channels: effort vs outcome" kicker="Per sponsor campaign">
        <div className="card overflow-x-auto">
          <table className="w-full min-w-[980px]"><thead><tr>
            <Th>Campaign</Th><Th>Type</Th><Th r>Attempts</Th><Th>Effort</Th><Th r>Brands</Th><Th r>Conversations</Th><Th r>Qualified</Th><Th r>Deals</Th><Th r>Signed</Th><Th r>Lost</Th><Th r>Win rate</Th><Th r>Signed cash</Th><Th r>Open value</Th><Th r>Stale</Th>
          </tr></thead><tbody>
            {camps.map((c: any) => (<tr key={c.sponsor_campaign_id}>
              <Td><div className="font-medium">{c.campaign_name}</div><div className="text-[12px] text-mute">{c.channel}{c.status !== "active" ? ` · ${c.status}` : ""}</div></Td>
              <Td><span className={`text-[12px] px-1.5 rounded ${c.warm ? "bg-cashbg text-cash" : "bg-riskbg text-risk"}`}>{c.warm ? "warm" : "cold"}</span></Td>
              <Td r mono>{num(c.attempts)}</Td><Td><div className="w-24"><Bar value={c.attempts} max={maxAtt} tone={c.warm ? "ink" : "risk"} /></div></Td>
              <Td r mono>{c.brands_touched}</Td><Td r mono>{c.conversations}</Td><Td r mono>{c.qualified}</Td><Td r mono>{c.opps}</Td>
              <Td r mono className={c.signed ? "text-cash" : "text-risk"}>{c.signed}</Td><Td r mono>{c.lost}</Td><Td r mono>{c.win_rate == null ? "—" : pct(c.win_rate)}</Td>
              <Td r mono>{inr(c.signed_cash_value)}</Td><Td r mono>{inr(c.open_value)}</Td><Td r mono className={c.stale_open ? "text-risk" : ""}>{c.stale_open}</Td>
            </tr>))}
          </tbody></table>
        </div>
        <Note>Win rate = signed ÷ (signed + lost + withdrawn). Stale = open deals with no stage change for more than 14 days. Conversations exclude not-interested replies.</Note>
      </Section>
      <Section title={`Open deals (${open.length})`} kicker="Oldest first">
        <div className="card overflow-x-auto">
          <table className="w-full min-w-[820px]"><thead><tr><Th>Deal</Th><Th>Stage</Th><Th r>Days in stage</Th><Th r>Proposed</Th><Th>Campaign</Th><Th>Owner</Th><Th>Segment</Th></tr></thead><tbody>
            {open.map((o: any) => (<tr key={o.opportunity_id}>
              <Td><div>{o.opportunity_name}</div><div className="text-[12px] text-mute num">{o.opportunity_id}</div></Td><Td>{stage(o.stage)}</Td>
              <Td r mono className={o.days_in_stage > 14 ? "text-risk" : ""}>{o.days_in_stage}</Td><Td r mono>{inr(o.proposed_value_inr)}</Td>
              <Td>{o.campaign_name} <span className="text-[12px] text-mute">({o.warm ? "warm" : "cold"})</span></Td><Td>{o.owner_name}</Td><Td>{o.segment ?? "—"}</Td>
            </tr>))}
          </tbody></table>
        </div>
      </Section>
    </div>
  );
}
