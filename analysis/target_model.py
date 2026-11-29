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
BETS = [  # (id, name, change, effort person-weeks, confidence, cash cost INR [A])
    # B1 cost: alumni/agency meet-ups in Mumbai + Bengaluru Rs 1.5L, 10% referral fee on ~Rs 30L agency-sourced cash Rs 3L
    ("B1", "Warm desk first: renewals, alumni and agency intros; cold spray stopped",
     dict(sell=0.75, price=0.90, curve_shift=1), 10, 0.7, 450_000),
    # B2 cost: none in cash; process + one owner
    ("B2", "Collections desk: vendor pack at proposal, weekly AP follow-up",
     dict(invoice_lag=2, slip_factor=0.4), 4, 0.7, 0),
    # B3 cost: none in cash; the pay-by-date bonus is unsold digital inventory (extra posts, stage mentions)
    ("B3", "Advance clause: 50% on signature, pay-by-date deliverable bonus",
     dict(advance=True), 2, 0.6, 0),
    # B4 cost: payment-gateway fee ~2% of Rs 18L + Rs 50k promotion to D2C/startup lists
    ("B4", "Self-serve packs for D2C and startups, paid upfront by link",
     dict(self_serve=0.60), 3, 0.5, 86_000),
    ("B5", "Barter top-ups: ask media/food partners for a cash component",
     dict(barter_conv=0.25), 2, 0.4, 0),
]
CAPACITY_PW = 36   # A: 6 people x 16 weeks = 96 person-weeks; ~60 go to selling and servicing deals already in play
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
    import itertools
    def value(ids):
        q = copy.deepcopy(STATUS_QUO)
        for bid, _, change, *_ in BETS:
            if bid in ids: q.update(change)
        return evaluate(q)["cash_by_day1"]
    ids = [b[0] for b in BETS]
    perms = list(itertools.permutations(ids))
    shap = {i: 0.0 for i in ids}
    for order in perms:          # Shapley value: average marginal gain over all 120 switch-on orders,
        on = set(); prev = value(on)   # so no bet gets credit just for being switched on first or last
        for i in order:
            on.add(i); v = value(on); shap[i] += (v - prev) / len(perms); prev = v
    for bid, name, change, effort, conf, cost in BETS:
        gain = shap[bid]; net = gain - cost
        out["waterfall"].append(dict(id=bid, name=name, gain=round(gain), cost=cost, net=round(net), effort_pw=effort,
                                     confidence=conf, risked=round(net * conf),             # rank key
                                     per_pw=round(net * conf / effort / 1e5, 2)))           # Rs lakh risked per person-week
    out["rank"] = [w["id"] for w in sorted(out["waterfall"], key=lambda w: -w["risked"])]
    out["effort_total_pw"] = sum(b[3] for b in BETS); out["capacity_pw"] = CAPACITY_PW
    p = copy.deepcopy(STATUS_QUO)
    for bid, name, change, *_ in BETS: p.update(change)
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
    core_banked = out["base"]["core_list"] * p["sell"] * p["price"] * p["cash_share"] * out["base"]["collectible_core"]
    out["sensitivity"] = {   # base case, one input moved at a time
        "core list prices -25% / +25%": [round(b - 0.25 * core_banked), round(b + 0.25 * core_banked)],
        "sell-through 65% / 85%": [with_(sell=0.65), with_(sell=0.85)],
        "signatures 1 week later / earlier": [with_(curve_shift=p["curve_shift"] - 1), with_(curve_shift=p["curve_shift"] + 1)],
    }
    saved = copy.deepcopy(SEGMENTS)
    for k, v in SEGMENTS.items(): SEGMENTS[k] = (v[0], v[1], v[2], v[3] / 2)
    out["sensitivity"]["advance uptake halved"] = evaluate(p)["cash_by_day1"]
    SEGMENTS.update(saved)
    # Plan funnel for the core inventory (warm channels only). Rates A, anchored on CampusFest warm
    # channels (D: 39 of 44 brands replied = 89%; 25 of 39 conversations became proposals = 64%; 24 of 25 signed = 96%)
    # and haircut hard because Mood Indigo tickets are 5-80x CampusFest's Rs 93k average deal.
    FUNNEL_RATES = dict(conversation=0.80, proposal=0.55, signed=0.50)
    core_deals = round(sum(u for _, u, _ in CORE_INVENTORY) * p["sell"])
    proposals = core_deals / FUNNEL_RATES["signed"]
    conversations = proposals / FUNNEL_RATES["proposal"]
    prospects = conversations / FUNNEL_RATES["conversation"]
    signed_core = out["base"]["core_list"] * p["sell"] * p["price"]
    out["funnel"] = dict(rates=FUNNEL_RATES, warm_prospects=round(prospects), conversations=round(conversations),
                         proposals=round(proposals), signed_core=core_deals,
                         self_serve_packs=round(SELF_SERVE[1] * p["self_serve"]),
                         barter_topups=round(BARTER_PARTNERS * p["barter_conv"]),
                         avg_core_deal=round(signed_core / core_deals),
                         signed_core_value=round(signed_core),
                         cash_signed_core=round(signed_core * p["cash_share"]),
                         banked_core=round(signed_core * p["cash_share"] * out["base"]["collectible_core"]))
    # Reality check: MI corporate sponsorship "more than Rs 1 crore" (DNA India, updated 2013) grown 8-10% a year
    out["reality_check"] = dict(anchor_cr=1.0, years=13, low_cr=round(1.08 ** 13, 2), high_cr=round(1.10 ** 13, 2),
                                base_signed_cr=round(out["base"]["signed"] / 1e7, 2))
    return out


if __name__ == "__main__":
    r = run()
    L = lambda x: f"Rs {x/1e7:.2f} Cr"
    for k in ["status_quo", "base", "stretch"]:
        v = r[k]; print(f"{k:11s} signed {L(v['signed'])} cash-signed {L(v['cash_signed'])} by-Day-1 {L(v['cash_by_day1'])} collectible(core) {v['collectible_core']} units {v['units']}")
    print("core list ceiling", L(r["base"]["core_list"]), "+ self-serve", L(SELF_SERVE[1] * SELF_SERVE[2]))
    for w in r["waterfall"]: print(w["id"], f"+{w['gain']/1e5:.1f} L", f"net {w['net']/1e5:.1f} L", "alone", f"{r['alone'][w['id']]/1e5:.1f} L", f"risked {w['risked']/1e5:.1f} L", "per pw", w["per_pw"], w["name"])
    print("rank", r["rank"], "effort", r["effort_total_pw"], "of", r["capacity_pw"], "pw")
    print("funnel", r["funnel"]); print("reality", r["reality_check"])
    print("sign-by", r["sign_by"])
    print("sensitivity", {k: ([L(x) for x in v] if isinstance(v, list) else L(v)) for k, v in r["sensitivity"].items()})
    import os; json.dump(r, open(os.path.join(os.path.dirname(os.path.abspath(__file__)), "target_model.json"), "w"), indent=1, default=str)
