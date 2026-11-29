// The app's SQL metric layer must equal an independent pandas recomputation on every day.
import { describe, it, expect, beforeAll } from "vitest";
import fs from "node:fs";
import { openDb, migrate, type DB } from "../lib/db";
import { readWorkbook, loadWorkspace } from "../lib/load";

const fx = JSON.parse(fs.readFileSync("tests/fixtures_campusfest.json", "utf8"));
let d: DB;

beforeAll(async () => {
  d = await openDb({ memory: true });
  await migrate(d);
  await loadWorkspace(d, "cf", await readWorkbook(fs.readFileSync("data/campusfest_2025_sponsor.xlsx")));
}, 120_000);

describe("headline equals the pandas recomputation on all 96 days", () => {
  it("matches", async () => {
    const bad: string[] = [];
    for (const [day, e] of Object.entries<any>(fx.headline)) {
      const [h] = await d.query("select * from m_headline('cf', $1)", [day]);
      const got = {
        qualified_brands: h.qualified_brands, confirmed_partnerships: h.signed_partnerships,
        confirmed_value: h.signed_value, confirmed_cash_value: h.signed_cash_value,
        confirmed_inkind_value: h.signed_inkind_value, open_opps: h.open_opps,
        open_proposed_value: h.open_value, open_stale_14d: h.stale_open,
        open_stale_value_14d: h.stale_open_value,
      };
      for (const k of Object.keys(e)) if ((got as any)[k] !== e[k]) bad.push(`${day} ${k}: app ${(got as any)[k]} vs ref ${e[k]}`);
    }
    expect(bad).toEqual([]);
  }, 120_000);
});

describe("per-campaign funnel equals the recomputation on sampled days", () => {
  it("matches", async () => {
    const bad: string[] = [];
    const map: Record<string, string> = {
      attempts: "attempts", brands_touched: "brands_touched", brands_positive: "positive_brands",
      brands_met: "meetings", opt_outs: "opt_outs", qualified: "qualified", opps: "opps",
      won: "signed", lost: "lost", won_value: "signed_value", open_value: "open_value",
    };
    for (const day of ["2025-02-01", "2025-02-28", "2025-03-15", "2025-04-01", "2025-04-20"]) {
      const rows = await d.query("select * from m_campaigns('cf', $1)", [day]);
      for (const r of rows) {
        const e = fx.campaigns[day][r.campaign_name] ?? {};
        for (const [rk, ak] of Object.entries(map)) {
          const want = e[rk] ?? 0;
          if (r[ak] !== want) bad.push(`${day} ${r.campaign_name} ${ak}: app ${r[ak]} vs ref ${want}`);
        }
      }
    }
    expect(bad).toEqual([]);
  }, 120_000);
});

describe("dataset rules", () => {
  it("counts import copies once", async () => {
    const [r] = await d.query(`select
      (select count(*) from src_interactions where ws='cf' and is_copy) i,
      (select count(*) from src_qualification where ws='cf' and is_copy) q,
      (select count(*) from src_opp_history where ws='cf' and is_copy) h`);
    expect([r.i, r.q, r.h].map(Number)).toEqual([3, 1, 2]);
  });
  it("never shows a later outcome in an earlier snapshot", async () => {
    const [r] = await d.query("select signed_partnerships from m_headline('cf','2025-02-11')");
    expect(r.signed_partnerships).toBe(0); // first confirmation is effective 12 Feb
  });
  it("says cash collected is unknown when the dataset has no payment records", async () => {
    const [f] = await d.query("select value from m_funnel('cf','2025-04-20') where stage='Cash collected'");
    expect(f.value).toBeNull();
  });
  it("counts the confirmed-then-withdrawn deal", async () => {
    const [h] = await d.query("select withdrawn_after_signing from m_headline('cf','2025-04-20')");
    expect(h.withdrawn_after_signing).toBe(1);
  });
});
