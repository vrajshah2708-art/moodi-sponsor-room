"use client";
import { useSearchParams } from "next/navigation";
import { AsOf } from "./AsOf";
export function AsOfServer({ min, max }: { ws: string; min: string; max: string }) {
  const sp = useSearchParams();
  let d = sp.get("d") ?? max;
  if (d < min) d = min; if (d > max) d = max;
  return <AsOf value={d} min={min} max={max} />;
}
