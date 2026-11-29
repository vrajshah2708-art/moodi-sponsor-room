// Loads the workspaces into the database (PGlite locally, Neon when DATABASE_URL is set).
import fs from "node:fs";
import { openDb, migrate } from "../lib/db";
import { readWorkbook, loadWorkspace } from "../lib/load";

export const WORKSPACES = [
  { ws: "campusfest-2025", label: "CampusFest 2025", kind: "original",
    description: "The supplied sponsor dataset, unchanged. No invoice or payment records exist in it.",
    file: "data/campusfest_2025_sponsor.xlsx" },
  { ws: "moodi-2026", label: "Mood Indigo 2026", kind: "simulated",
    description: "Simulated sponsorship season for Mood Indigo 2026 (21-24 Dec). Brands and deals are fictional.",
    file: "data/moodi_2026_sponsor_sim.xlsx" },
];

export async function seed(db: Awaited<ReturnType<typeof openDb>>, only?: string) {
  await migrate(db);
  for (const w of WORKSPACES) {
    if (only && w.ws !== only) continue;
    if (!fs.existsSync(w.file)) { console.log(`skip ${w.ws}: ${w.file} not found`); continue; }
    const sheets = await readWorkbook(fs.readFileSync(w.file));
    const rep = await loadWorkspace(db, w.ws, sheets);
    await db.query(`insert into workspace (ws,label,kind,description,source_file) values ($1,$2,$3,$4,$5)
      on conflict (ws) do update set label=excluded.label, kind=excluded.kind, description=excluded.description,
      source_file=excluded.source_file, loaded_at=now()`, [w.ws, w.label, w.kind, w.description, w.file]);
    await db.query(`insert into app_change_log (ws, actor, action, detail) values ($1,'system','load',$2)`,
      [w.ws, JSON.stringify(rep)]);
    console.log(w.ws, rep);
  }
}

if (process.argv[1]?.endsWith("seed.ts")) {
  const d = await openDb();
  await seed(d, process.argv[2]);
  await d.close?.();
}
