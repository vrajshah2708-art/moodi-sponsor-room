// Server-side data access. Every page and the analyst go through these helpers, which only
// call the SQL metric layer (db/metrics.sql). No page computes a business number on its own.
import fs from "node:fs";
import path from "node:path";
import { db, migrate, type DB } from "./db";
import { readWorkbook, loadWorkspace } from "./load";

export const WORKSPACES = [
  { ws: "moodi-2026", label: "Mood Indigo 2026", kind: "simulated",
    description: "Simulated sponsorship season for Mood Indigo 2026 (21–24 Dec), as of 29 Nov 2026. Brands, people and deals are fictional; the structure and assumptions are explained on the Data page.",
    file: "data/moodi_2026_sponsor_sim.xlsx" },
  { ws: "campusfest-2025", label: "CampusFest 2025 (supplied data)", kind: "original",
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
      for (const w of WORKSPACES) if (!have.find((h) => h.ws === w.ws)) await seedWorkspace(d, w.ws);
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

export async function tasks(ws: string) {
  return q(`select t.*, c.campaign_name from app_task t left join src_campaigns c on c.ws=t.ws and c.sponsor_campaign_id=t.sponsor_campaign_id and not c.is_copy
            where t.ws=$1 order by case status when 'doing' then 0 when 'todo' then 1 when 'blocked' then 2 else 3 end, priority, due_date nulls last, id`, [ws]);
}

export async function logChange(ws: string, actor: string, action: string, detail: unknown) {
  await q(`insert into app_change_log (ws, actor, action, detail) values ($1,$2,$3,$4)`, [ws, actor, action, typeof detail === "string" ? detail : JSON.stringify(detail)]);
}
