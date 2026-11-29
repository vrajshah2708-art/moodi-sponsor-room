// Reads a workbook with the same sheet and column names as the supplied sponsor dataset
// and replaces one workspace's source records. Every row is kept; repeated stable IDs are
// flagged as import copies (is_copy) once, here, instead of on every query.
import ExcelJS from "exceljs";
import type { DB } from "./db";

type Spec = { table: string; id?: string; required?: boolean };
export const SHEETS: Record<string, Spec> = {
  "Event": { table: "src_event", required: true },
  "Targets": { table: "src_targets", required: true },
  "Brands": { table: "src_brands", id: "brand_id", required: true },
  "Sponsor contacts": { table: "src_contacts", id: "contact_id", required: true },
  "Sponsor campaigns": { table: "src_campaigns", id: "sponsor_campaign_id", required: true },
  "Sponsor interactions": { table: "src_interactions", id: "interaction_id", required: true },
  "Brand qualification": { table: "src_qualification", id: "history_id", required: true },
  "Partner opportunities": { table: "src_opportunities", id: "opportunity_id", required: true },
  "Opportunity history": { table: "src_opp_history", id: "history_id", required: true },
  "Sponsor activations": { table: "src_activations", id: "activation_id" },
  "Inventory": { table: "src_inventory", id: "slot_id" },
  "Invoices": { table: "src_invoices", id: "invoice_id" },
  "Payments": { table: "src_payments", id: "payment_id" },
};
export const SOURCE_TABLES = Object.values(SHEETS).map((s) => s.table);

const pad = (n: number) => String(n).padStart(2, "0");
// Excel stores wall-clock times. exceljs hands them back as UTC Dates; read the UTC fields
// so 09:00 India time stays 09:00.
function cellValue(v: any): any {
  if (v === null || v === undefined || v === "") return null;
  if (v instanceof Date) {
    return `${v.getUTCFullYear()}-${pad(v.getUTCMonth() + 1)}-${pad(v.getUTCDate())} ${pad(v.getUTCHours())}:${pad(v.getUTCMinutes())}:${pad(v.getUTCSeconds())}`;
  }
  if (typeof v === "object") {
    if ("result" in v) return cellValue(v.result);
    if ("text" in v) return v.text;
    if ("richText" in v) return v.richText.map((t: any) => t.text).join("");
  }
  if (typeof v === "string") {
    const s = v.trim();
    // ISO text with an offset (the CSV copy) -> keep the India wall-clock part
    const m = s.match(/^(\d{4}-\d{2}-\d{2})[T ](\d{2}:\d{2}(?::\d{2})?)(?:\.\d+)?(?:\+05:30|Z)?$/);
    if (m) return `${m[1]} ${m[2].length === 5 ? m[2] + ":00" : m[2]}`;
    return s;
  }
  return v;
}

export type LoadReport = { sheet: string; table: string; loaded: number; copies: number }[];

export async function readWorkbook(buf: ArrayBuffer | Buffer) {
  const wb = new ExcelJS.Workbook();
  await wb.xlsx.load(buf as any);
  const out: Record<string, Record<string, any>[]> = {};
  wb.eachSheet((ws) => {
    const name = ws.name.trim();
    if (!SHEETS[name]) return;
    const header: string[] = [];
    ws.getRow(1).eachCell({ includeEmpty: true }, (c, i) => { header[i] = String(cellValue(c.value) ?? "").trim(); });
    const rows: Record<string, any>[] = [];
    ws.eachRow({ includeEmpty: false }, (row, r) => {
      if (r === 1) return;
      const o: Record<string, any> = {};
      let any = false;
      header.forEach((h, i) => { if (!h) return; const v = cellValue(row.getCell(i).value); o[h] = v; if (v !== null) any = true; });
      if (any) rows.push(o);
    });
    out[name] = rows;
  });
  const missing = Object.entries(SHEETS).filter(([n, s]) => s.required && !out[n]).map(([n]) => n);
  if (missing.length) throw new Error(`Workbook is missing required sheets: ${missing.join(", ")}`);
  return out;
}

async function tableColumns(db: Pick<DB, "query">, table: string): Promise<Set<string>> {
  const r = await db.query<{ column_name: string }>(
    `select column_name from information_schema.columns where table_name = $1`, [table]);
  return new Set(r.map((x) => x.column_name));
}

export async function loadWorkspace(db: DB, ws: string, sheets: Record<string, Record<string, any>[]>): Promise<LoadReport> {
  const report: LoadReport = [];
  await db.tx(async (db) => {
    for (const t of SOURCE_TABLES) await db.query(`delete from ${t} where ws = $1`, [ws]);
    for (const [sheet, spec] of Object.entries(SHEETS)) {
      const rows = sheets[sheet];
      if (!rows || !rows.length) continue;
      const cols = await tableColumns(db, spec.table);
      const fields = Object.keys(rows[0]).filter((k) => cols.has(k));
      const seen = new Set<string>();
      let copies = 0;
      const records = rows.map((r, i) => {
        const extra: Record<string, any> = {};
        if (cols.has("row_no")) extra.row_no = i + 2;
        if (spec.id && cols.has("is_copy")) {
          const id = String(r[spec.id]);
          extra.is_copy = seen.has(id);
          if (extra.is_copy) copies++;
          seen.add(id);
        }
        return { ...Object.fromEntries(fields.map((f) => [f, r[f]])), ...extra };
      });
      const allCols = ["ws", ...Object.keys(records[0])];
      const BATCH = 200;
      for (let s = 0; s < records.length; s += BATCH) {
        const chunk = records.slice(s, s + BATCH);
        const params: any[] = [];
        const tuples = chunk.map((rec) => {
          const vals = [ws, ...Object.keys(records[0]).map((k) => (rec as any)[k])];
          const ph = vals.map((v) => { params.push(typeof v === "boolean" ? v : v); return `$${params.length}`; });
          return `(${ph.join(",")})`;
        });
        await db.query(`insert into ${spec.table} (${allCols.join(",")}) values ${tuples.join(",")}`, params);
      }
      report.push({ sheet, table: spec.table, loaded: rows.length, copies });
    }
  });
  return report;
}
