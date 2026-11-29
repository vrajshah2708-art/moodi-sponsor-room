import Link from "next/link";
import { Suspense } from "react";
import { WORKSPACES, eventInfo, getDb, wsInfo } from "@/lib/data";
import { Nav } from "@/components/Nav";
import { AsOfServer } from "@/components/AsOfServer";
import { Analyst } from "@/components/Analyst";

export const dynamic = "force-dynamic";

export default async function WsLayout({ children, params }: { children: React.ReactNode; params: Promise<{ ws: string }> }) {
  const { ws } = await params;
  await getDb();
  const info = wsInfo(ws);
  const ev = await eventInfo(ws);
  return (
    <div className="min-h-screen">
      <header className="border-b border-line bg-paper/95 sticky top-0 z-20 backdrop-blur">
        <div className="max-w-[1200px] mx-auto px-4 py-3 flex flex-wrap items-center gap-x-6 gap-y-2">
          <Link href="/" className="font-semibold text-[15px]">Sponsor Cash Room</Link>
          <div className="flex gap-1 text-[13px]">
            {WORKSPACES.map((w) => (
              <Link key={w.ws} href={`/w/${w.ws}`} className={`px-2 py-1 rounded border ${w.ws === ws ? "border-ink bg-white" : "border-line text-mute"}`}>
                {w.label}{w.kind === "simulated" ? " · simulated" : ""}
              </Link>))}
          </div>
          <div className="ml-auto"><Suspense><AsOfServer ws={ws} min={ev.history_start} max={ev.history_end} /></Suspense></div>
        </div>
        <div className="max-w-[1200px] mx-auto px-4 pb-2"><Suspense><Nav ws={ws} /></Suspense></div>
      </header>
      {info.kind === "simulated" && (
        <div className="max-w-[1200px] mx-auto px-4 mt-3 text-[12px] text-mute">
          Simulated season: fictional brands and deals, built on the assumptions listed on the Data page. Switch to <Link className="underline" href="/w/campusfest-2025">CampusFest 2025</Link> for the supplied dataset.
        </div>)}
      <main className="max-w-[1200px] mx-auto px-4 pb-24">{children}</main>
      <Analyst ws={ws} />
    </div>
  );
}
