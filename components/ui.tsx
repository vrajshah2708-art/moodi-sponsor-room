import Link from "next/link";
import type { ReactNode } from "react";

export function PageHead({ title, children, right }: { title: string; children?: ReactNode; right?: ReactNode }) {
  return (<div className="pt-7 pb-1">
    <h1 className="text-[30px] font-semibold tracking-tight">{title}</h1>
    <div className="flex flex-wrap items-end justify-between gap-4">
      {children && <p className="text-[17px] leading-relaxed text-ink/80 max-w-[980px] mt-1.5">{children}</p>}
      {right}
    </div>
  </div>);
}

export function Chip({ children, tone = "grey" }: { children: ReactNode; tone?: "grey" | "brand" | "cash" | "risk" | "warn" }) {
  const c = { grey: "bg-line/70 text-ink/80", brand: "bg-brandbg text-brand", cash: "bg-cashbg text-cash", risk: "bg-riskbg text-risk", warn: "bg-warnbg text-warn" }[tone];
  return <span className={`inline-block text-[12.5px] font-medium px-2 py-0.5 rounded-md ${c}`}>{children}</span>;
}

export function Kpi({ label, value, sub, progress, tone = "brand", tag }: { label: string; value: ReactNode; sub?: ReactNode; progress?: number | null; tone?: "brand" | "cash" | "risk" | "warn" | "ink"; tag?: "S" | "D" | "A" | "SIM" }) {
  const bar = { brand: "bg-brand", cash: "bg-cash", risk: "bg-risk", warn: "bg-warn", ink: "bg-ink" }[tone];
  const bg = { brand: "bg-brandbg", cash: "bg-cashbg", risk: "bg-riskbg", warn: "bg-warnbg", ink: "bg-line" }[tone];
  return (
    <div className="card px-5 pt-4 pb-5 min-w-0 flex flex-col">
      <div className="text-[12.5px] font-semibold tracking-[.06em] text-mute uppercase flex items-center gap-2">{label}{tag && <Tag t={tag} />}</div>
      <div className="num text-[32px] font-semibold tracking-tight leading-tight mt-1.5">{value}</div>
      {sub && <div className="text-[14px] text-ink/75 mt-1 leading-snug">{sub}</div>}
      {progress !== undefined && <div className={`mt-auto pt-4`}><div className={`h-[7px] rounded-full ${progress === null ? "bg-line" : bg}`}>
        {progress !== null && <div className={`h-full rounded-full ${bar}`} style={{ width: `${Math.max(0, Math.min(1, progress)) * 100}%` }} />}</div></div>}
    </div>
  );
}

export function Tag({ t }: { t: "S" | "D" | "A" | "SIM" | "From records" | "Assumption" }) {
  const title: Record<string, string> = { S: "Sourced", D: "Derived from the records", A: "Assumption (see Data page)", SIM: "Simulated data", "From records": "Computed from the records", Assumption: "Assumption, stated on the Data page" };
  const tone = t === "Assumption" || t === "A" ? "bg-warnbg text-warn" : t === "From records" || t === "D" ? "bg-brandbg text-brand" : "bg-line text-mute";
  return <span title={title[t]} className={`text-[11px] font-semibold px-1.5 py-[1px] rounded ${tone} normal-case tracking-normal`}>{t}</span>;
}

export function Card({ title, sub, right, children, className = "" }: { title?: ReactNode; sub?: ReactNode; right?: ReactNode; children: ReactNode; className?: string }) {
  return (<div className={`card p-5 min-w-0 ${className}`}>
    {(title || right) && <div className="flex items-start justify-between gap-3 mb-3">
      <div>{title && <h2 className="text-[19px] font-semibold tracking-tight">{title}</h2>}{sub && <div className="text-[14px] text-mute mt-0.5">{sub}</div>}</div>{right}</div>}
    {children}
  </div>);
}

export function Section({ title, kicker, children, right }: { title: string; kicker?: string; children: ReactNode; right?: ReactNode }) {
  return (
    <section className="mt-9">
      <div className="flex items-end justify-between gap-4 mb-3">
        <div><h2 className="text-[21px] font-semibold tracking-tight">{title}</h2>{kicker && <div className="text-[14px] text-mute">{kicker}</div>}</div>
        {right && <div className="text-[14px] text-mute">{right}</div>}
      </div>
      {children}
    </section>
  );
}

export function CallBadge({ call }: { call: string }) {
  const s: Record<string, string> = { SCALE: "bg-cashbg text-cash", STOP: "bg-riskbg text-risk", CHANGE: "bg-warnbg text-warn", ALERT: "bg-riskbg text-risk", HOLD: "bg-line text-mute" };
  const l: Record<string, string> = { SCALE: "Scale", STOP: "Stop", CHANGE: "Change", ALERT: "Alert", HOLD: "Hold" };
  return <span className={`text-[12.5px] font-semibold px-2.5 py-0.5 rounded-md ${s[call] ?? "bg-line"}`}>{l[call] ?? call}</span>;
}

export function Note({ children }: { children: ReactNode }) {
  return <div className="text-[13.5px] text-mute leading-relaxed mt-3">{children}</div>;
}

export function Th({ children, r, className = "" }: { children?: ReactNode; r?: boolean; className?: string }) {
  return <th className={`px-3 py-3 text-[13.5px] font-medium text-ink/70 border-b border-line whitespace-nowrap ${r ? "text-right" : ""} ${className}`}>{children}</th>;
}
export function Td({ children, r, mono, className = "" }: { children?: ReactNode; r?: boolean; mono?: boolean; className?: string }) {
  return <td className={`px-3 py-3 text-[15px] border-b border-line/70 align-middle ${r ? "text-right" : ""} ${mono ? "num whitespace-nowrap" : ""} ${className}`}>{children}</td>;
}

/** Heat cell: shade by how a value compares with the all-campaign figure. better=true means higher is better. */
export function Heat({ v, base, better = true, fmt, children }: { v: number | null | undefined; base: number | null | undefined; better?: boolean; fmt?: (x: number) => string; children?: ReactNode }) {
  if (v === null || v === undefined || Number.isNaN(v)) return <td className="px-3 py-2 border-b border-line/70 text-right text-mute">—</td>;
  let rel = base ? (v - base) / Math.max(Math.abs(base), 1e-9) : 0;
  if (!better) rel = -rel;
  const a = Math.min(1, Math.abs(rel) / 0.6);
  const bg = Math.abs(rel) < 0.08 ? "transparent" : rel > 0 ? `rgba(67,56,202,${0.08 + 0.32 * a})` : `rgba(217,72,72,${0.08 + 0.3 * a})`;
  return <td className="px-2 py-1.5 border-b border-line/70 text-right"><span className="inline-block min-w-[74px] num text-[15px] px-2 py-1 rounded-md" style={{ background: bg }}>{children ?? (fmt ? fmt(v) : v)}</span></td>;
}

export function A({ href, children }: { href: string; children: ReactNode }) {
  return <Link href={href} className="text-brand hover:underline">{children}</Link>;
}

export function Bar({ value, max, tone = "brand" }: { value: number; max: number; tone?: "brand" | "cash" | "risk" | "warn" | "ink" }) {
  const c = { brand: "bg-brand", cash: "bg-cash", risk: "bg-risk", warn: "bg-warn", ink: "bg-ink" }[tone];
  return <div className="h-2 rounded-full bg-line/70"><div className={`h-full rounded-full ${c}`} style={{ width: `${max ? Math.min(100, (value / max) * 100) : 0}%` }} /></div>;
}

/** Horizontal funnel bars with an optional goal tick per row. */
export function FunnelBars({ rows }: { rows: { label: string; sub?: string; value: number; display: string; goal?: number | null; tone?: string }[] }) {
  const max = Math.max(...rows.map((r) => Math.max(r.value, r.goal ?? 0)), 1);
  return (<div className="space-y-4">
    {rows.map((r, i) => (<div key={i} className="grid grid-cols-[170px_1fr_96px] gap-4 items-center">
      <div><div className="text-[16px] leading-tight">{r.label}</div>{r.sub && <div className="text-[12.5px] text-mute mt-0.5">{r.sub}</div>}</div>
      <div className="relative h-7">
        <div className="absolute inset-y-0 left-0 rounded-md" style={{ width: `${(r.value / max) * 100}%`, background: r.tone ?? `rgb(${67 + (3 - Math.min(3, i)) * 30},${56 + (3 - Math.min(3, i)) * 30},${202 + (3 - Math.min(3, i)) * 12})` }} />
        {r.goal ? <div className="absolute -top-1.5 -bottom-1.5 w-[2px] bg-ink" style={{ left: `${(r.goal / max) * 100}%` }} title={`Goal ${r.goal}`} /> : null}
      </div>
      <div className="num text-[17px] font-semibold text-right">{r.display}</div>
    </div>))}
  </div>);
}

/** One 100% bar split into named parts, with a legend underneath. */
export function StackBar({ parts }: { parts: { label: string; value: number; display: string; color: string }[] }) {
  const tot = parts.reduce((s, p) => s + p.value, 0) || 1;
  return (<div>
    <div className="flex h-9 rounded-lg overflow-hidden gap-[3px]">
      {parts.filter((p) => p.value > 0).map((p) => (<div key={p.label} title={`${p.label}: ${p.display}`} className="h-full flex items-center px-2 text-[13px] font-semibold text-white/95"
        style={{ width: `${(p.value / tot) * 100}%`, background: p.color }}>{p.value / tot >= 0.06 ? `${Math.round((p.value / tot) * 100)}%` : ""}</div>))}
    </div>
    <div className="grid sm:grid-cols-2 xl:grid-cols-3 gap-x-10 gap-y-1.5 mt-4">
      {parts.map((p) => (<div key={p.label} className="flex items-center justify-between gap-3 text-[15px]">
        <span className="flex items-center gap-2"><span className="w-3 h-3 rounded-full inline-block" style={{ background: p.color }} />{p.label}</span>
        <span className="num font-semibold">{p.display}</span></div>))}
    </div>
  </div>);
}
