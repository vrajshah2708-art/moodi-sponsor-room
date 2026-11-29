// The analyst: an LLM that may only answer from tool results. Reads go through the same metric
// layer as the pages; arithmetic goes through the calculator; writes are only ever PROPOSED and
// saved after the person clicks Confirm. Every answer returns its evidence trail.
import { generateText, tool, isStepCount, type ModelMessage } from "ai";
import { z } from "zod";
import { getDb, metrics, q, eventInfo, wsInfo, tasks } from "./data";
import { evaluateRules } from "./rules";
import { calculate } from "./calc";
import { DEFINITIONS, CANNOT_ANSWER } from "./definitions";

export type Evidence = { tool: string; input: unknown; summary: string; sql?: string; rows?: number; as_of?: string };
export type Proposal =
  | { kind: "task"; id: string; title: string; detail?: string; owner_name?: string; due_date?: string; priority: "P0" | "P1" | "P2";
      opportunity_id?: string; brand_id?: string; sponsor_campaign_id?: string; evidence: string }
  | { kind: "payment"; id: string; invoice_id: string; amount_inr: number; received_on: string; method: string; evidence: string }
  | { kind: "stage"; id: string; opportunity_id: string; stage: string; confirmed_value_inr?: number; on: string; evidence: string }
  | { kind: "campaign_status"; id: string; sponsor_campaign_id: string; status: "active" | "paused" | "stopped"; reason: string; evidence: string };

const VIEWS: Record<string, { sql: string; describe: string }> = {
  headline: { sql: "select * from m_headline(:ws, :d)", describe: "One row: signed partnerships, signed cash/in-kind value, goals, open and stale pipeline, invoiced/collected/overdue (null when the dataset has no payment records), days to event." },
  cash_forecast: { sql: "select * from m_cash_forecast(:ws, :d)", describe: "One row (only when payment records exist): collected, outstanding, forecast by the eve of Day 1, at-risk amount, open pipeline and its upside, gap to the cash goal." },
  funnel: { sql: "select * from m_funnel(:ws, :d) order by ord", describe: "Prospects → contacted → conversations → proposals → signed → cash collected, with definitions." },
  campaigns: { sql: "select * from m_campaigns(:ws, :d)", describe: "Per sponsor campaign/channel: attempts, brands touched, conversations, positive replies, meetings, opt-outs, qualified, opportunities, proposals, signed, lost, open, stale, signed value, signed cash, open value, win rate, median days to sign." },
  opportunities: { sql: "select o.*, b.segment, b.industry from v_opp_state(:ws, :d) o left join src_brands b on b.ws=:ws and b.brand_id=o.brand_id and not b.is_copy", describe: "Every deal with its latest stage on the day, values, owner, days in stage, warm/cold, segment, inventory slot." },
  receivables: { sql: "select * from m_receivables(:ws, :d)", describe: "Every unpaid invoice (and signed-not-invoiced amount) with due date, status, days overdue, expected payment date, probability of landing by the eve of Day 1." },
  invoices: { sql: "select * from v_invoices(:ws, :d)", describe: "All invoices issued by the day with paid and outstanding amounts and status." },
  inventory: { sql: "select * from m_inventory(:ws, :d)", describe: "Sponsorship inventory: units, list price, sold, open bids, sold value, unsold units." },
  brands: { sql: "select * from v_brands(:ws, :d)", describe: "Brands with industry, owner, segment, payment terms, returning flag." },
  qualification: { sql: "select * from v_brand_qual(:ws, :d)", describe: "Latest qualification status per brand with reason and source campaign." },
  interactions: { sql: "select * from v_interactions(:ws, :d)", describe: "Outreach events (deduplicated), one row per event; is_root marks the start of an attempt." },
  targets: { sql: "select * from src_targets where ws=:ws and effective_at <= f_cut(:d) order by effective_at", describe: "Target versions effective by the day." },
  budgets: { sql: "select * from m_campaign_budget(:ws)", describe: "Per campaign: current owner, budget, spend to date, share of budget used (null = not recorded; simulated season values are assumptions). Current, not time-travelled." },
  tasks: { sql: "select id,title,status,priority,owner_name,due_date::text,sponsor_campaign_id,brand_id,opportunity_id,source,created_at::text from app_task where ws=:ws order by id", describe: "Tasks on the Execute board (current, not time-travelled)." },
};

const SQL_DENY = /\b(insert|update|delete|drop|alter|create|grant|revoke|truncate|copy|call|do|set|reset|vacuum|lock|listen|notify|prepare|execute|commit|rollback|begin|pg_sleep|dblink|pg_read|lo_import|lo_export|current_setting|set_config)\b/i;

export function guardSql(sql: string) {
  const s = sql.replace(/--[^\n]*/g, " ").replace(/\/\*[\s\S]*?\*\//g, " ").trim().replace(/;\s*$/, "");
  if (!/^(select|with)\b/i.test(s)) throw new Error("Only a single SELECT (or WITH … SELECT) is allowed.");
  if (s.includes(";")) throw new Error("Only one statement is allowed.");
  if (SQL_DENY.test(s)) throw new Error("That statement uses a keyword that is not allowed in read-only analysis.");
  if (/\b(pg_catalog|information_schema|pg_[a-z_]+)\b/i.test(s)) throw new Error("System catalogs are not available; use describe_data instead.");
  if (/\bworkspace\b|\bapp_change_log\b/i.test(s)) throw new Error("Use the provided views.");
  return s;
}

function bind(sql: string, ws: string, d: string) {
  return sql.replaceAll(":ws", "$1").replaceAll(":d", "$2::date");
}

export async function readSql(sql: string, ws: string, d: string, limit = 200) {
  const s = guardSql(sql);
  const dbh = await getDb();
  const text = `select * from (${bind(s, ws, d)}) _q limit ${limit + 1}`;
  const rows = await dbh.tx((c) => c.query(text, [ws, d]), { readOnly: true });
  return { rows: rows.slice(0, limit), truncated: rows.length > limit };
}

// Same probability rule as f_p_by in db/metrics.sql.
const pBy = (cutoff: string, expected: string, w: number) =>
  Math.min(1, Math.max(0, ((Date.parse(cutoff) - Date.parse(expected)) / 864e5 + w) / (2 * w)));
const SLIP: Record<string, number> = { "PSU & banks": 15, "FMCG & beverage": 10, "Fintech & consumer internet": 5, "D2C & apparel": 3, "Education & careers": 5 };
const TERMS: Record<string, number> = { "PSU & banks": 60, "FMCG & beverage": 45, "Fintech & consumer internet": 30, "D2C & apparel": 21, "Education & careers": 30 };
const addDays = (s: string, n: number) => { const t = new Date(s.slice(0, 10) + "T00:00:00Z"); t.setUTCDate(t.getUTCDate() + n); return t.toISOString().slice(0, 10); };

export async function whatIfCash(ws: string, d: string, input: {
  receivable_changes?: { ref_id: string; pays_on?: string; never_pays?: boolean }[];
  new_deals?: { value_inr: number; sign_on: string; segment: string; advance_share?: number }[];
}) {
  const fc = await metrics.forecast(ws, d);
  if (!fc) return { error: "This workspace has no invoice or payment records, so a cash forecast cannot be computed. Signed value is a reported amount, not cash received." };
  const rec = await metrics.receivables(ws, d);
  const cutoff = fc.cutoff;
  let delta = 0; const lines: string[] = [];
  for (const ch of input.receivable_changes ?? []) {
    const r = rec.find((x: any) => x.ref_id === ch.ref_id);
    if (!r) { lines.push(`${ch.ref_id}: not an open receivable on ${d}`); continue; }
    const before = Number(r.expected_by_day1);
    const after = ch.never_pays ? 0 : ch.pays_on ? (ch.pays_on <= cutoff ? Number(r.outstanding_inr) : 0) : before;
    delta += after - before;
    lines.push(`${r.brand_name} ${r.milestone ?? ""}: expected by Day 1 ${before} → ${after}`);
  }
  for (const nd of input.new_deals ?? []) {
    const seg = nd.segment in TERMS ? nd.segment : "Fintech & consumer internet";
    const adv = Math.min(1, Math.max(0, nd.advance_share ?? 0));
    const lag = 2;   // collections desk: invoice within 2 days
    const advDue = addDays(nd.sign_on, lag + 7 + Math.round(SLIP[seg] * 0.2));
    const balDue = addDays(nd.sign_on, lag + TERMS[seg] + SLIP[seg]);
    const w = Math.max(7, TERMS[seg] / 2);
    const exp = nd.value_inr * adv * pBy(cutoff, advDue, 7) + nd.value_inr * (1 - adv) * pBy(cutoff, balDue, w);
    delta += exp;
    lines.push(`New ${seg} deal ₹${nd.value_inr} signed ${nd.sign_on}, ${Math.round(adv * 100)}% advance: expected by Day 1 ₹${Math.round(exp)} (advance due ~${advDue}, balance due ~${balDue})`);
  }
  return { as_of: d, cutoff, forecast_before: fc.forecast_by_day1, forecast_after: Math.round(fc.forecast_by_day1 + delta), change: Math.round(delta), goal: fc.cash_goal_inr, lines,
    method: "Same rule as the dashboard: payment lands uniformly within ± max(7, terms/2) days of the expected date; segment terms and delays are assumptions listed on the Data page." };
}

export function systemPrompt(ws: string, d: string, ev: any, kind: string) {
  return `You are the sponsorship analyst inside "Sponsor Cash Room", a tool for a college-fest sponsorship team.
Workspace: ${ws} (${kind === "simulated" ? "SIMULATED season with fictional brands" : "the SUPPLIED dataset, unchanged"}). Event: ${ev.event_name}, starts ${ev.event_starts_at}. Records run ${ev.history_start} to ${ev.history_end}.
The person is looking at data as of ${d} (end of day, India time). Use that date unless they ask for another day inside the record window.

Rules you must follow:
1. Every number you state must come from a tool result in this conversation, or from the calculate tool applied to such numbers. Never estimate, never use outside knowledge for figures. If you combine numbers, call calculate.
2. Before answering any question about amounts, counts, rates, deals, brands or channels, call a tool. Start with get_snapshot when unsure.
3. Signed value is not cash. "Cash collected" means payments received. Confirmed/partner value in the supplied dataset is a reported amount, not bank receipt. In-kind is not cash. GST is not festival cash.
4. If the records cannot answer the question (see describe_data → cannot_answer), say so plainly in the first sentence, explain what is missing, and offer the closest question the data CAN answer, with that answer if cheap.
5. Distinguish what the records show from interpretation. Correlation is not causation: an attendee activation link or a channel's win rate does not prove impact.
6. You cannot change data yourself. To create a task, record a payment, change a deal stage or pause a campaign, call the matching propose_* tool. The person must press Confirm. Say "I've proposed …" — never claim it is done.
7. Be brief: lead with the answer in one or two sentences, then up to 5 bullets of supporting numbers. Use ₹ with lakh/crore. Mention the as-of date when it matters.
8. Answer in the language the person uses (English or Hinglish).`;
}

export async function runAnalyst(ws: string, d: string, messages: ModelMessage[], modelOverride?: any) {
  await getDb();
  const ev = await eventInfo(ws);
  const info = wsInfo(ws);
  const evidence: Evidence[] = [];
  const proposals: Proposal[] = [];
  const pid = () => Math.random().toString(36).slice(2, 10);
  const day = z.string().regex(/^\d{4}-\d{2}-\d{2}$/).optional().describe("YYYY-MM-DD inside the record window; default = the page's date");
  const clampDay = (x?: string) => (!x ? d : x < ev.history_start ? ev.history_start : x > ev.history_end ? ev.history_end : x);

  const tools = {
    get_snapshot: tool({
      description: "Headline numbers for the day: signed deals and value, goals, pipeline, cash collected/forecast (if payment records exist), rule calls needing attention.",
      inputSchema: z.object({ as_of: day }),
      execute: async ({ as_of }) => {
        const dd = clampDay(as_of);
        const [h, f, r] = await Promise.all([metrics.headline(ws, dd), metrics.forecast(ws, dd), evaluateRules(ws, dd)]);
        evidence.push({ tool: "get_snapshot", input: { as_of: dd }, summary: "m_headline + m_cash_forecast + rules", as_of: dd });
        return { as_of: dd, headline: h, cash_forecast: f ?? "no payment records in this dataset", rule_calls: r.calls.slice(0, 15) };
      },
    }),
    query_view: tool({
      description: "Read rows from a named view of the cleaned records. Views: " + Object.entries(VIEWS).map(([k, v]) => `${k}: ${v.describe}`).join(" | "),
      inputSchema: z.object({
        view: z.enum(Object.keys(VIEWS) as [string, ...string[]]),
        as_of: day,
        where: z.string().optional().describe("Optional SQL boolean filter on the view's columns, e.g. \"stage = 'negotiating' and warm\""),
        order_by: z.string().optional().describe("Optional ORDER BY expression, e.g. 'outstanding_inr desc'"),
        limit: z.number().int().min(1).max(200).optional(),
      }),
      execute: async ({ view, as_of, where, order_by, limit }) => {
        const dd = clampDay(as_of);
        let sql = `select * from (${VIEWS[view].sql}) v`;
        if (where) sql += ` where ${where}`;
        if (order_by) sql += ` order by ${order_by}`;
        const r = await readSql(sql, ws, dd, limit ?? 100);
        evidence.push({ tool: "query_view", input: { view, where, order_by }, sql, rows: r.rows.length, summary: `${r.rows.length} rows from ${view}`, as_of: dd });
        return { as_of: dd, rows: r.rows, truncated: r.truncated };
      },
    }),
    run_sql: tool({
      description: "Run ONE read-only SELECT for questions the views don't cover. Use :ws and :d placeholders. Available functions: m_headline, m_cash_forecast, m_funnel, m_campaigns, m_receivables, m_inventory, v_opp_state, v_invoices, v_brands, v_brand_qual, v_interactions, v_campaigns, v_target, v_event (all take (:ws, :d) except v_campaigns(:ws) and v_event(:ws)); tables src_* (filter ws = :ws and not is_copy) and app_task. Results limited to 200 rows.",
      inputSchema: z.object({ sql: z.string(), as_of: day, purpose: z.string().describe("One line: what this query answers") }),
      execute: async ({ sql, as_of, purpose }) => {
        const dd = clampDay(as_of);
        try {
          const r = await readSql(sql, ws, dd);
          evidence.push({ tool: "run_sql", input: { purpose }, sql, rows: r.rows.length, summary: purpose, as_of: dd });
          return { as_of: dd, rows: r.rows, truncated: r.truncated };
        } catch (e: any) {
          evidence.push({ tool: "run_sql", input: { purpose }, sql, rows: 0, summary: `rejected or failed: ${e.message}` });
          return { error: e.message };
        }
      },
    }),
    calculate: tool({
      description: "Exact arithmetic. Use plain numbers (no thousands separators), + - * / % ^ ( ), and min/max/round/abs/sum/avg with arguments separated by ', '. Suffixes L/lakh/cr/crore allowed.",
      inputSchema: z.object({ expression: z.string(), label: z.string().describe("What the result means") }),
      execute: async ({ expression, label }) => {
        try { const v = calculate(expression); evidence.push({ tool: "calculate", input: { expression }, summary: `${label} = ${v}` }); return { result: v, label }; }
        catch (e: any) { return { error: e.message }; }
      },
    }),
    what_if_cash: tool({
      description: "Recompute the Day-1 cash forecast under changes: a receivable paying on a given date or never, and/or new deals signed on a date with an advance share. Uses the dashboard's own rule.",
      inputSchema: z.object({
        receivable_changes: z.array(z.object({ ref_id: z.string().describe("invoice_id or opportunity_id from receivables"), pays_on: z.string().optional(), never_pays: z.boolean().optional() })).optional(),
        new_deals: z.array(z.object({ value_inr: z.number(), sign_on: z.string(), segment: z.string(), advance_share: z.number().min(0).max(1).optional() })).optional(),
      }),
      execute: async (input) => { const r = await whatIfCash(ws, d, input); evidence.push({ tool: "what_if_cash", input, summary: "error" in r ? r.error! : `forecast ${r.forecast_before} → ${r.forecast_after}`, as_of: d }); return r; },
    }),
    describe_data: tool({
      description: "Definitions of every metric, the assumptions behind the forecast, cleaning rules, and the list of questions this data cannot answer.",
      inputSchema: z.object({}),
      execute: async () => { evidence.push({ tool: "describe_data", input: {}, summary: "definitions, assumptions, limits" }); return { definitions: DEFINITIONS, cannot_answer: CANNOT_ANSWER[info.kind] }; },
    }),
    propose_task: tool({
      description: "Propose a task for the Execute board. Nothing is saved until the person confirms.",
      inputSchema: z.object({
        title: z.string().max(140), detail: z.string().max(600).optional(), owner_name: z.string().optional(),
        due_date: z.string().regex(/^\d{4}-\d{2}-\d{2}$/).optional(), priority: z.enum(["P0", "P1", "P2"]),
        opportunity_id: z.string().optional(), brand_id: z.string().optional(), sponsor_campaign_id: z.string().optional(),
        evidence: z.string().describe("The numbers that justify the task"),
      }),
      execute: async (t) => {
        const problems: string[] = [];
        if (t.opportunity_id && !(await q("select 1 from src_opportunities where ws=$1 and opportunity_id=$2", [ws, t.opportunity_id])).length) problems.push(`unknown opportunity ${t.opportunity_id}`);
        if (t.brand_id && !(await q("select 1 from src_brands where ws=$1 and brand_id=$2", [ws, t.brand_id])).length) problems.push(`unknown brand ${t.brand_id}`);
        if (t.sponsor_campaign_id && !(await q("select 1 from src_campaigns where ws=$1 and sponsor_campaign_id=$2", [ws, t.sponsor_campaign_id])).length) problems.push(`unknown campaign ${t.sponsor_campaign_id}`);
        if (problems.length) return { error: problems.join("; ") };
        const p: Proposal = { kind: "task", id: pid(), ...t };
        proposals.push(p); evidence.push({ tool: "propose_task", input: t, summary: "proposal waiting for confirmation" });
        return { status: "proposed — waiting for the person to confirm", proposal_id: p.id };
      },
    }),
    propose_payment: tool({
      description: "Propose recording a payment received against an invoice. Nothing is saved until the person confirms.",
      inputSchema: z.object({ invoice_id: z.string(), amount_inr: z.number().positive(), received_on: z.string().regex(/^\d{4}-\d{2}-\d{2}$/), method: z.string().default("bank_transfer"), evidence: z.string() }),
      execute: async (p) => {
        const inv = await q("select * from v_invoices($1,$2) where invoice_id=$3", [ws, ev.history_end, p.invoice_id]);
        if (!inv.length) return { error: `No invoice ${p.invoice_id} in this workspace` };
        if (p.amount_inr > inv[0].outstanding_inr) return { error: `Amount exceeds the ₹${inv[0].outstanding_inr} outstanding` };
        const pr: Proposal = { kind: "payment", id: pid(), ...p }; proposals.push(pr);
        evidence.push({ tool: "propose_payment", input: p, summary: "proposal waiting for confirmation" });
        return { status: "proposed — waiting for confirmation", proposal_id: pr.id };
      },
    }),
    propose_stage_change: tool({
      description: "Propose moving a deal to a new stage (e.g. lost, negotiating, partner_confirmed). Nothing is saved until the person confirms.",
      inputSchema: z.object({ opportunity_id: z.string(), stage: z.enum(["prospecting", "contacted", "proposal_sent", "negotiating", "partner_confirmed", "lost", "withdrawn"]), confirmed_value_inr: z.number().optional(), on: z.string().regex(/^\d{4}-\d{2}-\d{2}$/), evidence: z.string() }),
      execute: async (p) => {
        if (!(await q("select 1 from src_opportunities where ws=$1 and opportunity_id=$2", [ws, p.opportunity_id])).length) return { error: `No opportunity ${p.opportunity_id}` };
        const pr: Proposal = { kind: "stage", id: pid(), ...p }; proposals.push(pr);
        evidence.push({ tool: "propose_stage_change", input: p, summary: "proposal waiting for confirmation" });
        return { status: "proposed — waiting for confirmation", proposal_id: pr.id };
      },
    }),
    propose_campaign_status: tool({
      description: "Propose pausing, stopping or re-activating a sponsor campaign. Nothing is saved until the person confirms.",
      inputSchema: z.object({ sponsor_campaign_id: z.string(), status: z.enum(["active", "paused", "stopped"]), reason: z.string(), evidence: z.string() }),
      execute: async (p) => {
        if (!(await q("select 1 from src_campaigns where ws=$1 and sponsor_campaign_id=$2", [ws, p.sponsor_campaign_id])).length) return { error: `No campaign ${p.sponsor_campaign_id}` };
        const pr: Proposal = { kind: "campaign_status", id: pid(), ...p }; proposals.push(pr);
        evidence.push({ tool: "propose_campaign_status", input: p, summary: "proposal waiting for confirmation" });
        return { status: "proposed — waiting for confirmation", proposal_id: pr.id };
      },
    }),
  };

  const model = modelOverride ?? (await pickModel());
  const res = await generateText({
    model, tools, stopWhen: isStepCount(8), maxRetries: 1,
    system: systemPrompt(ws, d, ev, info.kind), messages,
  });
  return { text: res.text, evidence, proposals, model: typeof model === "string" ? model : (model as any).modelId };
}

export async function pickModel() {
  const id = process.env.ANALYST_MODEL ?? "gemini-2.5-flash";
  if (process.env.GOOGLE_GENERATIVE_AI_API_KEY) {
    const { google } = await import("@ai-sdk/google");
    return google(id);
  }
  return `google/${id}`;   // Vercel AI Gateway (OIDC on Vercel)
}

export { tasks };
