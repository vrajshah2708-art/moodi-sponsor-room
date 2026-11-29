import Link from "next/link";
import type { ReactNode } from "react";

export function Kpi({ label, value, sub, tone = "ink", tag }: { label: string; value: ReactNode; sub?: ReactNode; tone?: "ink" | "cash" | "risk" | "warn"; tag?: "S" | "D" | "A" | "SIM" }) {
  const c = { ink: "text-ink", cash: "text-cash", risk: "text-risk", warn: "text-warn" }[tone];
  return (
    <div className="card p-4 min-w-0">
      <div className="text-[13px] text-mute flex items-center gap-2">{label}{tag && <Tag t={tag} />}</div>
      <div className={`num text-[26px] leading-tight mt-1 ${c}`}>{value}</div>
      {sub && <div className="text-[13px] text-mute mt-1">{sub}</div>}
    </div>
  );
}

export function Tag({ t }: { t: "S" | "D" | "A" | "SIM" }) {
  const title = { S: "Sourced", D: "Derived from the records", A: "Assumption (see Data page)", SIM: "Simulated data" }[t];
  return <span title={title} className="num text-[10px] px-1.5 py-[1px] rounded border border-line text-mute">{t}</span>;
}

export function Section({ title, kicker, children, right }: { title: string; kicker?: string; children: ReactNode; right?: ReactNode }) {
  return (
    <section className="mt-8">
      <div className="flex items-end justify-between gap-4 mb-3">
        <div>{kicker && <div className="text-[12px] uppercase tracking-wide text-mute">{kicker}</div>}
          <h2 className="text-[18px] font-semibold">{title}</h2></div>
        {right}
      </div>
      {children}
    </section>
  );
}

export function CallBadge({ call }: { call: string }) {
  const s: Record<string, string> = {
    SCALE: "bg-cashbg text-cash", STOP: "bg-riskbg text-risk", CHANGE: "bg-warnbg text-warn", ALERT: "bg-riskbg text-risk",
  };
  return <span className={`num text-[11px] font-semibold px-2 py-0.5 rounded ${s[call] ?? "bg-line"}`}>{call}</span>;
}

export function Note({ children }: { children: ReactNode }) {
  return <div className="text-[13px] text-mute leading-relaxed">{children}</div>;
}

export function Th({ children, r }: { children?: ReactNode; r?: boolean }) {
  return <th className={`px-3 py-2 text-[12px] text-mute border-b border-line ${r ? "text-right" : ""}`}>{children}</th>;
}
export function Td({ children, r, mono, className = "" }: { children?: ReactNode; r?: boolean; mono?: boolean; className?: string }) {
  return <td className={`px-3 py-2 text-[14px] border-b border-line align-top ${r ? "text-right" : ""} ${mono ? "num" : ""} ${className}`}>{children}</td>;
}

export function A({ href, children }: { href: string; children: ReactNode }) {
  return <Link href={href} className="underline decoration-line hover:decoration-ink">{children}</Link>;
}
