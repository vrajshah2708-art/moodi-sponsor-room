import { NextResponse } from "next/server";
import { runAnalyst } from "@/lib/analyst";
import { resolveDay, q } from "@/lib/data";

export const runtime = "nodejs";
export const maxDuration = 60;

export async function POST(req: Request) {
  const body = await req.json().catch(() => null);
  if (!body?.ws || !Array.isArray(body.messages)) return NextResponse.json({ error: "ws and messages required" }, { status: 400 });
  const messages = body.messages.slice(-12).map((m: any) => ({ role: m.role === "assistant" ? "assistant" : "user", content: String(m.content).slice(0, 4000) }));
  try {
    const d = await resolveDay(body.ws, body.d);
    const t0 = Date.now();
    const r = await runAnalyst(body.ws, d, messages);
    await q("insert into app_change_log (ws, actor, action, detail) values ($1,'analyst','answer',$2)",
      [body.ws, JSON.stringify({ q: messages.at(-1)?.content?.slice(0, 300), tools: r.evidence.map((e) => e.tool), ms: Date.now() - t0, model: r.model })]);
    return NextResponse.json({ ...r, as_of: d });
  } catch (e: any) {
    const msg = String(e?.message ?? e);
    const busy = /quota|rate|429|exhausted|overloaded/i.test(msg);
    return NextResponse.json({ error: busy ? "The model provider is rate-limiting right now. Wait 30 seconds and try again; the dashboard numbers are unaffected." : `Analyst error: ${msg.slice(0, 300)}` }, { status: busy ? 429 : 500 });
  }
}
