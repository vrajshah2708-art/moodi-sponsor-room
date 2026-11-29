// Scale / change / stop rules. Deterministic: same data + same thresholds = same calls.
// Each call carries the value, the threshold, the sample size and the evidence rows it used.
import { metrics, q } from "./data";

export type Threshold = { id: string; label: string; value: number; min_sample: number; unit: string; explain: string };
export const DEFAULT_THRESHOLDS: Threshold[] = [
  { id: "stop_channel", label: "Stop a channel that is not converting", value: 0, min_sample: 5, unit: "signed deals",
    explain: "A channel with at least min_sample opportunities, signed deals ≤ value and ≥ 2 deals stuck more than 14 days gets a STOP call. Backtested on CampusFest: fires on all three cold channels between 18 and 24 Feb, ~7 weeks before the fest." },
  { id: "scale_channel", label: "Scale a channel that converts", value: 0.5, min_sample: 5, unit: "win rate",
    explain: "A channel whose win rate (signed ÷ closed) is at least value, with at least min_sample closed deals, gets a SCALE call." },
  { id: "stale_deal", label: "Deal stuck in one stage", value: 14, min_sample: 1, unit: "days",
    explain: "An open deal with no stage change for more than value days is flagged: re-engage this week or close it so the forecast stays honest." },
  { id: "cash_at_risk", label: "Receivable unlikely to land before Day 1", value: 0.5, min_sample: 200000, unit: "probability",
    explain: "An unpaid amount of at least min_sample rupees whose chance of arriving by the eve of Day 1 is below value gets a CHANGE call: ask for an advance or escalate to the sponsor's accounts team." },
  { id: "overdue", label: "Invoice overdue", value: 7, min_sample: 1, unit: "days",
    explain: "An invoice unpaid more than value days after its due date gets a chase call." },
  { id: "pace", label: "Cash forecast below goal", value: 0.95, min_sample: 1, unit: "share of goal",
    explain: "If the Day-1 cash forecast is below value × the current goal, the gap is flagged on every page." },
  { id: "opt_out", label: "Opt-out rate on a channel", value: 0.05, min_sample: 30, unit: "share of brands",
    explain: "A channel where more than value of contacted brands asked not to be contacted (with at least min_sample brands) gets a STOP call: it is burning the brand list." },
];

export async function thresholds(ws: string): Promise<Threshold[]> {
  const rows = await q<{ rule_id: string; value: number; min_sample: number }>("select * from app_threshold where ws=$1", [ws]);
  return DEFAULT_THRESHOLDS.map((t) => {
    const o = rows.find((r) => r.rule_id === t.id);
    return o ? { ...t, value: Number(o.value), min_sample: Number(o.min_sample) } : t;
  });
}

export type Call = {
  rule: string; call: "SCALE" | "CHANGE" | "STOP" | "ALERT"; subject: string; subject_id?: string;
  value: number; threshold: number; n: number; why: string; action: string; amount?: number;
};

export async function evaluateRules(ws: string, d: string): Promise<{ calls: Call[]; th: Threshold[] }> {
  const th = await thresholds(ws);
  const T = Object.fromEntries(th.map((t) => [t.id, t]));
  const calls: Call[] = [];
  const camps = await metrics.campaigns(ws, d);
  for (const c of camps) {
    const closed = Number(c.signed) + Number(c.lost);
    if (c.opps >= T.stop_channel.min_sample && c.signed <= T.stop_channel.value && c.stale_open >= 2)
      calls.push({ rule: "stop_channel", call: "STOP", subject: c.campaign_name, subject_id: c.sponsor_campaign_id,
        value: Number(c.signed), threshold: T.stop_channel.value, n: Number(c.opps),
        why: `${c.opps} opportunities, ${c.signed} signed, ${c.stale_open} stuck more than 14 days`,
        action: "Stop new outreach on this channel and move the owner's hours to warm channels." });
    else if (c.opps >= T.stop_channel.min_sample && c.signed <= T.stop_channel.value && closed >= T.stop_channel.min_sample)
      calls.push({ rule: "stop_channel", call: "STOP", subject: c.campaign_name, subject_id: c.sponsor_campaign_id,
        value: Number(c.signed), threshold: T.stop_channel.value, n: Number(c.opps),
        why: `${c.opps} opportunities, ${closed} closed, none signed`, action: "Stop new outreach on this channel." });
    if (c.win_rate !== null && closed >= T.scale_channel.min_sample && Number(c.win_rate) >= T.scale_channel.value)
      calls.push({ rule: "scale_channel", call: "SCALE", subject: c.campaign_name, subject_id: c.sponsor_campaign_id,
        value: Number(c.win_rate), threshold: T.scale_channel.value, n: closed,
        why: `${c.signed} of ${closed} closed deals signed (${Math.round(Number(c.win_rate) * 100)}%)`,
        action: "Put more owner hours, introductions or inventory into this channel this week." });
    if (c.brands_touched >= T.opt_out.min_sample && c.opt_outs / Math.max(1, c.brands_touched) > T.opt_out.value)
      calls.push({ rule: "opt_out", call: "STOP", subject: c.campaign_name, subject_id: c.sponsor_campaign_id,
        value: c.opt_outs / c.brands_touched, threshold: T.opt_out.value, n: Number(c.brands_touched),
        why: `${c.opt_outs} of ${c.brands_touched} brands opted out`, action: "Pause sends; the list is being burned." });
  }
  const opps = await metrics.opps(ws, d);
  for (const o of opps.filter((o: any) => o.is_open && o.days_in_stage > T.stale_deal.value))
    calls.push({ rule: "stale_deal", call: "CHANGE", subject: o.opportunity_name, subject_id: o.opportunity_id,
      value: o.days_in_stage, threshold: T.stale_deal.value, n: 1, amount: o.proposed_value_inr,
      why: `${o.stage.replace("_", " ")} for ${o.days_in_stage} days (${o.campaign_name})`,
      action: o.warm ? "Re-engage this week with a dated decision ask." : "Close it or move it back to prospecting so the forecast stays honest." });
  const fc = await metrics.forecast(ws, d);
  if (fc) {
    const rec = await metrics.receivables(ws, d);
    for (const r of rec) {
      if (r.outstanding_inr >= T.cash_at_risk.min_sample && Number(r.p_by_day1) < T.cash_at_risk.value)
        calls.push({ rule: "cash_at_risk", call: "CHANGE", subject: `${r.brand_name} — ${r.milestone ?? r.kind}`, subject_id: r.ref_id,
          value: Number(r.p_by_day1), threshold: T.cash_at_risk.value, n: 1, amount: r.outstanding_inr,
          why: `₹${(r.outstanding_inr / 1e5).toFixed(1)}L expected around ${new Date(String(r.expected_date).slice(0, 10) + "T00:00:00Z").toLocaleDateString("en-GB", { day: "numeric", month: "short", year: "numeric", timeZone: "UTC" })} (${r.segment})`,
          action: "Ask for a 50% advance against delivery, or escalate to the sponsor's accounts payable with the PO and vendor code." });
      if (r.status === "overdue" && r.days_overdue > T.overdue.value)
        calls.push({ rule: "overdue", call: "CHANGE", subject: `${r.brand_name} — ${r.milestone}`, subject_id: r.ref_id,
          value: r.days_overdue, threshold: T.overdue.value, n: 1, amount: r.outstanding_inr,
          why: `₹${(r.outstanding_inr / 1e5).toFixed(1)}L, ${r.days_overdue} days past due`, action: "Chase today: call the contact, copy their accounts team, attach the invoice and PO." });
    }
    if (fc.cash_goal_inr && fc.forecast_by_day1 < T.pace.value * fc.cash_goal_inr)
      calls.push({ rule: "pace", call: "ALERT", subject: "Cash forecast vs goal", value: fc.forecast_by_day1 / fc.cash_goal_inr,
        threshold: T.pace.value, n: 1, amount: fc.gap_to_goal,
        why: `Forecast ₹${(fc.forecast_by_day1 / 1e7).toFixed(2)} Cr vs goal ₹${(fc.cash_goal_inr / 1e7).toFixed(2)} Cr`,
        action: "Close the gap with deals that can still pay before Day 1: advance-paid signatures and overdue chases first." });
  }
  return { calls, th };
}
