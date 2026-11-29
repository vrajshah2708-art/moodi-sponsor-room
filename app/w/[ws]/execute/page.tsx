import { q, tasks, resolveDay, metrics } from "@/lib/data";
import { day, inr } from "@/lib/fmt";
import { Section, Note, Th, Td } from "@/components/ui";
import { TaskBoard, NewTask, CampaignStatus } from "@/components/Forms";

export default async function Execute({ params, searchParams }: { params: Promise<{ ws: string }>; searchParams: Promise<{ d?: string }> }) {
  const { ws } = await params; const d = await resolveDay(ws, (await searchParams).d);
  const [t, camps] = await Promise.all([tasks(ws), metrics.campaigns(ws, d)]);
  const owners = (await q("select distinct owner_name from src_campaigns where ws=$1 and owner_name is not null union select distinct owner_name from src_opp_history where ws=$1 and owner_name is not null order by 1", [ws])).map((r: any) => r.owner_name);
  const raw = await q("select * from src_campaigns where ws=$1 and not is_copy order by sponsor_campaign_id", [ws]);
  const open = t.filter((x: any) => x.status !== "done");
  const today = new Date().toISOString().slice(0, 10);
  return (
    <div>
      <h1 className="text-[24px] font-semibold mt-6">{open.length} open tasks · {open.filter((x: any) => x.priority === "P0").length} P0 · {open.filter((x: any) => x.due_date && x.due_date.slice(0, 10) < today).length} overdue.</h1>
      <Note>Tasks are shared across viewers. Tasks created by a rule or confirmed from the analyst carry their evidence.</Note>
      <Section title="New task"><NewTask ws={ws} owners={owners} campaigns={raw.map((c: any) => ({ id: c.sponsor_campaign_id, name: c.campaign_name }))} /></Section>
      <Section title="Board"><TaskBoard ws={ws} tasks={t} owners={owners} /></Section>
      <Section title="Campaigns" kicker="Status, owner, window and results">
        <div className="card overflow-x-auto"><table className="w-full min-w-[900px]"><thead><tr><Th>Campaign</Th><Th>Owner</Th><Th>Window</Th><Th>Objective</Th><Th r>Signed</Th><Th r>Signed cash</Th><Th>Status</Th></tr></thead><tbody>
          {raw.map((c: any) => { const m = camps.find((x: any) => x.sponsor_campaign_id === c.sponsor_campaign_id); return (<tr key={c.sponsor_campaign_id}>
            <Td><div className="font-medium">{c.campaign_name}</div><div className="text-[12px] text-mute">{c.channel} · {c.audience}</div></Td><Td>{c.owner_name}</Td>
            <Td className="text-[13px]">{day(c.planned_start_at)} → {day(c.planned_end_at)}</Td><Td className="text-[13px]">{c.objective}</Td>
            <Td r mono>{m?.signed ?? 0}</Td><Td r mono>{inr(m?.signed_cash_value ?? 0)}</Td><Td><CampaignStatus ws={ws} id={c.sponsor_campaign_id} status={m?.status ?? "active"} /></Td></tr>); })}
        </tbody></table></div>
      </Section>
    </div>
  );
}
