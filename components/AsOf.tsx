"use client";
import { usePathname, useRouter, useSearchParams } from "next/navigation";

export function AsOf({ value, min, max }: { value: string; min: string; max: string }) {
  const router = useRouter(); const path = usePathname(); const sp = useSearchParams();
  const go = (d: string) => { const p = new URLSearchParams(sp.toString()); if (d === max) p.delete("d"); else p.set("d", d); router.push(`${path}${p.size ? "?" + p : ""}`); };
  const shift = (n: number) => { const t = new Date(value + "T00:00:00Z"); t.setUTCDate(t.getUTCDate() + n); const s = t.toISOString().slice(0, 10); if (s >= min && s <= max) go(s); };
  return (
    <div className="flex items-center gap-1 text-[13px]">
      <span className="text-mute mr-1">Data as of</span>
      <button onClick={() => shift(-7)} className="px-2 py-1 rounded border border-line bg-white" title="One week back">−7d</button>
      <input type="date" value={value} min={min} max={max} onChange={(e) => e.target.value && go(e.target.value)}
        className="num px-2 py-1 rounded border border-line bg-white" aria-label="Data as of" />
      <button onClick={() => shift(7)} className="px-2 py-1 rounded border border-line bg-white" title="One week forward">+7d</button>
      {value !== max && <button onClick={() => go(max)} className="px-2 py-1 rounded border border-line bg-white">Latest</button>}
    </div>
  );
}
