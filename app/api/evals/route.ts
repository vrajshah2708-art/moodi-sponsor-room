import { NextResponse } from "next/server";
import { engineSuite, runLlmCase, LLM_CASES } from "@/lib/evals";
import { getDb, q } from "@/lib/data";
export const runtime = "nodejs";
export const maxDuration = 60;
export async function GET(req: Request) {
  const u = new URL(req.url); const suite = u.searchParams.get("suite") ?? "engine";
  await getDb();
  try {
    if (suite === "engine") {
      const checks = await engineSuite();
      const passed = checks.filter((c) => c.pass).length;
      await q("insert into app_eval_run (suite, passed, total, detail) values ('engine',$1,$2,$3)", [passed, checks.length, JSON.stringify(checks)]);
      return NextResponse.json({ suite, passed, total: checks.length, checks });
    }
    if (suite === "analyst") {
      const id = u.searchParams.get("case");
      if (!id) return NextResponse.json({ cases: LLM_CASES.map((c) => ({ id: c.id, ws: c.ws, question: c.question })) });
      const r = await runLlmCase(id);
      await q("insert into app_eval_run (ws, suite, passed, total, detail) values ($1,'analyst',$2,1,$3)", [r.ws, r.pass ? 1 : 0, JSON.stringify(r)]);
      return NextResponse.json(r);
    }
    return NextResponse.json({ error: "suite must be engine or analyst" }, { status: 400 });
  } catch (e: any) { return NextResponse.json({ error: String(e?.message ?? e).slice(0, 400) }, { status: 500 }); }
}
