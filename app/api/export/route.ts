import ExcelJS from "exceljs";
import { q, getDb } from "@/lib/data";
import { SHEETS } from "@/lib/load";
export const runtime = "nodejs";
export async function GET(req: Request) {
  const ws = new URL(req.url).searchParams.get("ws") ?? "";
  await getDb();
  const wb = new ExcelJS.Workbook();
  for (const [sheet, spec] of Object.entries(SHEETS)) {
    const rows = await q(`select * from ${spec.table} where ws=$1 ${["src_event", "src_targets"].includes(spec.table) ? "" : "order by row_no nulls last"}`, [ws]);
    if (!rows.length) continue;
    const cols = Object.keys(rows[0]).filter((k) => !["ws", "is_copy", "row_no"].includes(k));
    const s = wb.addWorksheet(sheet); s.addRow(cols); for (const r of rows) s.addRow(cols.map((c) => r[c]));
  }
  const buf = await wb.xlsx.writeBuffer();
  return new Response(buf as ArrayBuffer, { headers: { "content-type": "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet", "content-disposition": `attachment; filename="${ws}-records.xlsx"` } });
}
