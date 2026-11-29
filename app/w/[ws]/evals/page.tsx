import { q } from "@/lib/data";
import { LLM_CASES } from "@/lib/evals";
import { Section, Note, PageHead } from "@/components/ui";
import { EvalRunner } from "@/components/EvalRunner";

export default async function Evals() {
  const last = await q("select at::text, suite, ws, passed, total from app_eval_run order by id desc limit 30");
  return (
    <div>
      <PageHead title="Evals">Run the tests yourself. Graders compute the expected numbers live, so they still hold after you change the data. Engine checks run on a fresh in-memory copy of the supplied dataset plus consistency checks on the live database.</PageHead>
      <Section title="Suites"><EvalRunner cases={LLM_CASES.map(({ id, ws, question }) => ({ id, ws, question }))} /></Section>
      <Section title="Recent runs" kicker="Stored">
        <div className="card p-5 text-[14px] num space-y-1">{last.length ? last.map((r: any, i: number) => <div key={i}>{r.at.slice(0, 19)} · {r.suite}{r.ws ? ` · ${r.ws}` : ""} · {r.passed}/{r.total}</div>) : "No runs yet."}</div>
      </Section>
    </div>
  );
}
