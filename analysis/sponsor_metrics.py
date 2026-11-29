"""Reference metric layer for the sponsor dataset (independent of the app code).

Rules (from the dataset's own read-me):
- A selected date means end of that day in Asia/Kolkata; nothing later leaks in.
- Identical rows repeated with the same stable ID are import retries: count once.
- History tables are full-state versions: use the latest version effective on or before the cutoff.
- Outreach attempts, contacts, responding brands, qualified brands and confirmed partnerships are
  different populations. Confirmed value is a reported amount, not cash received.
"""
import pandas as pd

WARM = {"Warm Partner Introductions", "Creator Network Referrals", "Partner Interest Form"}
OPEN_STAGES = ["prospecting", "contacted", "proposal_sent", "negotiating"]


def load(path="data/campusfest_2025_sponsor.xlsx"):
    r = lambda s: pd.read_excel(path, sheet_name=s)
    d = {
        "event": r("Event"), "targets": r("Targets"), "brands": r("Brands"),
        "contacts": r("Sponsor contacts"), "campaigns": r("Sponsor campaigns"),
        "interactions": r("Sponsor interactions").drop_duplicates("interaction_id"),
        "qual": r("Brand qualification").drop_duplicates("history_id"),
        "opps": r("Partner opportunities"),
        "opp_hist": r("Opportunity history").drop_duplicates("history_id"),
        "activations": r("Sponsor activations"),
    }
    return d


def cutoff(date_str):
    """End of the selected day, IST (timestamps in the file are naive IST)."""
    return pd.Timestamp(date_str) + pd.Timedelta(hours=23, minutes=59, seconds=59)


def latest(df, key, ts, t):
    x = df[df[ts] <= t].sort_values([ts, df.columns[df.columns.str.endswith("history_id")][0]])
    return x.groupby(key).tail(1)


def snapshot(d, date_str):
    t = cutoff(date_str)
    s = {}
    s["t"] = t
    s["target"] = d["targets"][d["targets"].effective_at <= t].sort_values("effective_at").tail(1)
    s["brands"] = d["brands"][d["brands"].created_at <= t]
    s["interactions"] = d["interactions"][d["interactions"].occurred_at <= t]
    s["qual"] = latest(d["qual"], "brand_id", "effective_at", t)
    opps = d["opps"][d["opps"].created_at <= t]
    oh = latest(d["opp_hist"], "opportunity_id", "effective_at", t)
    oh = oh[oh.opportunity_id.isin(opps.opportunity_id)]
    oh = oh.merge(opps[["opportunity_id", "originating_campaign_name", "support_type", "created_at"]], on="opportunity_id")
    oh["warm"] = oh.originating_campaign_name.isin(WARM)
    oh["days_in_stage"] = (t - oh.effective_at).dt.days
    s["opps"] = oh
    return s


def headline(s):
    o = s["opps"]
    won = o[o.stage == "partner_confirmed"]
    openo = o[o.stage.isin(OPEN_STAGES)]
    tg = s["target"].iloc[0] if len(s["target"]) else None
    return {
        "as_of": s["t"].date().isoformat(),
        "target_version": None if tg is None else tg.target_version,
        "qualified_brands": int((s["qual"].qualification_status == "qualified").sum()),
        "qualified_goal": None if tg is None else int(tg.qualified_brands_goal),
        "confirmed_partnerships": int(len(won)),
        "confirmed_goal": None if tg is None else int(tg.confirmed_partnerships_goal),
        "confirmed_value": int(won.confirmed_value_inr.sum()),
        "confirmed_cash_value": int(won[won.support_type == "cash"].confirmed_value_inr.sum()),
        "confirmed_inkind_value": int(won[won.support_type == "in_kind"].confirmed_value_inr.sum()),
        "open_opps": int(len(openo)),
        "open_proposed_value": int(openo.proposed_value_inr.sum()),
        "open_stale_14d": int((openo.days_in_stage > 14).sum()),
        "open_stale_value_14d": int(openo[openo.days_in_stage > 14].proposed_value_inr.sum()),
    }


def by_campaign(s):
    it = s["interactions"]; o = s["opps"]; q = s["qual"]
    g = it.groupby("campaign_name")
    df = pd.DataFrame({
        "attempts": g.attempt_id.nunique(),
        "brands_touched": g.brand_id.nunique(),
        "brands_replied": it[it.event_type == "replied"].groupby("campaign_name").brand_id.nunique(),
        "brands_positive": it[it.outcome == "positive"].groupby("campaign_name").brand_id.nunique(),
        "brands_met": it[it.event_type == "meeting_held"].groupby("campaign_name").brand_id.nunique(),
        "opt_outs": it[it.event_type == "opt_out"].groupby("campaign_name").brand_id.nunique(),
    })
    df["qualified"] = q[q.qualification_status == "qualified"].groupby("source_campaign_name").brand_id.nunique()
    df["opps"] = o.groupby("originating_campaign_name").opportunity_id.nunique()
    df["won"] = o[o.stage == "partner_confirmed"].groupby("originating_campaign_name").opportunity_id.nunique()
    df["lost"] = o[o.stage.isin(["lost", "withdrawn"])].groupby("originating_campaign_name").opportunity_id.nunique()
    df["won_value"] = o[o.stage == "partner_confirmed"].groupby("originating_campaign_name").confirmed_value_inr.sum()
    df["open_value"] = o[o.stage.isin(OPEN_STAGES)].groupby("originating_campaign_name").proposed_value_inr.sum()
    return df.fillna(0).astype(int)


def cash_before_day1(d, terms_days, event="2025-04-12"):
    """Cash deals still standing, collectible before Day 1 if the sponsor pays `terms_days` after confirmation."""
    ev = pd.Timestamp(event)
    s = snapshot(d, "2025-04-20")
    w = s["opps"]
    w = w[(w.stage == "partner_confirmed") & (w.support_type == "cash")]
    oh = d["opp_hist"]
    first_conf = oh[oh.stage == "partner_confirmed"].groupby("opportunity_id").effective_at.min()
    w = w.assign(confirmed_at=w.opportunity_id.map(first_conf))
    w = w.assign(paid_by=w.confirmed_at + pd.Timedelta(days=terms_days))
    ok = w[w.paid_by < ev]
    return int(ok.confirmed_value_inr.sum()), int(w.confirmed_value_inr.sum())


if __name__ == "__main__":
    import json
    d = load()
    for day in ["2025-02-15", "2025-02-28", "2025-03-15", "2025-03-31", "2025-04-11", "2025-04-20"]:
        print(json.dumps(headline(snapshot(d, day))))
    print(by_campaign(snapshot(d, "2025-04-20")))
    for t in [0, 15, 30, 45, 60]:
        print("terms", t, cash_before_day1(d, t))
