import { describe, it, expect } from "vitest";
import { calculate } from "../lib/calc";
describe("calculator", () => {
  it("does arithmetic with precedence", () => expect(calculate("2 + 3 * 4")).toBe(14));
  it("handles lakh/crore suffixes", () => expect(calculate("1.5 cr - 20 L")).toBe(13_000_000));
  it("handles Indian thousands separators", () => expect(calculate("1,20,000 * 2")).toBe(240000));
  it("keeps function arguments apart", () => expect(calculate("max(1, 200)")).toBe(200));
  it("rounds", () => expect(calculate("round(10/3, 2)")).toBe(3.33));
  it("refuses code", () => expect(() => calculate("process.exit()")).toThrow());
  it("refuses division by zero", () => expect(() => calculate("5/0")).toThrow());
});
