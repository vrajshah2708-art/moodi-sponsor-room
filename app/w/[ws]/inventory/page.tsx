import { metrics, resolveDay } from "@/lib/data";
import { inr, pct, day } from "@/lib/fmt";
import { Section, Th, Td, Note } from "@/components/ui";
import { Bar } from "@/components/charts";

export default async function Inventory({ params, searchParams }: { params: Promise<{ ws: string }>; searchParams: Promise<{ d?: string }> }) {
  const { ws } = await params; const d = await resolveDay(ws, (await searchParams).d);
  const inv = await metrics.inventory(ws, d);
  if (!inv.length) return (<div className="mt-8 card p-6 max-w-[760px]"><h1 className="text-[22px] font-semibold">No inventory records in this dataset.</h1>
    <p className="mt-3 text-[15px]">The supplied workbook lists opportunities but not the sponsorship slots they buy, so sell-through cannot be measured here.</p></div>);
  const tiers = Object.values(inv.reduce((m: any, s: any) => { m[s.tier] ??= { tier: s.tier, units: 0, sold: 0, bids: 0, sold_value: 0, list: 0 }; const t = m[s.tier];
    t.units += s.units; t.sold += s.sold; t.bids += s.open_bids; t.sold_value += Number(s.sold_value); t.list += Number(s.list_value); return m; }, {})) as any[];
  const cashTiers = tiers.filter((t) => t.tier !== "Barter");
  const list = cashTiers.reduce((s, t) => s + t.list, 0), sold = cashTiers.reduce((s, t) => s + t.sold_value, 0);
  const unsoldBig = inv.filter((s: any) => s.unsold_units > 0 && s.list_price_inr >= 1_000_000);
  return (
    <div>
      <h1 className="text-[24px] font-semibold mt-6">{inr(sold)} of {inr(list)} cash inventory sold; {unsoldBig.map((s: any) => s.slot_name).join(", ") || "no big slot"} still unsold.</h1>
      <Note>Data as of {day(d)}. List prices are assumptions (see Data page); sold value is the confirmed amount.</Note>
      <Section title="By tier" kicker="Sell-through">
        <div className="card overflow-x-auto"><table className="w-full min-w-[760px]"><thead><tr><Th>Tier</Th><Th r>Units</Th><Th r>Sold</Th><Th r>Open bids</Th><Th>Sell-through</Th><Th r>Sold value</Th><Th r>List value</Th></tr></thead><tbody>
          {tiers.map((t) => (<tr key={t.tier}><Td>{t.tier}</Td><Td r mono>{t.units}</Td><Td r mono>{t.sold}</Td><Td r mono>{t.bids}</Td>
            <Td><div className="flex items-center gap-2"><div className="w-28"><Bar value={t.sold} max={t.units} tone="cash" /></div><span className="num text-[12px]">{pct(t.sold / t.units)}</span></div></Td>
            <Td r mono>{inr(t.sold_value)}</Td><Td r mono>{t.tier === "Barter" ? "in-kind" : inr(t.list)}</Td></tr>))}
        </tbody></table></div>
      </Section>
      <Section title="Every slot" kicker="Detail">
        <div className="card overflow-x-auto"><table className="w-full min-w-[760px]"><thead><tr><Th>Slot</Th><Th>Tier</Th><Th r>List price</Th><Th r>Units</Th><Th r>Sold</Th><Th r>Open bids</Th><Th r>Sold value</Th></tr></thead><tbody>
          {inv.map((s: any) => (<tr key={s.slot_id}><Td>{s.slot_name}</Td><Td>{s.tier}</Td><Td r mono>{inr(s.list_price_inr)}</Td><Td r mono>{s.units}</Td>
            <Td r mono className={s.sold === 0 && s.list_price_inr >= 1e6 ? "text-risk" : ""}>{s.sold}</Td><Td r mono>{s.open_bids}</Td><Td r mono>{inr(s.sold_value)}</Td></tr>))}
        </tbody></table></div>
      </Section>
    </div>
  );
}
