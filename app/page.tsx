import Link from "next/link";
import { WORKSPACES } from "@/lib/data";

export default function Home() {
  return (
    <main className="max-w-[1080px] mx-auto px-5 py-12">
      <div className="flex items-center gap-2.5"><div className="w-9 h-9 rounded-lg bg-brand text-white grid place-items-center font-bold text-[19px]">₹</div>
        <div className="leading-tight"><div className="font-semibold text-[21px] tracking-tight">Banked</div><div className="text-[12px] text-mute">Sponsor cash room</div></div></div>
      <h1 className="text-[40px] font-semibold tracking-tight leading-[1.1] mt-10 max-w-[820px]">Sponsor money only counts once it is in the bank before Day 1.</h1>
      <p className="text-[18px] text-ink/80 mt-4 leading-relaxed max-w-[820px]">
        A sponsorship room for Mood Indigo 2026: pipeline, invoices and payments, a Day-1 cash forecast, scale / change / stop rules,
        a task board, and an analyst that answers from the live records, shows its evidence and asks before it changes anything.
      </p>
      <div className="grid md:grid-cols-2 gap-4 mt-9">
        {WORKSPACES.map((w) => (
          <Link key={w.ws} href={`/w/${w.ws}`} className="card p-6 hover:border-brand hover:shadow-md transition block">
            <div className="text-[12.5px] font-semibold tracking-[.06em] text-mute uppercase">{w.sub}</div>
            <div className="text-[22px] font-semibold mt-1">{w.short}</div>
            <p className="text-[15px] text-ink/75 mt-2 leading-relaxed">{w.description}</p>
            <div className="text-brand font-semibold text-[15px] mt-4">Open →</div>
          </Link>))}
      </div>
      <section className="mt-6 card p-6">
        <h2 className="text-[19px] font-semibold">Test it in two minutes</h2>
        <ol className="list-decimal ml-5 mt-3 text-[15.5px] space-y-2 leading-relaxed">
          <li>Open <b>CampusFest 2025</b>, press <b>Ask the analyst</b> and ask: <i>"How much sponsorship cash was collected before the event?"</i> It should say the dataset cannot tell you, and why.</li>
          <li>Open <b>Mood Indigo 2026</b>. Ask: <i>"Will we hit the cash goal by Day 1? What closes the gap?"</i> and open the evidence under the answer.</li>
          <li>Ask it to create a chase task for the riskiest invoice. Press <b>Confirm</b>, then open <b>Execute</b>.</li>
          <li>On <b>Data</b>, record a payment on any invoice and watch the forecast on <b>Measure</b> move.</li>
          <li>Drag the date slider back to 15 Oct: every number is recomputed from the records known on that day.</li>
          <li>Open <b>Evals</b> to run the test suite live.</li>
        </ol>
      </section>
      <p className="text-[13px] text-mute mt-8">Built by Purvi Rathore (23B2163, IIT Bombay) for the RISA Labs Growth APM assignment (Challenge B). Independent case study, not affiliated with Mood Indigo or IIT Bombay. Mood Indigo 2026 data is simulated with fictional brands.</p>
    </main>
  );
}
