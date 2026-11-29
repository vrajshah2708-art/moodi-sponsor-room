import { q, tasks, resolveDay, metrics } from "@/lib/data";
import { day, inr, num } from "@/lib/fmt";
import { PageHead, Section, Th, Td, Kpi } from "@/components/ui";
import { TaskBoard, NewTask, CampaignStatus } from "@/components/Forms";

export default async function Execute({ params, searchParams }: { params: Promise<{ ws: string }>; searchParams: Promise<{ d?: string }> }) {
  const { ws } = await params; const d = await resolveDay(ws, (await searchParams).d);
  const [t, camps] = await Promise.all([tasks(ws), metrics.campaigns(ws, d)]);
  const owners = (await q("select distinct owner_name from src_campaigns where ws=$1 and owner_name is not null union select distinct owner_name from src_opp_history where ws=$1 and owner_name is not null order by 1", [ws])).map((r: any) => r.owner_name);
  const raw = await q("select * from src_campaigns where ws=$1 and not is_copy order by sponsor_campaign_id", [ws]);
  const open = t.filter((x: any) => x.status !== "done");
  const today = new Date().toISOString().slice(0, 10);
  const overdue = open.filter((x: any) => x.due_date && x.due_date.slice(0, 10) < today).length;
  const fromAI = t.filter((x: any) => x.source !== "manual").length;
  return (<div>
    <PageHead title="Execute">
      <b>{open.length} open tasks</b>, {open.filter((x: any) => x.priority === "P0").length} of them P0{overdue ? <>, <b className="text-risk">{overdue} overdue</b></> : ""}. Tasks made from a rule or confirmed from the analyst carry their evidence. Everyone with the link sees the same board.
    </PageHead>
    <div className="grid grid-cols-2 xl:grid-cols-4 gap-4 mt-5">
      <Kpi label="Open tasks" value={num(open.length)} sub={`${t.length - open.length} done`} progress={t.length ? (t.length - open.length) / t.length : 0} />
      <Kpi label="P0 open" value={num(open.filter((x: any) => x.priority === "P0").length)} sub="cash at stake this week" />
      <Kpi label="Overdue" value={num(overdue)} sub="past their due date" tone="risk" />
      <Kpi label="From rules or analyst" value={num(fromAI)} sub="each needed a person to confirm" />
    </div>
    <Section title="New task"><NewTask ws={ws} owners={owners} campaigns={raw.map((c: any) => ({ id: c.sponsor_campaign_id, name: c.campaign_name }))} /></Section>
    <Section title="Board"><TaskBoard ws={ws} tasks={t} owners={owners} /></Section>
    <Section title="Campaigns" kicker="Pause or stop a channel here; Measure and Decide pick it up at once">
      <div className="card overflow-x-auto"><table className="w-full min-w-[900px]"><thead><tr><Th>Campaign</Th><Th>Owner</Th><Th>Window</Th><Th>Objective</Th><Th r>Signed</Th><Th r>Signed cash</Th><Th>Status</Th></tr></thead><tbody>
        {raw.map((c: any) => { const m = camps.find((x: any) => x.sponsor_campaign_id === c.sponsor_campaign_id); return (<tr key={c.sponsor_campaign_id}>
          <Td><div className="font-semibold">{c.campaign_name}</div><div className="text-[13px] text-mute">{c.channel} · {c.audience}</div></Td><Td>{c.owner_name}</Td>
          <Td className="text-[14px] whitespace-nowrap">{day(c.planned_start_at)} → {day(c.planned_end_at)}</Td><Td className="text-[14px]">{c.objective}</Td>
          <Td r mono>{m?.signed ?? 0}</Td><Td r mono>{inr(m?.signed_cash_value ?? 0)}</Td><Td><CampaignStatus ws={ws} id={c.sponsor_campaign_id} status={m?.status ?? "active"} /></Td></tr>); })}
      </tbody></table></div>
    </Section>
  </div>);
}
