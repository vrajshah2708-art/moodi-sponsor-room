import { Suspense } from "react";
import { WORKSPACES, eventInfo, getDb, q } from "@/lib/data";
import { Sidebar, TopBar, MobileNav } from "@/components/Shell";
import { Analyst } from "@/components/Analyst";

export const dynamic = "force-dynamic";

export default async function WsLayout({ children, params }: { children: React.ReactNode; params: Promise<{ ws: string }> }) {
  const { ws } = await params;
  await getDb();
  const ev = await eventInfo(ws);
  const targets = await q(`select effective_at::date::text d, target_version from src_targets where ws=$1 order by effective_at`, [ws]);
  const markers = targets.slice(1).map((t: any) => ({ day: t.d, label: "Goal revised" }));
  const wss = WORKSPACES.map((w) => ({ ws: w.ws, label: w.short, sub: w.sub }));
  return (
    <div className="min-h-screen">
      <Suspense><Sidebar ws={ws} workspaces={wss} /></Suspense>
      <div className="lg:pl-[248px]">
        <Suspense><TopBar ws={ws} workspaces={wss} min={ev.history_start} max={ev.history_end} day1={ev.event_starts_at.slice(0, 10)} markers={markers} /></Suspense>
        <Suspense><MobileNav ws={ws} /></Suspense>
        <main className="px-4 lg:px-9 pb-24 max-w-[1440px]">{children}</main>
      </div>
      <Suspense><Analyst ws={ws} /></Suspense>
    </div>
  );
}
