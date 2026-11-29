"use server";
import { revalidatePath } from "next/cache";
import { z } from "zod";
import { q, getDb, logChange, seedWorkspace, seedBudgets, eventInfo } from "@/lib/data";

const day = z.string().regex(/^\d{4}-\d{2}-\d{2}$/);

export async function createTask(ws: string, input: any, source = "manual") {
  const t = z.object({
    title: z.string().min(2).max(140), detail: z.string().max(600).optional().nullable(), owner_name: z.string().max(60).optional().nullable(),
    due_date: day.optional().nullable().or(z.literal("")), priority: z.enum(["P0", "P1", "P2"]).default("P1"),
    sponsor_campaign_id: z.string().optional().nullable(), brand_id: z.string().optional().nullable(), opportunity_id: z.string().optional().nullable(),
    evidence: z.string().max(800).optional().nullable(),
  }).parse(input);
  const [row] = await q(`insert into app_task (ws,title,detail,owner_name,due_date,priority,sponsor_campaign_id,brand_id,opportunity_id,source,evidence)
    values ($1,$2,$3,$4,$5,$6,$7,$8,$9,$10,$11) returning id`,
    [ws, t.title, t.detail ?? null, t.owner_name || null, t.due_date || null, t.priority, t.sponsor_campaign_id || null, t.brand_id || null, t.opportunity_id || null, source, t.evidence ?? null]);
  await logChange(ws, source === "manual" ? "user" : source, "task.create", { id: row.id, title: t.title });
  revalidatePath(`/w/${ws}`, "layout");
  return row.id as number;
}

export async function updateTask(ws: string, id: number, patch: { status?: string; priority?: string; owner_name?: string; due_date?: string }) {
  const p = z.object({ status: z.enum(["todo", "doing", "blocked", "done"]).optional(), priority: z.enum(["P0", "P1", "P2"]).optional(),
    owner_name: z.string().max(60).optional(), due_date: day.optional().or(z.literal("")) }).parse(patch);
  const sets: string[] = []; const vals: any[] = [ws, id];
  for (const [k, v] of Object.entries(p)) { vals.push(v === "" ? null : v); sets.push(`${k}=$${vals.length}`); }
  if (!sets.length) return;
  await q(`update app_task set ${sets.join(",")}, updated_at=now() where ws=$1 and id=$2`, vals);
  await logChange(ws, "user", "task.update", { id, ...p });
  revalidatePath(`/w/${ws}`, "layout");
}

export async function deleteTask(ws: string, id: number) {
  await q("delete from app_task where ws=$1 and id=$2", [ws, id]);
  await logChange(ws, "user", "task.delete", { id });
  revalidatePath(`/w/${ws}`, "layout");
}

export async function setThreshold(ws: string, rule_id: string, value: number, min_sample: number) {
  z.object({ v: z.number().finite(), n: z.number().int().min(0) }).parse({ v: value, n: min_sample });
  await q(`insert into app_threshold (ws, rule_id, value, min_sample) values ($1,$2,$3,$4)
           on conflict (ws, rule_id) do update set value=excluded.value, min_sample=excluded.min_sample`, [ws, rule_id, value, min_sample]);
  await logChange(ws, "user", "threshold.set", { rule_id, value, min_sample });
  revalidatePath(`/w/${ws}`, "layout");
}

export async function resetThresholds(ws: string) {
  await q("delete from app_threshold where ws=$1", [ws]);
  await logChange(ws, "user", "threshold.reset", {});
  revalidatePath(`/w/${ws}`, "layout");
}

export async function setCampaignStatus(ws: string, sponsor_campaign_id: string, status: string, notes?: string, actor = "user") {
  z.enum(["active", "paused", "stopped"]).parse(status);
  await q(`insert into app_campaign_meta (ws, sponsor_campaign_id, status, notes) values ($1,$2,$3,$4)
           on conflict (ws, sponsor_campaign_id) do update set status=excluded.status, notes=coalesce(excluded.notes, app_campaign_meta.notes)`, [ws, sponsor_campaign_id, status, notes ?? null]);
  await logChange(ws, actor, "campaign.status", { sponsor_campaign_id, status, notes });
  revalidatePath(`/w/${ws}`, "layout");
}

export async function updateCampaign(ws: string, sponsor_campaign_id: string, f: { owner_name?: string | null; budget_inr?: number | null; spent_inr?: number | null }, actor = "user") {
  const n = z.number().int().min(0).max(1e9).nullable().optional();
  n.parse(f.budget_inr); n.parse(f.spent_inr);
  const [c] = await q("select 1 from src_campaigns where ws=$1 and sponsor_campaign_id=$2", [ws, sponsor_campaign_id]);
  if (!c) throw new Error("Unknown campaign");
  await q(`insert into app_campaign_meta (ws, sponsor_campaign_id, owner_name, budget_inr, spent_inr) values ($1,$2,$3,$4,$5)
           on conflict (ws, sponsor_campaign_id) do update set owner_name=coalesce(excluded.owner_name, app_campaign_meta.owner_name),
             budget_inr=coalesce(excluded.budget_inr, app_campaign_meta.budget_inr), spent_inr=coalesce(excluded.spent_inr, app_campaign_meta.spent_inr)`,
    [ws, sponsor_campaign_id, f.owner_name || null, f.budget_inr ?? null, f.spent_inr ?? null]);
  await logChange(ws, actor, "campaign.update", { sponsor_campaign_id, ...f });
  revalidatePath(`/w/${ws}`, "layout");
}

export async function recordPayment(ws: string, invoice_id: string, amount_inr: number, received_on: string, method = "bank_transfer", actor = "user") {
  day.parse(received_on);
  const ev = await eventInfo(ws);
  if (received_on > ev.history_end) throw new Error(`Payments can only be recorded up to ${ev.history_end} (the last day of records)`);
  const [inv] = await q("select * from v_invoices($1,$2) where invoice_id=$3", [ws, ev.history_end, invoice_id]);
  if (!inv) throw new Error("Unknown invoice");
  if (!(amount_inr > 0) || amount_inr > inv.outstanding_inr) throw new Error(`Amount must be between ₹1 and the ₹${inv.outstanding_inr} outstanding`);
  if (received_on < inv.issued_at.slice(0, 10)) throw new Error("A payment cannot be received before the invoice was issued");
  const [{ n }] = await q("select count(*)::int n from src_payments where ws=$1", [ws]);
  const id = `PAYU${String(n + 1).padStart(4, "0")}`;
  await q(`insert into src_payments (ws, payment_id, invoice_id, received_at, amount_inr, method, is_copy, row_no) values ($1,$2,$3,$4,$5,$6,false,null)`,
    [ws, id, invoice_id, `${received_on} 12:00:00`, Math.round(amount_inr), method]);
  await logChange(ws, actor, "payment.record", { payment_id: id, invoice_id, amount_inr, received_on });
  revalidatePath(`/w/${ws}`, "layout");
  return id;
}

export async function changeStage(ws: string, opportunity_id: string, stage: string, on: string, confirmed_value_inr?: number, actor = "user") {
  z.enum(["prospecting", "contacted", "proposal_sent", "negotiating", "partner_confirmed", "lost", "withdrawn"]).parse(stage);
  day.parse(on);
  const ev = await eventInfo(ws);
  if (on > ev.history_end) throw new Error(`Changes can only be dated up to ${ev.history_end}`);
  const [cur] = await q("select * from v_opp_state($1,$2) where opportunity_id=$3", [ws, on, opportunity_id]);
  if (!cur) throw new Error("That deal does not exist on that date");
  const confirmed = stage === "partner_confirmed" ? Math.round(confirmed_value_inr ?? cur.proposed_value_inr) : 0;
  const [{ n }] = await q("select count(*)::int n from src_opp_history where ws=$1", [ws]);
  await q(`insert into src_opp_history (ws, history_id, opportunity_name, brand_name, stage, proposed_value_inr, confirmed_value_inr, owner_name, effective_at, opportunity_id, brand_id, owner_id, is_copy)
           values ($1,$2,$3,$4,$5,$6,$7,$8,$9,$10,$11,null,false)`,
    [ws, `OHU${String(n + 1).padStart(4, "0")}`, cur.opportunity_name, cur.brand_name, stage, cur.proposed_value_inr, confirmed, cur.owner_name, `${on} 18:00:00`, opportunity_id, cur.brand_id]);
  await logChange(ws, actor, "deal.stage", { opportunity_id, from: cur.stage, to: stage, on, confirmed });
  revalidatePath(`/w/${ws}`, "layout");
}

export async function confirmProposal(ws: string, p: any) {
  switch (p?.kind) {
    case "task": return { ok: true, id: await createTask(ws, p, "analyst") };
    case "payment": return { ok: true, id: await recordPayment(ws, p.invoice_id, Number(p.amount_inr), p.received_on, p.method, "analyst") };
    case "stage": await changeStage(ws, p.opportunity_id, p.stage, p.on, p.confirmed_value_inr, "analyst"); return { ok: true };
    case "campaign_status": await setCampaignStatus(ws, p.sponsor_campaign_id, p.status, p.reason, "analyst"); return { ok: true };
    default: throw new Error("Unknown proposal");
  }
}

export async function uploadWorkbook(ws: string, form: FormData) {
  const f = form.get("file") as File | null;
  if (!f || !f.size) throw new Error("Choose an .xlsx file");
  if (f.size > 8e6) throw new Error("File is larger than 8 MB");
  const d = await getDb();
  const rep = await seedWorkspace(d, ws, Buffer.from(await f.arrayBuffer()), f.name);
  revalidatePath(`/w/${ws}`, "layout");
  return rep;
}

export async function resetWorkspace(ws: string) {
  const d = await getDb();
  await seedWorkspace(d, ws);
  await q("delete from app_threshold where ws=$1", [ws]);
  await q("delete from app_campaign_meta where ws=$1", [ws]);
  await seedBudgets(await getDb(), ws);
  await logChange(ws, "user", "reset", "Reloaded the original workbook; tasks and decisions kept");
  revalidatePath(`/w/${ws}`, "layout");
}
