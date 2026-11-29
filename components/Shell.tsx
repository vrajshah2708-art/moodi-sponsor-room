"use client";
import Link from "next/link";
import { usePathname, useRouter, useSearchParams } from "next/navigation";

const NAV = [
  ["", "Measure", "M3 20V10M9 20V4M15 20v-7M21 20v-4"],
  ["diagnose", "Diagnose", "M11 4a7 7 0 1 0 0 14 7 7 0 0 0 0-14zM21 21l-5-5"],
  ["decide", "Decide", "M12 20V4M6 10l6-6 6 6"],
  ["execute", "Execute", "M4 6h16M4 12h10M4 18h14"],
  ["data", "Data", "M4 6c0-1.7 3.6-3 8-3s8 1.3 8 3-3.6 3-8 3-8-1.3-8-3zM4 6v12c0 1.7 3.6 3 8 3s8-1.3 8-3V6M4 12c0 1.7 3.6 3 8 3s8-1.3 8-3"],
  ["evals", "Evals", "M5 12l4 4 10-10"],
] as const;

function Icon({ d, className = "" }: { d: string; className?: string }) {
  return <svg viewBox="0 0 24 24" className={`w-[18px] h-[18px] ${className}`} fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round"><path d={d} /></svg>;
}

export function Logo() {
  return (<div className="flex items-center gap-2.5">
    <div className="w-8 h-8 rounded-lg bg-brand text-white grid place-items-center font-bold text-[17px]">₹</div>
    <div className="leading-tight"><div className="font-semibold text-[19px] tracking-tight">Banked</div><div className="text-[11px] text-mute -mt-0.5">Sponsor cash room</div></div>
  </div>);
}

export function Sidebar({ ws, workspaces }: { ws: string; workspaces: { ws: string; label: string; sub: string }[] }) {
  const path = usePathname(); const sp = useSearchParams(); const d = sp.get("d");
  const q = d ? `?d=${d}` : "";
  return (
    <aside className="hidden lg:flex fixed inset-y-0 left-0 w-[248px] border-r border-line bg-paper flex-col px-4 py-5 z-30">
      <Link href="/"><Logo /></Link>
      <div className="mt-8 text-[11px] font-semibold tracking-[.08em] text-mute px-2">SEASON</div>
      <div className="mt-2 space-y-1">
        {workspaces.map((w) => (
          <Link key={w.ws} href={`/w/${w.ws}`} className={`block rounded-xl px-3 py-2.5 ${w.ws === ws ? "bg-white border border-line shadow-[0_1px_2px_rgba(0,0,0,.04)]" : "hover:bg-white/60"}`}>
            <div className={`text-[15px] ${w.ws === ws ? "font-semibold" : ""}`}>{w.label}</div>
            <div className="text-[12px] text-mute">{w.sub}</div>
          </Link>))}
      </div>
      <div className="mt-8 text-[11px] font-semibold tracking-[.08em] text-mute px-2">CASH ROOM</div>
      <nav className="mt-2 space-y-0.5">
        {NAV.map(([seg, label, icon]) => {
          const href = `/w/${ws}${seg ? "/" + seg : ""}`;
          const on = seg ? path.startsWith(href) : path === href;
          return <Link key={seg} href={href + q} className={`flex items-center gap-3 px-3 py-2 rounded-lg text-[15px] ${on ? "bg-brandbg text-brand font-semibold" : "text-ink/80 hover:bg-white/70"}`}>
            <Icon d={icon} />{label}</Link>;
        })}
      </nav>
      <div className="mt-auto text-[12px] text-mute leading-relaxed px-2">Built by Purvi Rathore (23B2163) for the RISA Labs Growth APM assignment. An independent case study, not affiliated with Mood Indigo or IIT Bombay.</div>
    </aside>
  );
}

export function MobileNav({ ws }: { ws: string }) {
  const path = usePathname(); const sp = useSearchParams(); const d = sp.get("d");
  return (<nav className="lg:hidden flex gap-1 overflow-x-auto px-4 pb-2">
    {NAV.map(([seg, label]) => { const href = `/w/${ws}${seg ? "/" + seg : ""}`; const on = seg ? path.startsWith(href) : path === href;
      return <Link key={seg} href={href + (d ? `?d=${d}` : "")} className={`px-3 py-1.5 rounded-lg text-[14px] whitespace-nowrap ${on ? "bg-brandbg text-brand font-semibold" : ""}`}>{label}</Link>; })}
  </nav>);
}

const addDays = (s: string, n: number) => { const t = new Date(s + "T00:00:00Z"); t.setUTCDate(t.getUTCDate() + n); return t.toISOString().slice(0, 10); };
const diff = (a: string, b: string) => Math.round((Date.parse(b) - Date.parse(a)) / 864e5);
const long = (s: string) => new Date(s + "T00:00:00Z").toLocaleDateString("en-GB", { weekday: "short", day: "numeric", month: "short", year: "numeric", timeZone: "UTC" });

export function TopBar({ min, max, day1, markers, ws, workspaces }: { min: string; max: string; day1: string; markers: { day: string; label: string }[]; ws: string; workspaces: { ws: string; label: string }[] }) {
  const router = useRouter(); const path = usePathname(); const sp = useSearchParams();
  let d = sp.get("d") ?? max; if (d < min) d = min; if (d > max) d = max;
  const go = (x: string) => { const p = new URLSearchParams(sp.toString()); if (x >= max) p.delete("d"); else p.set("d", x < min ? min : x); router.push(`${path}${p.size ? "?" + p : ""}`, { scroll: false }); };
  const n = diff(min, max), i = diff(min, d);
  const left = diff(d, day1);
  return (
    <header className="sticky top-0 z-20 bg-paper/95 backdrop-blur border-b border-line">
      <div className="flex flex-wrap items-center gap-x-5 gap-y-2 px-4 lg:px-9 py-3">
        <div className="lg:hidden w-full flex items-center justify-between"><Logo />
          <select value={ws} onChange={(e) => router.push(`/w/${e.target.value}`)} className="text-[13px] border border-line rounded-lg px-2 py-1 bg-white">
            {workspaces.map((w) => <option key={w.ws} value={w.ws}>{w.label}</option>)}</select></div>
        <div className="min-w-[150px]">
          <div className="text-[11px] font-semibold tracking-[.08em] text-mute">AS OF END OF DAY</div>
          <div className="text-[17px] font-semibold num">{long(d)}</div>
        </div>
        <button onClick={() => go(addDays(d, -1))} disabled={d <= min} className="w-8 h-8 grid place-items-center rounded-lg border border-line bg-white disabled:opacity-40" aria-label="Previous day">‹</button>
        <div className="relative flex-1 min-w-[180px] max-w-[420px]">
          <input type="range" className="slider w-full" min={0} max={n} value={i} onChange={(e) => go(addDays(min, Number(e.target.value)))} aria-label="As-of day"
            style={{ background: `linear-gradient(90deg, var(--color-brand) ${(i / Math.max(1, n)) * 100}%, #d9d7f3 ${(i / Math.max(1, n)) * 100}%)` }} />
          {markers.filter((m) => m.day > min && m.day <= max).map((m) => (
            <div key={m.day} title={`${m.label}: ${m.day}`} className="absolute top-[13px] w-px h-2 bg-mute" style={{ left: `${(diff(min, m.day) / Math.max(1, n)) * 100}%` }} />))}
        </div>
        <button onClick={() => go(addDays(d, 1))} disabled={d >= max} className="w-8 h-8 grid place-items-center rounded-lg border border-line bg-white disabled:opacity-40" aria-label="Next day">›</button>
        <span className="text-[13px] px-2.5 py-1 rounded-md bg-line/70 font-medium num">{left > 0 ? `${left} days to Day 1` : left === 0 ? "Day 1" : `${-left} days after Day 1`}</span>
        {markers.map((m) => <button key={m.day} onClick={() => go(m.day)} className="text-[13px] text-mute hover:text-ink">{m.label}</button>)}
        <button onClick={() => go(max)} className={`text-[13px] px-2 py-1 rounded-md ${d === max ? "bg-brandbg text-brand font-semibold" : "text-mute hover:text-ink"}`}>Latest</button>
        <button onClick={() => window.dispatchEvent(new Event("open-analyst"))} className="ml-auto flex items-center gap-2 bg-brand text-white rounded-xl px-4 py-2.5 text-[15px] font-semibold shadow-sm hover:bg-[#3730a3]">
          <svg viewBox="0 0 24 24" className="w-[18px] h-[18px]" fill="none" stroke="currentColor" strokeWidth="2"><path d="M4 5h16v11H9l-5 4z" /></svg>Ask the analyst</button>
      </div>
    </header>
  );
}
