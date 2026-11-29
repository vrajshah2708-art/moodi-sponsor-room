"""Slide 1 + Slide 2 model: sponsorship CASH in Mood Indigo's account before Day 1 (21 Dec 2026).

Tags: S = sourced, D = derived from the supplied CampusFest dataset, A = assumption (reason given).
Every number on slides 1-2 comes out of this file. The bets are switched on one at a time, so the
waterfall from "status quo" to "base" is each bet's incremental cash, computed, not guessed.
"""
import json, copy
from datetime import date, timedelta

DAY1 = date(2026, 12, 21)        # S: MI 2026 = 21-24 Dec (MI Instagram via Mridul README) [verify]
CUTOFF = DAY1 - timedelta(days=1)
SEASON_WEEKS = 16                # A: desk opens 1 Sep (after summer); 16 weeks to Day 1

# Gate 1 -- inventory ceiling. Structure S (MI 2025 sponsor page: 1 title, 1 associate title,
# 10 night/show title or co-title slots, ~15 category partners, ~11 partners, ~40 media/food/barter;
# 2026 adds a 4th day). Prices A: no public rate card; peer titles "Rs 10-50 lakh" (weak),
# Techfest total Rs 1.58 Cr in 2014 (dated). FIRST INPUT TO REPLACE with MI's 2025 rate card.
CORE_INVENTORY = [
    ("Title sponsor", 1, 7_500_000), ("Associate title", 1, 3_500_000),
    ("Night title (5 nights)", 5, 1_500_000), ("Night co-title", 6, 600_000),
    ("Show title", 5, 500_000), ("Category partner", 15, 600_000), ("Associate partner", 11, 250_000),
]
SELF_SERVE = ("Self-serve pack (new)", 40, 75_000)   # bet 4: stall / sampling / digital, paid upfront
BARTER_PARTNERS = 40                                  # S: ~40 media/food partners on the 2025 page

# Segments by who pays and how fast. Share of signed value A (MI 2025 sponsor categories S);
# terms A anchored on Atradius India (large firms ~47 days invoice-to-cash) and MSMED 45-day cap.
SEGMENTS = {           # value share, terms days, slippage days, share that accepts a 50% advance
    "PSU & banks":                 (0.22, 60, 15, 0.10),
    "FMCG & beverage":             (0.20, 45, 10, 0.30),
    "Fintech & consumer internet": (0.28, 30,  5, 0.60),
    "D2C & apparel":               (0.18, 21,  3, 0.80),
    "Education & careers":         (0.12, 30,  5, 0.50),
}
# Share of signed value by weeks before Day 1. D: CampusFest median signature ~5 weeks out.
SIGN_CURVE = {12: 0.05, 10: 0.10, 8: 0.15, 7: 0.12, 6: 0.14, 5: 0.14, 4: 0.12, 3: 0.10, 2: 0.08}

STATUS_QUO = dict(sell=0.65, price=0.85, cash_share=0.93, curve_shift=0, advance=False,
                  invoice_lag=7, slip_factor=1.0, self_serve=0.0, barter_conv=0.0)
BETS = [  # (id, name, change, effort person-weeks, confidence)
    ("B1", "Warm desk first: renewals, alumni and agency intros; cold spray stopped",
     dict(sell=0.75, price=0.90, curve_shift=1), 10, 0.7),
    ("B2", "Advance clause: 50% on signature, pay-by-date deliverable bonus",
     dict(advance=True), 2, 0.6),
    ("B3", "Collections desk: vendor pack at proposal, weekly AP follow-up",
     dict(invoice_lag=2, slip_factor=0.4), 4, 0.7),
    ("B4", "Self-serve packs for D2C and startups, paid upfront by link",
     dict(self_serve=0.60), 3, 0.5),
    ("B5", "Barter top-ups: ask media/food partners for a cash component",
     dict(barter_conv=0.25), 2, 0.4),
]
STRETCH = dict(sell=0.85, price=0.95, cash_share=0.97, curve_shift=2, advance=True, invoice_lag=2,
               slip_factor=0.3, self_serve=0.85, barter_conv=0.40)
BARTER_TOPUP = 60_000            # A: cash ask per converted barter partner


def paid_share(days_left, lag):
    """Payment lands uniformly between 0.5x and 1.5x the expected lag (A). Share paid by cutoff."""
    if lag <= 0:
        return 1.0 if days_left >= 0 else 0.0
    lo, hi = 0.5 * lag, 1.5 * lag
    if days_left <= lo: return 0.0
    if days_left >= hi: return 1.0
    return (days_left - lo) / (hi - lo)


def collectible(p):
    """Share of signed core value received by 20 Dec, given the plan settings p."""
    tot = 0.0
    for seg, (share, terms, slip, adv) in SEGMENTS.items():
        lag = p["invoice_lag"] + terms + slip * p["slip_factor"]
        for w, s in SIGN_CURVE.items():
            days = (w + p["curve_shift"]) * 7 - 1
            normal = paid_share(days, lag)
            if p["advance"]:
                fast = paid_share(days, p["invoice_lag"] + 7 + slip * p["slip_factor"] * 0.5)
                v = adv * (0.5 * fast + 0.5 * normal) + (1 - adv) * normal
            else:
                v = normal
            tot += share * s * v
    return tot


def evaluate(p):
    core_list = sum(u * x for _, u, x in CORE_INVENTORY)
    signed_core = core_list * p["sell"] * p["price"]
    cash_signed_core = signed_core * p["cash_share"]
    coll = collectible(p)
    ss = SELF_SERVE[1] * SELF_SERVE[2] * p["self_serve"]          # paid upfront -> all collected
    bt = BARTER_PARTNERS * p["barter_conv"] * BARTER_TOPUP * 0.8  # A: 80% paid before Day 1
    return dict(
        core_list=core_list, signed=round(signed_core + ss + bt / 0.8),
        cash_signed=round(cash_signed_core + ss + bt / 0.8),
        cash_by_day1=round(cash_signed_core * coll + ss + bt),
        collectible_core=round(coll, 3),
        units=round(sum(u for _, u, _ in CORE_INVENTORY) * p["sell"] + SELF_SERVE[1] * p["self_serve"]),
    )


def run():
    out = {"status_quo": evaluate(STATUS_QUO), "waterfall": []}
    p = copy.deepcopy(STATUS_QUO); prev = out["status_quo"]["cash_by_day1"]
    for bid, name, change, effort, conf in BETS:
        p.update(change)
        r = evaluate(p)
        gain = r["cash_by_day1"] - prev
        out["waterfall"].append(dict(id=bid, name=name, gain=round(gain), effort_pw=effort, confidence=conf,
                                     score=round(gain * conf / effort / 1e5, 2)))   # Rs lakh per person-week, risked
        prev = r["cash_by_day1"]
    out["base"] = evaluate(p)
    out["base_params"] = p
    out["stretch"] = evaluate(STRETCH)
    # one-at-a-time: each bet alone on top of the status quo (for overlap check)
    out["alone"] = {}
    for bid, name, change, *_ in BETS:
        q = copy.deepcopy(STATUS_QUO); q.update(change)
        out["alone"][bid] = round(evaluate(q)["cash_by_day1"] - out["status_quo"]["cash_by_day1"])
    # sign-by date for full payment before 20 Dec on base settings (expected lag)
    out["sign_by"] = {s: str(CUTOFF - timedelta(days=round(p["invoice_lag"] + t + sl * p["slip_factor"])))
                      for s, (_, t, sl, _) in SEGMENTS.items()}
    b = out["base"]["cash_by_day1"]
    def with_(**kw):
        q = copy.deepcopy(p); q.update(kw); return evaluate(q)["cash_by_day1"]
    out["sensitivity"] = {
        "list prices -25% / +25%": [round(b - 0.25 * (b - with_(self_serve=0, barter_conv=0) * 0) * 0 - 0.25 * out["base"]["core_list"] * p["sell"] * p["price"] * p["cash_share"] * out["base"]["collectible_core"]),
                                     round(b + 0.25 * out["base"]["core_list"] * p["sell"] * p["price"] * p["cash_share"] * out["base"]["collectible_core"])],
        "sell-through 65% / 85%": [with_(sell=0.65), with_(sell=0.85)],
        "signatures 1 week later / earlier": [with_(curve_shift=p["curve_shift"] - 1), with_(curve_shift=p["curve_shift"] + 1)],
        "advance uptake halved": None,
    }
    saved = copy.deepcopy(SEGMENTS)
    for k, v in SEGMENTS.items(): SEGMENTS[k] = (v[0], v[1], v[2], v[3] / 2)
    out["sensitivity"]["advance uptake halved"] = evaluate(p)["cash_by_day1"]
    SEGMENTS.update(saved)
    return out


if __name__ == "__main__":
    r = run()
    L = lambda x: f"Rs {x/1e7:.2f} Cr"
    for k in ["status_quo", "base", "stretch"]:
        v = r[k]; print(f"{k:11s} signed {L(v['signed'])} cash-signed {L(v['cash_signed'])} by-Day-1 {L(v['cash_by_day1'])} collectible(core) {v['collectible_core']} units {v['units']}")
    print("core list ceiling", L(r["base"]["core_list"]), "+ self-serve", L(SELF_SERVE[1] * SELF_SERVE[2]))
    for w in r["waterfall"]: print(w["id"], f"+{w['gain']/1e5:.1f} L", "alone", f"{r['alone'][w['id']]/1e5:.1f} L", "score", w["score"], w["name"])
    print("sign-by", r["sign_by"])
    print("sensitivity", {k: ([L(x) for x in v] if isinstance(v, list) else L(v)) for k, v in r["sensitivity"].items()})
    json.dump(r, open("analysis/target_model.json", "w"), indent=1, default=str)
