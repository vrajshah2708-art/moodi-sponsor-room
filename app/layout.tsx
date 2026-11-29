import "@fontsource-variable/inter";
import "./globals.css";
import type { Metadata } from "next";
export const metadata: Metadata = {
  title: "Banked · Sponsor cash room for Mood Indigo 2026",
  description: "Sponsorship pipeline, invoices and a Day-1 cash forecast, with scale/change/stop rules, a task board and an analyst that shows its evidence.",
};
export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (<html lang="en"><body className="min-h-screen antialiased">{children}</body></html>);
}
