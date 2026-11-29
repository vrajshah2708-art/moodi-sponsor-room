export function inr(x: number | null | undefined, opts: { exact?: boolean } = {}) {
  if (x === null || x === undefined || Number.isNaN(Number(x))) return "—";
  const v = Number(x);
  if (opts.exact) return "₹" + v.toLocaleString("en-IN");
  const a = Math.abs(v), s = v < 0 ? "−" : "";
  if (a >= 1e7) return `${s}₹${(a / 1e7).toFixed(2)} Cr`;
  if (a >= 1e5) return `${s}₹${(a / 1e5).toFixed(1)} L`;
  return `${s}₹${a.toLocaleString("en-IN")}`;
}
export const pct = (x: number | null | undefined, dp = 0) => (x === null || x === undefined ? "—" : `${(Number(x) * 100).toFixed(dp)}%`);
export const num = (x: number | null | undefined) => (x === null || x === undefined ? "—" : Number(x).toLocaleString("en-IN"));
export function day(s: string | null | undefined) {
  if (!s) return "—";
  const d = new Date(s.slice(0, 10) + "T00:00:00Z");
  return d.toLocaleDateString("en-IN", { day: "numeric", month: "short", year: "numeric", timeZone: "UTC" });
}
export const stage = (s: string) => s.replaceAll("_", " ");
