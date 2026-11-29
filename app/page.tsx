import Link from "next/link";
import { WORKSPACES } from "@/lib/data";

export default function Home() {
  return (
    <main className="max-w-[900px] mx-auto px-5 py-12">
      <div className="text-[12px] uppercase tracking-wide text-mute">RISA Labs · Growth APM assignment · Challenge B</div>
      <h1 className="text-[30px] font-semibold leading-tight mt-2">Sponsor Cash Room</h1>
      <p className="text-[16px] mt-3 leading-relaxed">
        A sponsorship desk for a college fest, built around one number: <b>cash in the bank before Day 1</b>, not signed value.
        It tracks the pipeline, invoices and payments, forecasts what will land before the fest, flags what to scale, change or stop,
        turns decisions into tasks, and has an analyst that answers from the live records and shows its evidence.
      </p>
      <div className="grid md:grid-cols-2 gap-4 mt-8">
        {WORKSPACES.map((w) => (
          <Link key={w.ws} href={`/w/${w.ws}`} className="card p-5 hover:border-ink block">
            <div className="text-[12px] text-mute uppercase">{w.kind === "simulated" ? "Simulated season" : "Supplied dataset"}</div>
            <div className="text-[18px] font-semibold mt-1">{w.label}</div>
            <p className="text-[14px] text-mute mt-2 leading-relaxed">{w.description}</p>
          </Link>))}
      </div>
      <section className="mt-10 card p-5">
        <h2 className="font-semibold">Test it in two minutes</h2>
        <ol className="list-decimal ml-5 mt-2 text-[14px] space-y-1 leading-relaxed">
          <li>Open <b>CampusFest 2025</b> and ask the analyst: <i>"How much sponsorship cash was collected before the event?"</i> It should say the dataset can't tell you, and why.</li>
          <li>Ask: <i>"Which channel should we stop, and what did it cost us?"</i> Check the evidence under the answer.</li>
          <li>Open <b>Mood Indigo 2026</b> → Receivables. Record a payment on any invoice (Data page) and watch the forecast move.</li>
          <li>Ask the analyst to create a chase task for the riskiest invoice. Confirm it, then open Execute.</li>
          <li>Move the date back to 15 Oct with the date picker: every number re-computes from records effective by then.</li>
          <li>Open <b>Evals</b> to run the test suite live.</li>
        </ol>
      </section>
    </main>
  );
}
