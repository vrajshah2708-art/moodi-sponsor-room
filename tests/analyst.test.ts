// The analyst loop with a scripted model: proves tools run on the live metric layer, writes
// stay as proposals, SQL guard blocks writes, and evidence is returned. (The real LLM is tested
// on the deployed site via /api/evals because the model API is not reachable from the build box.)
import { describe, it, expect, beforeAll } from "vitest";
import { MockLanguageModelV4 } from "ai/test";
import { guardSql, runAnalyst, whatIfCash } from "../lib/analyst";
import { getDb } from "../lib/data";

process.env.PGLITE_DIR = "";   // in-memory
const usage = { inputTokens: { total: 1, noCache: 1, cacheRead: 0, cacheWrite: 0 }, outputTokens: { total: 1, text: 1, reasoning: 0 } } as any;
const call = (name: string, input: unknown, id = name) => ({ content: [{ type: "tool-call", toolCallId: id, toolName: name, input: JSON.stringify(input) }], finishReason: { unified: "tool-calls", raw: "tool_calls" }, usage, warnings: [] }) as any;
const say = (text: string) => ({ content: [{ type: "text", text }], finishReason: { unified: "stop", raw: "stop" }, usage, warnings: [] }) as any;

beforeAll(async () => { await getDb(); }, 180_000);

describe("sql guard", () => {
  it("allows a select", () => expect(guardSql("select * from m_headline(:ws,:d)")).toContain("select"));
  for (const bad of ["delete from app_task", "select 1; drop table app_task", "update src_brands set brand_name='x'", "select * from pg_catalog.pg_tables", "select set_config('a','b',false)"])
    it(`blocks: ${bad}`, () => expect(() => guardSql(bad)).toThrow());
});

describe("analyst loop (scripted model)", () => {
  it("answers from tools and returns evidence", async () => {
    const m = new MockLanguageModelV4({ doGenerate: [call("get_snapshot", {}), call("calculate", { expression: "15333207 - 10830000", label: "still to come" }), say("done")] });
    const r = await runAnalyst("moodi-2026", "2026-11-29", [{ role: "user", content: "how much is still to come?" }], m);
    expect(r.evidence.map((e) => e.tool)).toEqual(["get_snapshot", "calculate"]);
    expect(r.evidence[1].summary).toContain("4503207");
  }, 60_000);
  it("keeps a task as a proposal (not saved)", async () => {
    const m = new MockLanguageModelV4({ doGenerate: [call("propose_task", { title: "Chase Basalt Beverages", priority: "P0", evidence: "₹12.2L unlikely before Day 1" }), say("I've proposed it")] });
    const r = await runAnalyst("moodi-2026", "2026-11-29", [{ role: "user", content: "make a task" }], m);
    expect(r.proposals).toHaveLength(1);
    const d = await getDb();
    const [{ n }] = await d.query("select count(*)::int n from app_task where title = 'Chase Basalt Beverages'");
    expect(n).toBe(0);
  }, 60_000);
  it("rejects a proposal that references a deal that does not exist", async () => {
    const m = new MockLanguageModelV4({ doGenerate: [call("propose_task", { title: "x", priority: "P1", opportunity_id: "NOPE", evidence: "-" }), say("could not")] });
    const r = await runAnalyst("moodi-2026", "2026-11-29", [{ role: "user", content: "task" }], m);
    expect(r.proposals).toHaveLength(0);
  }, 60_000);
  it("run_sql refuses writes even if the model tries", async () => {
    const m = new MockLanguageModelV4({ doGenerate: [call("run_sql", { sql: "delete from app_task", purpose: "x" }), say("no")] });
    const r = await runAnalyst("campusfest-2025", "2025-04-20", [{ role: "user", content: "x" }], m);
    expect(r.evidence[0].summary).toMatch(/rejected|not allowed|Only/);
  }, 60_000);
});

describe("what-if cash", () => {
  it("refuses on the supplied dataset (no payment records)", async () => {
    const r: any = await whatIfCash("campusfest-2025", "2025-04-20", { new_deals: [{ value_inr: 100000, sign_on: "2025-03-01", segment: "D2C & apparel" }] });
    expect(r.error).toMatch(/no invoice or payment records/);
  });
  it("a 75L title signed today with 50% advance adds cash before Day 1", async () => {
    const r: any = await whatIfCash("moodi-2026", "2026-11-29", { new_deals: [{ value_inr: 7500000, sign_on: "2026-11-30", segment: "Fintech & consumer internet", advance_share: 0.5 }] });
    expect(r.change).toBeGreaterThan(3_000_000);
    expect(r.change).toBeLessThan(7_500_000);
  });
});
