// Server-side data access. Every page and the analyst go through these helpers, which only
// call the SQL metric layer (db/metrics.sql). No page computes a business number on its own.
import fs from "node:fs";
import path from "node:path";
import { db, migrate, type DB } from "./db";
import { readWorkbook, loadWorkspace } from "./load";

export const WORKSPACES = [
  { ws: "moodi-2026", label: "Mood Indigo 2026", short: "Mood Indigo 2026", sub: "Live plan, simulated", kind: "simulated",
    description: "Simulated sponsorship season for Mood Indigo 2026 (21–24 Dec), as of 29 Nov 2026. Brands, people and deals are fictional; the structure and assumptions are explained on the Data page.",
    file: "data/moodi_2026_sponsor_sim.xlsx" },
  { ws: "campusfest-2025", label: "CampusFest 2025 (supplied data)", short: "CampusFest 2025", sub: "Original dataset", kind: "original",
    description: "The sponsor dataset supplied with the assignment, loaded unchanged and cleaned by its own rules. It has no invoice or payment records, so cash collected is unknown here.",
    file: "data/campusfest_2025_sponsor.xlsx" },
] as const;
export type WS = (typeof WORKSPACES)[number]["ws"];

let ready: Promise<DB> | null = null;
export function getDb(): Promise<DB> {
  if (!ready) {
    ready = (async () => {
      const d = await db();
      await migrate(d);   // idempotent: create-if-not-exists + create-or-replace functions
      const have = await d.query<{ ws: string }>("select ws from workspace");
      for (const w of WORKSPACES) if (!have.find((h) => h.ws === w.ws)) { await seedWorkspace(d, w.ws); await seedTasks(d, w.ws); await seedBudgets(d, w.ws); }
      return d;
    })().catch((e) => { ready = null; throw e; });
  }
  return ready;
}

export async function seedWorkspace(d: DB, ws: string, buf?: Buffer, sourceName?: string) {
  const w = WORKSPACES.find((x) => x.ws === ws);
  if (!w) throw new Error(`Unknown workspace ${ws}`);
  const file = buf ?? fs.readFileSync(path.join(process.cwd(), w.file));
  const sheets = await readWorkbook(file);
  const rep = await loadWorkspace(d, ws, sheets);
  await d.query(`insert into workspace (ws,label,kind,description,source_file) values ($1,$2,$3,$4,$5)
    on conflict (ws) do update set label=excluded.label, kind=excluded.kind, description=excluded.description,
    source_file=excluded.source_file, loaded_at=now()`, [ws, w.label, w.kind, w.description, sourceName ?? w.file]);
  await d.query(`insert into app_change_log (ws, actor, action, detail) values ($1,'system',$2,$3)`,
    [ws, buf ? "upload" : "load", JSON.stringify(rep)]);
  return rep;
}

/** Starter board for the simulated season: the plan's work as it stood on 29 Nov (tasks a team would really have open). */
const STARTER_TASKS: Record<string, [string, string, string, string, string, string, string | null, string][]> = {
  "moodi-2026": [
    // title, detail, status, priority, owner, due, campaign, evidence
    ["Stop Cold Brand Email sends", "Opt-outs crossed 5%; move the hours to the alumni desk.", "done", "P1", "Tanvi Shah", "2026-10-10", "SC05", "Opt-out rule fired on 9 Oct: 6 of 72 brands opted out (threshold 5%, n ≥ 30)."],
    ["Add the 50% advance clause to every new contract", "Pay-by-date bonus: two extra stage mentions from unsold digital inventory.", "done", "P1", "Aanya Mehta", "2026-10-01", null, "Plan bet 3; D2C and fintech accept it most."],
    ["Launch self-serve packs page", "40 packs at ₹75k, paid by link at checkout.", "done", "P1", "Tanvi Shah", "2026-11-01", "SC07", "Plan bet 4, capped test."],
    ["Send vendor packs to every open PSU proposal", "PAN, GST certificate, cancelled cheque, bank letter with the proposal, so vendor codes are ready at signature.", "doing", "P1", "Rohan Iyer", "2026-12-02", null, "PSU invoices are the slowest: 60 days + delay."],
    ["Weekly AP call list for invoices due before 20 Dec", "Call each sponsor's accounts team; confirm PO and payment run date.", "doing", "P1", "Ira Banerjee", "2026-12-01", null, "Plan bet 2: collections desk."],
    ["Get the Associate title back in play", "No bidder since mid-Nov; offer it to the two runner-up title bidders with a 50% advance.", "todo", "P1", "Aanya Mehta", "2026-12-04", "SC02", "Associate title (₹35 L list) unsold."],
    ["Confirm GST treatment with IITB accounts", "Forward charge as a body corporate; check invoices show GST separately.", "blocked", "P2", "Dev Malhotra", "2026-12-05", null, "CBIC Notif. 07/2025-CT(R)."],
  ],
};
/** Simulated season budgets and spend to 29 Nov (assumptions; see README §4). */
const STARTER_BUDGETS: Record<string, [string, number, number][]> = {
  "moodi-2026": [
    ["SC01", 60_000, 42_000],   // renewal decks, partner hospitality
    ["SC02", 150_000, 118_000], // alumni meet-ups in Mumbai and Bengaluru
    ["SC03", 300_000, 264_000], // 10% referral fee on agency-sourced cash collected
    ["SC04", 20_000, 12_000],   // partner form, landing page
    ["SC05", 40_000, 28_000],   // email tool and brand lists (stopped 9 Oct)
    ["SC06", 60_000, 45_000],   // LinkedIn Sales Navigator seats
    ["SC07", 86_000, 52_000],   // 2% gateway fee + ₹50k promotion
    ["SC08", 15_000, 8_000],    // barter partner hospitality
  ],
};
export async function seedBudgets(d: DB, ws: string) {
  for (const [id, budget, spent] of STARTER_BUDGETS[ws] ?? [])
    await d.query(`insert into app_campaign_meta (ws, sponsor_campaign_id, budget_inr, spent_inr) values ($1,$2,$3,$4)
      on conflict (ws, sponsor_campaign_id) do update set budget_inr=coalesce(app_campaign_meta.budget_inr, excluded.budget_inr), spent_inr=coalesce(app_campaign_meta.spent_inr, excluded.spent_inr)`, [ws, id, budget, spent]);
}
export const budgets = (ws: string) => q("select * from m_campaign_budget($1)", [ws]);

export async function seedTasks(d: DB, ws: string) {
  const rows = STARTER_TASKS[ws]; if (!rows) return;
  const [{ n }] = await d.query<{ n: number }>("select count(*)::int n from app_task where ws=$1", [ws]);
  if (n > 0) return;
  for (const [title, detail, status, priority, owner, due, camp, evidence] of rows)
    await d.query(`insert into app_task (ws,title,detail,status,priority,owner_name,due_date,sponsor_campaign_id,source,evidence) values ($1,$2,$3,$4,$5,$6,$7,$8,'manual',$9)`,
      [ws, title, detail, status, priority, owner, due, camp, evidence]);
}

export function wsInfo(ws: string) {
  const w = WORKSPACES.find((x) => x.ws === ws);
  if (!w) throw new Error(`Unknown workspace ${ws}`);
  return w;
}

export async function q<T = any>(sql: string, params: unknown[] = []): Promise<T[]> {
  const d = await getDb();
  return d.query<any>(sql, params) as Promise<T[]>;
}

export async function eventInfo(ws: string) {
  const [e] = await q(`select event_name, event_starts_at, event_ends_at, history_start::text history_start,
    history_end::text history_end from v_event($1)`, [ws]);
  return e as { event_name: string; event_starts_at: string; event_ends_at: string; history_start: string; history_end: string };
}

/** Selected day: ?d=YYYY-MM-DD, clamped to the workspace's history window. Default = last day of history. */
export async function resolveDay(ws: string, d?: string | null) {
  const e = await eventInfo(ws);
  if (!d || !/^\d{4}-\d{2}-\d{2}$/.test(d)) return e.history_end;
  if (d < e.history_start) return e.history_start;
  if (d > e.history_end) return e.history_end;
  return d;
}

export const metrics = {
  headline: (ws: string, d: string) => q("select * from m_headline($1,$2)", [ws, d]).then((r) => r[0]),
  funnel: (ws: string, d: string) => q("select * from m_funnel($1,$2) order by ord", [ws, d]),
  campaigns: (ws: string, d: string) => q("select * from m_campaigns($1,$2)", [ws, d]),
  forecast: (ws: string, d: string) => q("select * from m_cash_forecast($1,$2)", [ws, d]).then((r) => r[0] ?? null),
  receivables: (ws: string, d: string) => q("select * from m_receivables($1,$2) order by p_by_day1, outstanding_inr desc", [ws, d]),
  inventory: (ws: string, d: string) => q("select * from m_inventory($1,$2)", [ws, d]),
  opps: (ws: string, d: string) => q("select o.*, b.segment from v_opp_state($1,$2) o left join src_brands b on b.ws=$1 and b.brand_id=o.brand_id and not b.is_copy order by o.created_at", [ws, d]),
  target: (ws: string, d: string) => q("select * from v_target($1,$2)", [ws, d]).then((r) => r[0] ?? null),
  /** Cumulative cash received by day, for the cash path chart. */
  cashPath: (ws: string, d: string) => q(`select gs::date::text as day,
      (select coalesce(sum(amount_inr),0) from src_payments p where p.ws=$1 and not p.is_copy and p.received_at <= f_cut(gs::date))::bigint as collected,
      (select coalesce(sum(confirmed_value_inr),0) from v_opp_state($1, gs::date) o where o.stage='partner_confirmed' and o.support_type<>'in_kind')::bigint as signed_cash
    from generate_series((select history_start from v_event($1)), $2::date, interval '1 day') gs`, [ws, d]),
  signedPath: (ws: string, d: string) => q(`select gs::date::text as day,
      (select count(*) from v_opp_state($1, gs::date) o where o.stage='partner_confirmed')::int as signed,
      (select coalesce(sum(confirmed_value_inr),0) from v_opp_state($1, gs::date) o where o.stage='partner_confirmed')::bigint as signed_value
    from generate_series((select history_start from v_event($1)), $2::date, interval '1 day') gs`, [ws, d]),
};

/** Daily season series up to d: signed (count, all value, cash value), invoiced, banked and the goal in force. */
export const season = (ws: string, d: string) => q(`select gs::date::text as day, o.n::int as signed_n, o.v::bigint as signed_value, o.vc::bigint as signed_cash,
    (select coalesce(sum(amount_inr),0) from src_invoices i where i.ws=$1 and not i.is_copy and i.issued_at <= f_cut(gs::date))::bigint as invoiced,
    (select coalesce(sum(amount_inr),0) from src_payments p where p.ws=$1 and not p.is_copy and p.received_at <= f_cut(gs::date))::bigint as banked,
    t.cash_goal_inr::bigint as cash_goal, t.confirmed_partnerships_goal::int as deals_goal
  from generate_series((select history_start from v_event($1)), $2::date, interval '1 day') gs
  cross join lateral (select count(*) n, coalesce(sum(confirmed_value_inr),0) v, coalesce(sum(confirmed_value_inr) filter (where support_type<>'in_kind'),0) vc
                      from v_opp_state($1, gs::date) where stage='partner_confirmed') o
  left join lateral (select * from v_target($1, gs::date)) t on true order by gs`, [ws, d]);

export const projection = (ws: string, d: string) => q("select day::text, expected, low, high from m_cash_projection($1,$2)", [ws, d]);

/** Cash banked per originating campaign. */
export const bankedByCampaign = (ws: string, d: string) => q(`select o.sponsor_campaign_id, coalesce(sum(p.amount_inr),0)::bigint banked
  from src_payments p join src_invoices i on i.ws=p.ws and i.invoice_id=p.invoice_id and not i.is_copy
  join v_opp_state($1,$2) o on o.opportunity_id=i.opportunity_id
  where p.ws=$1 and not p.is_copy and p.received_at <= f_cut($2) group by 1`, [ws, d]);

/** Where every prospect brand ended up on day d (mutually exclusive, first match wins). */
export const brandOutcomes = (ws: string, d: string) => q(`with b as (select brand_id from v_brands($1,$2)),
  o as (select brand_id, bool_or(stage='partner_confirmed') s, bool_or(is_open) op from v_opp_state($1,$2) group by 1),
  i as (select brand_id, bool_or(event_type in ('replied','meeting_booked','meeting_held','introduction_received','web_inbound') and coalesce(outcome,'') not in ('not_interested','wrong_contact')) conv,
               bool_or(event_type='opt_out') opt from v_interactions($1,$2) group by 1)
  select case when o.s then 'Signed' when o.op then 'Deal open' when o.brand_id is not null then 'Deal lost or withdrawn'
              when i.conv then 'Talked, no deal' when i.opt then 'Opted out' when i.brand_id is not null then 'Contacted, no reply' else 'Not contacted yet' end as state,
         count(*)::int n
  from b left join o using (brand_id) left join i using (brand_id) group by 1`, [ws, d]);

export async function tasks(ws: string) {
  return q(`select t.*, c.campaign_name from app_task t left join src_campaigns c on c.ws=t.ws and c.sponsor_campaign_id=t.sponsor_campaign_id and not c.is_copy
            where t.ws=$1 order by case status when 'doing' then 0 when 'todo' then 1 when 'blocked' then 2 else 3 end, priority, due_date nulls last, id`, [ws]);
}

export async function logChange(ws: string, actor: string, action: string, detail: unknown) {
  await q(`insert into app_change_log (ws, actor, action, detail) values ($1,$2,$3,$4)`, [ws, actor, action, typeof detail === "string" ? detail : JSON.stringify(detail)]);
}
