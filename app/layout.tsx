import "./globals.css";
import type { Metadata } from "next";
export const metadata: Metadata = {
  title: "Mood Indigo Sponsor Cash Room",
  description: "Sponsorship pipeline, receivables and Day-1 cash forecast with an analyst that shows its evidence.",
};
export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (<html lang="en"><body className="min-h-screen antialiased">{children}</body></html>);
}
