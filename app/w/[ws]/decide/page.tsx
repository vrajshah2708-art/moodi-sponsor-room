import { resolveDay, q } from "@/lib/data";
import { evaluateRules } from "@/lib/rules";
import { inr, day } from "@/lib/fmt";
import { Section, Note, CallBadge, Th, Td } from "@/components/ui";
import { ThresholdRow, ResetThresholds, CallToTask } from "@/components/Forms";

export default async function Decide({ params, searchParams }: { params: Promise<{ ws: string }>; searchParams: Promise<{ d?: string }> }) {
  const { ws } = await params; const d = await resolveDay(ws, (await searchParams).d);
  const { calls, th } = await evaluateRules(ws, d);
  const order = { ALERT: 0, STOP: 1, CHANGE: 2, SCALE: 3 } as Record<string, number>;
  calls.sort((a, b) => order[a.call] - order[b.call] || (b.amount ?? 0) - (a.amount ?? 0));
  const decisions = await q("select * from app_decision where ws=$1 order by created_at desc limit 20", [ws]);
  const counts = calls.reduce((m: any, c) => { m[c.call] = (m[c.call] ?? 0) + 1; return m; }, {});
  return (
    <div>
      <h1 className="text-[24px] font-semibold mt-6">{Object.entries(counts).map(([k, v]) => `${v} ${k.toLowerCase()}`).join(" · ") || "No calls"} on {day(d)}.</h1>
      <Note>Rules are deterministic: the same records and thresholds always give the same calls. Move the date to replay what the rules would have said on any day. Edit a threshold and every page recomputes.</Note>
      <Section title="Calls" kicker="Scale · change · stop">
        <div className="card overflow-x-auto"><table className="w-full min-w-[860px]"><thead><tr><Th>Call</Th><Th>Subject</Th><Th>Why (value vs threshold, n)</Th><Th>Action</Th><Th r>Amount</Th><Th></Th></tr></thead><tbody>
          {calls.map((c, i) => (<tr key={i}><Td><CallBadge call={c.call} /></Td><Td>{c.subject}</Td>
            <Td className="text-[13px]">{c.why}<div className="text-[11px] text-mute num">{c.rule}: {typeof c.value === "number" && c.value < 1 && c.value > 0 ? c.value.toFixed(2) : c.value} vs {c.threshold} · n={c.n}</div></Td>
            <Td className="text-[13px]">{c.action}</Td><Td r mono>{c.amount ? inr(c.amount) : ""}</Td><Td><CallToTask ws={ws} call={c} /></Td></tr>))}
        </tbody></table></div>
      </Section>
      <Section title="Thresholds" kicker="Editable" right={<ResetThresholds ws={ws} />}>
        <div className="card divide-y divide-line">{th.map((t) => (<div key={t.id} className="p-3">
          <div className="flex flex-wrap justify-between gap-3"><div><div className="font-medium text-[14px]">{t.label}</div><div className="text-[12px] text-mute max-w-[640px]">{t.explain}</div></div>
            <ThresholdRow ws={ws} t={t} /></div></div>))}</div>
      </Section>
      {decisions.length > 0 && (<Section title="Decision log" kicker="Recorded">
        <div className="card divide-y divide-line">{decisions.map((x: any) => (<div key={x.id} className="p-3 text-[13px]"><CallBadge call={x.call} /> {x.subject} — {x.reasoning}</div>))}</div>
      </Section>)}
    </div>
  );
}
