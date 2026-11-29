"use client";
import Link from "next/link";
import { usePathname, useSearchParams } from "next/navigation";
const TABS = [
  ["", "Cash room"], ["pipeline", "Pipeline"], ["cash", "Receivables"], ["inventory", "Inventory"],
  ["decide", "Decide"], ["execute", "Execute"], ["data", "Data"], ["evals", "Evals"],
] as const;
export function Nav({ ws }: { ws: string }) {
  const path = usePathname(); const sp = useSearchParams(); const d = sp.get("d");
  return (
    <nav className="flex gap-1 overflow-x-auto text-[14px]">
      {TABS.map(([seg, label]) => {
        const href = `/w/${ws}${seg ? "/" + seg : ""}`;
        const on = seg ? path.startsWith(href) : path === href;
        return <Link key={seg} href={href + (d ? `?d=${d}` : "")}
          className={`px-3 py-1.5 rounded-md whitespace-nowrap ${on ? "bg-ink text-paper" : "hover:bg-line/60"}`}>{label}</Link>;
      })}
    </nav>
  );
}
