// A small arithmetic evaluator for the analyst's calculator tool. No eval(): numbers,
// + - * / % ^, parentheses, and min/max/round/abs/sum/avg. Throws on anything else.
type Tok = { t: "n"; v: number } | { t: "op"; v: string } | { t: "(" } | { t: ")" } | { t: "," } | { t: "fn"; v: string };
const FNS: Record<string, (...a: number[]) => number> = {
  min: Math.min, max: Math.max, abs: Math.abs, sqrt: Math.sqrt,
  round: (x: number, dp = 0) => Math.round(x * 10 ** dp) / 10 ** dp,
  sum: (...a: number[]) => a.reduce((s, x) => s + x, 0),
  avg: (...a: number[]) => a.reduce((s, x) => s + x, 0) / Math.max(1, a.length),
};

function lex(s: string): Tok[] {
  const out: Tok[] = []; let i = 0;
  const src = s.replace(/₹/g, "").replace(/(\d),(?=\d{2}(\d|,|\b))/g, (m, d) => d).replace(/\s+/g, " ");
  while (i < src.length) {
    const c = src[i];
    if (c === " ") { i++; continue; }
    const m = src.slice(i).match(/^(\d+(\.\d+)?|\.\d+)(e[+-]?\d+)?/i);
    if (m) {
      let v = Number(m[0]); i += m[0].length;
      const suf = src.slice(i).match(/^\s*(cr|crore|l|lakh|lakhs|k)\b/i);
      if (suf) { const u = suf[1].toLowerCase(); v *= u.startsWith("cr") ? 1e7 : u.startsWith("l") ? 1e5 : 1e3; i += suf[0].length; }
      out.push({ t: "n", v }); continue;
    }
    const w = src.slice(i).match(/^[a-z]+/i);
    if (w) { const n = w[0].toLowerCase(); if (!FNS[n]) throw new Error(`Unknown function "${w[0]}"`); out.push({ t: "fn", v: n }); i += w[0].length; continue; }
    if ("+-*/%^".includes(c)) { out.push({ t: "op", v: c }); i++; continue; }
    if (c === "(") { out.push({ t: "(" }); i++; continue; }
    if (c === ")") { out.push({ t: ")" }); i++; continue; }
    if (c === ",") { out.push({ t: "," }); i++; continue; }
    throw new Error(`Unexpected character "${c}"`);
  }
  return out;
}

export function calculate(expr: string): number {
  const toks = lex(expr); let p = 0;
  const peek = () => toks[p]; const take = () => toks[p++];
  function primary(): number {
    const t = take();
    if (!t) throw new Error("Incomplete expression");
    if (t.t === "n") return t.v;
    if (t.t === "op" && t.v === "-") return -primary();
    if (t.t === "op" && t.v === "+") return primary();
    if (t.t === "(") { const v = add(); if (take()?.t !== ")") throw new Error("Missing )"); return v; }
    if (t.t === "fn") {
      if (take()?.t !== "(") throw new Error(`${t.v} needs (`);
      const args: number[] = [];
      if (peek()?.t !== ")") { args.push(add()); while (peek()?.t === ",") { take(); args.push(add()); } }
      if (take()?.t !== ")") throw new Error("Missing )");
      return FNS[t.v](...args);
    }
    throw new Error("Unexpected token");
  }
  function pow(): number { let v = primary(); while (peek()?.t === "op" && (peek() as any).v === "^") { take(); v = v ** primary(); } return v; }
  function mul(): number { let v = pow(); while (peek()?.t === "op" && "*/%".includes((peek() as any).v)) { const o = (take() as any).v; const r = pow(); if (o === "/" && r === 0) throw new Error("Division by zero"); v = o === "*" ? v * r : o === "/" ? v / r : v % r; } return v; }
  function add(): number { let v = mul(); while (peek()?.t === "op" && "+-".includes((peek() as any).v)) { const o = (take() as any).v; const r = mul(); v = o === "+" ? v + r : v - r; } return v; }
  const v = add();
  if (p !== toks.length) throw new Error("Unexpected trailing input");
  if (!Number.isFinite(v)) throw new Error("Result is not a finite number");
  return v;
}
