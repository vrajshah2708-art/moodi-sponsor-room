"use client";
import { useState } from "react";

export type Series = { key: string; label: string; color: string; dash?: boolean; step?: boolean; points: { day: string; v: number | null }[] };
type Props = { series: Series[]; band?: { day: string; lo: number; hi: number }[]; start: string; end: string; markers?: { day: string; label: string }[];
  unit: "inr" | "count"; height?: number; caption?: string };

const T = (s: string) => Date.parse(s + "T00:00:00Z");
function fmt(v: number, unit: "inr" | "count") {
  if (unit === "count") return Math.round(v).toLocaleString("en-IN");
  const a = Math.abs(v);
  if (a >= 1e7) return `₹${(v / 1e7).toFixed(2)} Cr`;
  if (a >= 1e5) return `₹${(v / 1e5).toFixed(1)} L`;
  return `₹${Math.round(v).toLocaleString("en-IN")}`;
}
function tick(v: number, unit: "inr" | "count") {
  if (unit === "count") return String(v);
  if (v === 0) return "0";
  return v >= 1e7 ? `${+(v / 1e7).toFixed(2)} Cr` : `${+(v / 1e5).toFixed(0)}L`;
}
function niceStep(max: number) { const raw = max / 4; const p = Math.pow(10, Math.floor(Math.log10(raw))); const m = raw / p; return (m <= 1 ? 1 : m <= 2 ? 2 : m <= 2.5 ? 2.5 : m <= 5 ? 5 : 10) * p; }
const short = (s: string) => new Date(s + "T00:00:00Z").toLocaleDateString("en-GB", { day: "numeric", month: "short", timeZone: "UTC" });

export function SeasonChart({ series, band, start, end, markers = [], unit, height = 330, caption }: Props) {
  const [table, setTable] = useState(false);
  const [hover, setHover] = useState<string | null>(null);
  const W = 860, H = height, L = 58, R = 18, Tp = 26, B = 32;
  const t0 = T(start), t1 = T(end);
  const x = (d: string) => L + ((T(d) - t0) / Math.max(1, t1 - t0)) * (W - L - R);
  const vals = [...series.flatMap((s) => s.points.map((p) => p.v ?? 0)), ...(band ?? []).map((b) => b.hi)];
  const step = niceStep(Math.max(...vals, 1) * 1.05); const top = Math.ceil((Math.max(...vals, 1) * 1.05) / step) * step;
  const y = (v: number) => Tp + (1 - v / top) * (H - Tp - B);
  const ticks = Array.from({ length: Math.round(top / step) + 1 }, (_, i) => i * step);
  const days: string[] = []; for (let t = t0; t <= t1; t += 864e5) days.push(new Date(t).toISOString().slice(0, 10));
  const xt = days.filter((_, i) => i % Math.ceil(days.length / 6) === 0);
  const path = (s: Series) => {
    const pts = s.points.filter((p) => p.v !== null) as { day: string; v: number }[]; if (!pts.length) return "";
    return pts.map((p, i) => { const X = x(p.day), Y = y(p.v); if (i === 0) return `M${X},${Y}`; return s.step ? `H${X}V${Y}` : `L${X},${Y}`; }).join("") + (s.step ? `H${x(end)}` : "");
  };
  const area = band && band.length ? `M${band.map((b) => `${x(b.day)},${y(b.hi)}`).join("L")}L${[...band].reverse().map((b) => `${x(b.day)},${y(b.lo)}`).join("L")}Z` : "";
  const val = (s: Series, d: string) => { let last: number | null = null; for (const p of s.points) { if (p.day <= d) { if (p.v !== null) last = p.v; } } const exact = s.points.find((p) => p.day === d); return s.step ? last : exact?.v ?? null; };
  return (<div>
    <div className="flex flex-wrap items-center justify-between gap-3">
      <div className="flex flex-wrap gap-x-5 gap-y-1 text-[14px] text-ink/80">
        {series.map((s) => (<span key={s.key} className="flex items-center gap-2">
          <svg width="22" height="6"><line x1="0" y1="3" x2="22" y2="3" stroke={s.color} strokeWidth="2.5" strokeDasharray={s.dash ? "4 3" : undefined} /></svg>{s.label}</span>))}
      </div>
      <button onClick={() => setTable(!table)} className="text-[13px] border border-line rounded-md px-2.5 py-1 bg-white">{table ? "Chart" : "Table"}</button>
    </div>
    {table ? (
      <div className="mt-3 max-h-[340px] overflow-auto border border-line rounded-lg">
        <table className="w-full text-[13.5px] num"><thead className="sticky top-0 bg-white"><tr><th className="px-3 py-2 text-left">Day</th>{series.map((s) => <th key={s.key} className="px-3 py-2 text-right">{s.label}</th>)}</tr></thead>
          <tbody>{days.filter((d) => series.some((s) => s.points.some((p) => p.day === d && p.v !== null))).reverse().map((d) => (<tr key={d} className="border-t border-line/70"><td className="px-3 py-1.5">{d}</td>
            {series.map((s) => { const v = val(s, d); return <td key={s.key} className="px-3 py-1.5 text-right">{v === null ? "" : fmt(v, unit)}</td>; })}</tr>))}</tbody></table>
      </div>) : (
      <div className="relative mt-2">
        <svg viewBox={`0 0 ${W} ${H}`} className="w-full h-auto select-none" onMouseLeave={() => setHover(null)}
          onMouseMove={(e) => { const r = (e.currentTarget as SVGSVGElement).getBoundingClientRect(); const px = ((e.clientX - r.left) / r.width) * W; const t = t0 + ((px - L) / (W - L - R)) * (t1 - t0); const d = new Date(Math.round(t / 864e5) * 864e5).toISOString().slice(0, 10); setHover(d >= start && d <= end ? d : null); }}>
          {ticks.map((v) => (<g key={v}><line x1={L} x2={W - R} y1={y(v)} y2={y(v)} stroke="#ecebe6" /><text x={L - 10} y={y(v) + 4} textAnchor="end" fontSize="12" fill="#6b6a75">{tick(v, unit)}</text></g>))}
          {xt.map((d) => <text key={d} x={x(d)} y={H - 10} textAnchor="middle" fontSize="12" fill="#6b6a75">{short(d)}</text>)}
          <rect x={L} y={Tp} width={W - L - R} height={H - Tp - B} fill="none" stroke="#e5e3dc" />
          {markers.map((m) => (<g key={m.label + m.day}><line x1={x(m.day)} x2={x(m.day)} y1={Tp} y2={H - B} stroke="#b9b7c4" />
            <text x={x(m.day) + (x(m.day) > W - 140 ? -6 : 6)} y={Tp - 8} textAnchor={x(m.day) > W - 140 ? "end" : "start"} fontSize="12" fill="#3a3946">{m.label}</text></g>))}
          {area && <path d={area} fill="#4338ca" opacity="0.1" />}
          {series.map((s) => <path key={s.key} d={path(s)} fill="none" stroke={s.color} strokeWidth={s.step ? 2 : 2.4} strokeDasharray={s.dash ? "6 5" : undefined} strokeLinejoin="round" />)}
          {hover && <line x1={x(hover)} x2={x(hover)} y1={Tp} y2={H - B} stroke="#1b1a2e" strokeOpacity=".25" />}
          {hover && series.map((s) => { const v = val(s, hover); return v === null ? null : <circle key={s.key} cx={x(hover)} cy={y(v)} r="3.5" fill="white" stroke={s.color} strokeWidth="2" />; })}
        </svg>
        {hover && (<div className="absolute top-2 pointer-events-none bg-white border border-line rounded-lg shadow-md px-3 py-2 text-[13px]" style={{ left: `${Math.min(70, (x(hover) / W) * 100 + 2)}%` }}>
          <div className="font-semibold mb-1">{short(hover)}</div>
          {series.map((s) => { const v = val(s, hover); return v === null ? null : <div key={s.key} className="flex justify-between gap-4"><span style={{ color: s.color }}>{s.label}</span><span className="num font-medium">{fmt(v, unit)}</span></div>; })}
        </div>)}
      </div>)}
    {caption && <div className="text-[13.5px] text-mute mt-2">{caption}</div>}
  </div>);
}
