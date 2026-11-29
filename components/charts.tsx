import { inr } from "@/lib/fmt";

type P = { day: string; value: number };
/** Cumulative cash path with goal line and a Day-1 forecast marker. Server-rendered SVG. */
function niceMax(v: number) { const p = 10 ** Math.floor(Math.log10(Math.max(1, v))); for (const m of [1, 1.5, 2, 2.5, 3, 4, 5, 6, 8, 10]) if (m * p >= v) return m * p; return 10 * p; }
export function CashPath({ collected, signed, goal, forecast, cutoff, startDay, legend = "grey = signed cash value · green = cash received" }: {
  collected: P[]; signed: P[]; goal?: number | null; forecast?: number | null; cutoff?: string; startDay: string; legend?: string;
}) {
  const W = 760, H = 260, L = 64, R = 16, T = 16, B = 30;
  const end = cutoff ?? collected.at(-1)?.day ?? startDay;
  const t0 = Date.parse(startDay), t1 = Date.parse(end);
  const maxV = niceMax(Math.max(goal ?? 0, forecast ?? 0, ...signed.map((p) => p.value), ...collected.map((p) => p.value), 1) * 1.05);
  const x = (d: string) => L + ((Date.parse(d) - t0) / Math.max(1, t1 - t0)) * (W - L - R);
  const y = (v: number) => T + (1 - v / maxV) * (H - T - B);
  const path = (ps: P[]) => ps.map((p, i) => `${i ? "L" : "M"}${x(p.day).toFixed(1)},${y(p.value).toFixed(1)}`).join(" ");
  const last = collected.at(-1);
  const ticks = [0, 0.25, 0.5, 0.75, 1].map((f) => f * maxV);
  const months = [] as string[];
  for (let d = new Date(startDay); d <= new Date(end); d.setUTCDate(d.getUTCDate() + 1)) if (d.getUTCDate() === 1) months.push(d.toISOString().slice(0, 10));
  return (
    <svg viewBox={`0 0 ${W} ${H}`} className="w-full h-auto" role="img" aria-label="Cash collected over time against the goal">
      {ticks.map((v, i) => (<g key={i}><line x1={L} x2={W - R} y1={y(v)} y2={y(v)} stroke="#e3e0d8" />
        <text x={L - 8} y={y(v) + 4} textAnchor="end" fontSize="11" fill="#6b6a66" className="num">{inr(v)}</text></g>))}
      {months.map((m) => (<text key={m} x={x(m)} y={H - 10} fontSize="11" fill="#6b6a66" textAnchor="middle">{new Date(m).toLocaleDateString("en-IN", { month: "short", timeZone: "UTC" })}</text>))}
      {goal ? (<g><line x1={L} x2={W - R} y1={y(goal)} y2={y(goal)} stroke="#1d1d1b" strokeDasharray="4 4" />
        <text x={W - R} y={y(goal) - 6} textAnchor="end" fontSize="11" fill="#1d1d1b" stroke="#ffffff" strokeWidth="5" paintOrder="stroke" strokeLinejoin="round">Goal {inr(goal)}</text></g>) : null}
      <path d={path(signed)} fill="none" stroke="#9aa39d" strokeWidth="1.5" />
      <path d={path(collected)} fill="none" stroke="#1f6f4a" strokeWidth="2.5" />
      {last && forecast != null && cutoff ? (<g>
        <line x1={x(last.day)} y1={y(last.value)} x2={x(cutoff)} y2={y(forecast)} stroke="#1f6f4a" strokeWidth="2" strokeDasharray="5 4" />
        <circle cx={x(cutoff)} cy={y(forecast)} r="4" fill="#1f6f4a" />
        <text x={x(cutoff)} y={y(forecast) + 22} textAnchor="end" fontSize="12" fontWeight="600" fill="#1f6f4a" stroke="#ffffff" strokeWidth="5" paintOrder="stroke" strokeLinejoin="round">Day-1 forecast {inr(forecast)}</text></g>) : null}
      {last && collected.length ? <text x={x(last.day) + 6} y={y(last.value) + 26} textAnchor="start" fontSize="12" fontWeight="600" fill="#1f6f4a" stroke="#ffffff" strokeWidth="5" paintOrder="stroke" strokeLinejoin="round">Collected {inr(last.value)}</text> : null}
      <text x={L + 4} y={T + 10} fontSize="11" fill="#6b6a66">{legend}</text>
    </svg>
  );
}

export function Funnel({ rows }: { rows: { stage: string; value: number | null; unit: string; definition: string }[] }) {
  const counts = rows.filter((r) => r.unit !== "INR");
  const max = Math.max(1, ...counts.map((r) => Number(r.value ?? 0)));
  return (
    <div className="space-y-2">
      {rows.map((r) => (
        <div key={r.stage} className="grid grid-cols-[140px_1fr_110px] items-center gap-3" title={r.definition}>
          <div className="text-[14px]">{r.stage}</div>
          <div className="h-5 bg-line/50 rounded">
            {r.unit !== "INR" ? <div className="h-5 rounded bg-ink/80" style={{ width: `${(Number(r.value ?? 0) / max) * 100}%` }} /> :
              <div className="h-5 rounded bg-cash" style={{ width: r.value == null ? 0 : "100%" }} />}
          </div>
          <div className="num text-right text-[14px]">{r.unit === "INR" ? (r.value == null ? "not recorded" : inr(r.value)) : `${r.value} ${r.unit === "brands" ? "brands" : "deals"}`}</div>
        </div>
      ))}
    </div>
  );
}

export function Bar({ value, max, tone = "ink" }: { value: number; max: number; tone?: "ink" | "cash" | "risk" }) {
  const c = { ink: "bg-ink/70", cash: "bg-cash", risk: "bg-risk" }[tone];
  return <div className="h-2 bg-line/60 rounded w-full"><div className={`h-2 rounded ${c}`} style={{ width: `${Math.min(100, (value / Math.max(1, max)) * 100)}%` }} /></div>;
}
