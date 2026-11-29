"""Simulated Mood Indigo 2026 sponsorship season (1 Sep -> today, 29 Nov 2026).

Same sheets and columns as the supplied sponsor dataset, plus three extension sheets
(Inventory, Invoices, Payments) and a few extension columns. Brands, people and deals are
FICTIONAL. Parameters come from analysis/target_model.py so the simulated season and the
slides share one set of assumptions. Deterministic (seeded).
"""
import random, json, itertools
from datetime import datetime, timedelta, date
import pandas as pd

random.seed(2026)
TODAY = datetime(2026, 11, 29, 23, 59, 59)
SEASON_START = datetime(2026, 9, 1, 9, 0)
DAY1 = datetime(2026, 12, 21, 10, 0)
ADVANCE_FROM = datetime(2026, 10, 1)       # bet B2 launched
DESK_FROM = datetime(2026, 10, 15)         # bet B3 launched
SELF_SERVE_FROM = datetime(2026, 11, 1)    # bet B4 launched
COLD_STOP = datetime(2026, 10, 9)          # stop rule fired on cold email (see Decide page)

TEAM = [("T01", "Aanya Mehta"), ("T02", "Dev Malhotra"), ("T03", "Ira Banerjee"),
        ("T04", "Rohan Iyer"), ("T05", "Sana Qureshi"), ("T06", "Tanvi Shah")]
TEAMD = dict(TEAM)

SEG = {  # name: (terms, slip days, advance acceptance, industry label)
    "PSU & banks": (60, 15, 0.10, "Banking & PSU"),
    "FMCG & beverage": (45, 10, 0.30, "Food & beverage"),
    "Fintech & consumer internet": (30, 5, 0.60, "Fintech & internet"),
    "D2C & apparel": (21, 3, 0.80, "Consumer brands"),
    "Education & careers": (30, 5, 0.50, "Education"),
    "Media & food partners": (0, 0, 0.0, "Media & food"),
}

CAMPAIGNS = [
    # id, name, channel, objective, audience, owner, start, end, brands, segment weights, funnel probs
    ("SC01", "Renewal Desk: 2025 Partners", "renewal", "Renew 2025 cash partners early, at 2026 prices",
     "Brands that paid cash at Mood Indigo 2025", "T05", SEASON_START, DAY1, 32,
     {"PSU & banks": 7, "FMCG & beverage": 6, "Fintech & consumer internet": 9, "D2C & apparel": 6, "Education & careers": 4},
     dict(conv=0.88, qual=0.80, opp=0.78, win=0.78)),
    ("SC02", "Alumni Intro Network", "introduction", "Turn IITB alumni at brands into warm introductions",
     "Brands where an alumnus in marketing or leadership agreed to introduce", "T01", datetime(2026, 9, 8, 9), DAY1, 38,
     {"PSU & banks": 6, "FMCG & beverage": 8, "Fintech & consumer internet": 14, "D2C & apparel": 4, "Education & careers": 6},
     dict(conv=0.70, qual=0.58, opp=0.55, win=0.62)),
    ("SC03", "Agency & Creator Referrals", "introduction", "Brands referred by media agencies and creator managers",
     "Brands with active youth-marketing briefs", "T03", datetime(2026, 9, 15, 9), DAY1, 26,
     {"FMCG & beverage": 8, "Fintech & consumer internet": 6, "D2C & apparel": 10, "Education & careers": 2},
     dict(conv=0.72, qual=0.55, opp=0.52, win=0.58)),
    ("SC04", "Partner With Us Form", "web_inbound", "Qualify inbound sponsorship requests",
     "Brands submitting the Mood Indigo partner form", "T04", SEASON_START, DAY1, 30,
     {"FMCG & beverage": 4, "Fintech & consumer internet": 9, "D2C & apparel": 11, "Education & careers": 6},
     dict(conv=0.92, qual=0.50, opp=0.47, win=0.55)),
    ("SC05", "Cold Brand Email", "email", "Start conversations with brands we have no link to",
     "Consumer and B2B brands from research lists", "T06", SEASON_START, COLD_STOP, 72,
     {"PSU & banks": 10, "FMCG & beverage": 22, "Fintech & consumer internet": 18, "D2C & apparel": 14, "Education & careers": 8},
     dict(conv=0.16, qual=0.06, opp=0.06, win=0.15)),
    ("SC06", "LinkedIn Brand Leaders", "linkedin", "Reach marketing heads directly",
     "CMOs and brand heads at target brands", "T04", SEASON_START, datetime(2026, 11, 15, 18), 30,
     {"PSU & banks": 5, "FMCG & beverage": 8, "Fintech & consumer internet": 9, "D2C & apparel": 5, "Education & careers": 3},
     dict(conv=0.36, qual=0.13, opp=0.12, win=0.25)),
    ("SC07", "Self-serve Packs", "web_inbound", "Sell stalls, sampling and digital packs paid upfront by link",
     "D2C brands, startups and local businesses", "T06", SELF_SERVE_FROM, DAY1, 34,
     {"D2C & apparel": 20, "Education & careers": 6, "Fintech & consumer internet": 8},
     dict(conv=0.85, qual=0.75, opp=0.70, win=0.80)),
    ("SC08", "Barter Partners and Top-ups", "renewal", "Media and food partners; ask each for a cash component",
     "Media, food and hospitality partners", "T05", datetime(2026, 9, 20, 9), DAY1, 30,
     {"Media & food partners": 30}, dict(conv=0.90, qual=0.85, opp=0.80, win=0.85)),
]

# Inventory (prices = target_model CORE_INVENTORY, A). slot ids are referenced by opportunities.
INVENTORY = [("S01", "Title sponsor", "Title", None, 7_500_000, 1, True),
             ("S02", "Associate title", "Associate title", None, 3_500_000, 1, True)]
nights = ["Popular Nite", "Hip-Hop Nite", "Indie Nite", "International Music Festival", "Day 4 Nite"]
for i, n in enumerate(nights): INVENTORY.append((f"S1{i}", f"{n} title", "Night title", n, 1_500_000, 1, True))
for i, n in enumerate(nights + ["Popular Nite"]): INVENTORY.append((f"S2{i}", f"{n} co-title", "Night co-title", n, 600_000, 1, True))
for i, n in enumerate(["Eloquence", "Humorfest", "She's Got The Look", "Concours", "Fame Arena"]):
    INVENTORY.append((f"S3{i}", f"{n} title", "Show title", None, 500_000, 1, True))
cats = ["Banking", "Beverage", "Fintech", "Mobility", "Food delivery", "Ed-loans", "Gaming", "Audio",
        "Telecom", "Skincare", "Footwear", "Snacks", "Travel", "Careers", "Insurance"]
for i, c in enumerate(cats): INVENTORY.append((f"S4{i:02d}", f"Official {c} partner", "Category partner", None, 600_000, 1, True))
for i in range(11): INVENTORY.append((f"S5{i:02d}", f"Associate partner {i+1}", "Associate partner", None, 250_000, 1, True))
INVENTORY.append(("S60", "Self-serve pack", "Self-serve pack", None, 75_000, 40, True))
INVENTORY.append(("S70", "Media / food partner (barter)", "Barter", None, 0, 40, False))
INVENTORY.append(("S71", "Barter cash top-up", "Barter top-up", None, 60_000, 40, True))

# ---- fictional names -------------------------------------------------------------
A = ["Saffron", "Monsoon", "Kestrel", "Marigold", "Teak", "Sable", "Cobalt", "Lotus", "Juniper", "Vermilion",
     "Banyan", "Opal", "Peacock", "Neem", "Indus", "Garnet", "Coral", "Tamarind", "Zephyr", "Basalt", "Amber",
     "Sitara", "Chandan", "Nimbus", "Orchid", "Quartz", "Rangoli", "Sundari", "Tejas", "Ujala", "Vayu", "Yamuna"]
B = {"PSU & banks": ["Bank", "Petroleum", "Power", "Insurance", "Finance"],
     "FMCG & beverage": ["Foods", "Beverages", "Snacks", "Dairy", "Tea Co"],
     "Fintech & consumer internet": ["Pay", "Money", "Rides", "Play", "Labs", "Cart"],
     "D2C & apparel": ["Threads", "Skin", "Kicks", "Wear", "Audio", "Studio"],
     "Education & careers": ["Learning", "Careers", "Loans", "Academy", "Prep"],
     "Media & food partners": ["Radio", "Media", "Kitchen", "Cafe", "Bistro", "Times"]}
FIRST = ["Aarav", "Diya", "Kabir", "Meera", "Nikhil", "Pooja", "Rahul", "Sneha", "Vikram", "Zoya", "Arjun",
         "Ishita", "Karan", "Neha", "Siddharth", "Tara", "Yash", "Anika", "Farhan", "Lavanya"]
LAST = ["Agarwal", "Bhatt", "Chopra", "Desai", "Fernandes", "Gupta", "Hegde", "Joshi", "Kulkarni", "Menon",
        "Nair", "Pillai", "Rao", "Sethi", "Thakur", "Verma"]
TITLES = ["Brand Marketing Lead", "Partnerships Manager", "Head of Youth Marketing", "Marketing Director", "Campus Marketing Manager"]
used = set()
def brand_name(seg):
    while True:
        n = f"{random.choice(A)} {random.choice(B[seg])}"
        if n not in used: used.add(n); return n

def t(dt, h=10, m=0): return dt.replace(hour=h, minute=m, second=0, microsecond=0)
def rnd_day(a, b):
    if b <= a: return a
    return a + timedelta(days=random.randint(0, (b - a).days))

brands, contacts, inter, qual, opps, ohist, invoices, payments, acts = [], [], [], [], [], [], [], [], []
ids = dict(b=0, c=0, i=0, a=0, q=0, o=0, h=0, inv=0, p=0)
def nid(k, p, w=3): ids[k] += 1; return f"{p}{ids[k]:0{w}d}"

slot_pool = {s[0]: s[5] for s in INVENTORY}   # remaining units
bids = {}
def pick_slot(seg, camp):
    """Spread prospects across the slots a segment typically buys; at most 2 live bids per unit."""
    if camp == "SC07": return "S60"
    if camp == "SC08": return "S70"
    prefs = {"PSU & banks": ["Category partner", "Night title", "Associate title", "Show title"],
             "FMCG & beverage": ["Night co-title", "Category partner", "Night title", "Show title", "Associate partner"],
             "Fintech & consumer internet": ["Category partner", "Night title", "Night co-title", "Associate partner", "Show title"],
             "D2C & apparel": ["Associate partner", "Show title", "Night co-title", "Category partner"],
             "Education & careers": ["Category partner", "Show title", "Associate partner", "Night co-title"]}[seg]
    order = random.choices(prefs, weights=[5, 4, 3, 2, 1][:len(prefs)], k=len(prefs) * 2) + prefs
    for tier in order:
        avail = [x for x in INVENTORY if x[2] == tier and bids.get(x[0], 0) < 2 * x[5]]
        if avail:
            x = min(avail, key=lambda z: (bids.get(z[0], 0), random.random()))
            bids[x[0]] = bids.get(x[0], 0) + 1
            return x[0]
    return None

slot_price = {s[0]: s[4] for s in INVENTORY}
slot_name = {s[0]: s[1] for s in INVENTORY}

def add_event(brand, contact, camp, ch, ev, outcome, when, attempt, origin, summary):
    iid = nid("i", "MI", 5)
    inter.append(dict(interaction_id=iid, brand_name=brand["brand_name"], contact_name=contact["contact_name"],
                      campaign_name=camp[1], channel=ch, event_type=ev, outcome=outcome, summary=summary,
                      occurred_at=when, attempt_id=attempt, origin_interaction_id=origin, brand_id=brand["brand_id"],
                      contact_id=contact["contact_id"], sponsor_campaign_id=camp[0], owner_id=camp[5]))
    return iid

def add_qual(brand, status, reason, camp, when):
    qual.append(dict(history_id=nid("q", "MQH", 4), brand_name=brand["brand_name"], qualification_status=status,
                     reason=reason, source_campaign_name=camp[1], effective_at=when, brand_id=brand["brand_id"],
                     sponsor_campaign_id=camp[0]))

def add_hist(o, stage, proposed, confirmed, owner, when):
    ohist.append(dict(history_id=nid("h", "MOH", 4), opportunity_name=o["opportunity_name"], brand_name=o["brand_name"],
                      stage=stage, proposed_value_inr=proposed, confirmed_value_inr=confirmed, owner_name=TEAMD[owner],
                      effective_at=when, opportunity_id=o["opportunity_id"], brand_id=o["brand_id"], owner_id=owner))

def invoice_and_pay(o, seg, signed_at, value):
    terms, slip, adv_p, _ = SEG[seg]
    if o["support_type"] == "in_kind": return
    desk = signed_at >= DESK_FROM
    lag = random.randint(1, 3) if desk else random.randint(4, 10)
    issued = t(signed_at + timedelta(days=lag), 11)
    slipf = 0.4 if desk else 1.0
    vendor = t(signed_at + timedelta(days=max(1, lag - 1)), 16)
    if o["opportunity_id"].startswith("MOS"):   # self-serve: paid at checkout
        inv = dict(invoice_id=nid("inv", "INV", 4), opportunity_id=o["opportunity_id"], brand_id=o["brand_id"], milestone="full",
                   amount_inr=value, gst_inr=round(value * 0.18), issued_at=signed_at, due_at=signed_at,
                   po_received_at=None, vendor_code_at=None)
        invoices.append(inv)
        payments.append(dict(payment_id=nid("p", "PAY", 4), invoice_id=inv["invoice_id"], received_at=signed_at + timedelta(minutes=5),
                             amount_inr=value, method=random.choice(["upi", "card", "upi"])))
        return
    parts = []
    if signed_at >= ADVANCE_FROM and random.random() < adv_p:
        a = round(value * 0.5)
        parts = [("advance 50%", a, 7), ("balance 50%", value - a, terms)]
    else:
        parts = [("full", value, terms)]
    for milestone, amt, days in parts:
        due = t(issued + timedelta(days=days), 18)
        inv = dict(invoice_id=nid("inv", "INV", 4), opportunity_id=o["opportunity_id"], brand_id=o["brand_id"],
                   milestone=milestone, amount_inr=amt, gst_inr=round(amt * 0.18), issued_at=issued, due_at=due,
                   po_received_at=vendor if seg in ("PSU & banks", "FMCG & beverage") else None, vendor_code_at=vendor)
        if issued <= TODAY: invoices.append(inv)
        else: continue
        expected = days + slip * slipf * (0.5 if milestone.startswith("advance") else 1)
        actual = max(1, round(random.uniform(0.5, 1.5) * expected))
        recv = t(issued + timedelta(days=actual), random.choice([11, 14, 16]))
        if recv <= TODAY:
            payments.append(dict(payment_id=nid("p", "PAY", 4), invoice_id=inv["invoice_id"], received_at=recv,
                                 amount_inr=amt, method="bank_transfer"))

title_bidders = []
confirmations = []
for camp in CAMPAIGNS:
    cid, cname, ch, obj, aud, owner, start, end, n, segw, pr = camp
    segs = list(itertools.chain(*[[s] * w for s, w in segw.items()]))
    random.shuffle(segs)
    for k in range(n):
        seg = segs[k % len(segs)]
        lo = start - timedelta(days=5) if start > SEASON_START else SEASON_START - timedelta(days=3)
        hi = min(end, TODAY) - timedelta(days=6)
        span = max(1, (hi - lo).days)
        mean = {"SC05": 14, "SC06": 25, "SC07": 10}.get(cid, 22)   # warm desk front-loads September
        off = min(span, int(random.expovariate(1 / mean)))
        created = t(lo + timedelta(days=off), 8)
        if created > TODAY: continue
        bid = nid("b", "MB", 3)
        terms = SEG[seg][0]
        brand = dict(brand_id=bid, brand_name=brand_name(seg), industry=SEG[seg][3], owner_name=TEAMD[owner],
                     created_at=created, owner_id=owner, segment=seg, pay_terms_days=terms, is_returning=(cid == "SC01"))
        brands.append(brand)
        cons = []
        for j in range(1 if random.random() < 0.6 else 2):
            con = dict(contact_id=nid("c", "MCON", 3), contact_name=f"{random.choice(FIRST)} {random.choice(LAST)}",
                       job_title=random.choice(TITLES), brand_name=brand["brand_name"], created_at=created + timedelta(minutes=10 + j),
                       brand_id=bid)
            contacts.append(con); cons.append(con)
        add_qual(brand, "unreviewed", "Brand added to sponsorship research; fit has not been assessed.", camp, created)
        con = cons[0]
        first = t(created + timedelta(days=random.randint(1, 4)), 10)
        if first > TODAY: continue
        # --- outreach / introduction / inbound
        attempt = nid("a", "MA", 4)
        root_ev = {"email": "outreach_sent", "linkedin": "outreach_sent", "renewal": "outreach_sent",
                   "introduction": "introduction_received", "web_inbound": "web_inbound"}[ch]
        root_out = {"outreach_sent": "sent", "introduction_received": "introduced", "web_inbound": "interest_submitted"}[root_ev]
        root = add_event(brand, con, camp, ch, root_ev, root_out, first, attempt, None, "Initial sponsorship conversation recorded for this contact.")
        if root_ev == "outreach_sent":
            add_event(brand, con, camp, ch, "delivered", "delivered", first + timedelta(minutes=5), attempt, root, "Outreach delivery confirmed; this is not a response.")
        conv = random.random() < pr["conv"]
        if not conv:
            tries = 1
            last = first
            while ch in ("email", "linkedin") and tries < 3:
                nxt = t(last + timedelta(days=random.randint(5, 9)), 10)
                if nxt > TODAY or (cid == "SC05" and nxt > COLD_STOP): break
                a2 = nid("a", "MA", 4)
                r2 = add_event(brand, con, camp, ch, "outreach_sent", "sent", nxt, a2, None, "Follow-up attempt in the same sponsorship conversation.")
                add_event(brand, con, camp, ch, "delivered", "delivered", nxt + timedelta(minutes=5), a2, r2, "Follow-up outreach delivery confirmed.")
                if ch == "email" and random.random() < 0.06:
                    add_event(brand, con, camp, ch, "opt_out", "do_not_contact", nxt + timedelta(days=1), a2, r2, "Contact asked not to be contacted again.")
                    break
                tries += 1; last = nxt
            if last + timedelta(days=12) <= TODAY:
                add_qual(brand, "dormant", "No contact response recorded after repeated outreach.", camp, last + timedelta(days=12))
            continue
        rep = t(first + timedelta(days=random.randint(1, 5)), 12)
        if rep > TODAY: continue
        is_qual = random.random() < pr["qual"] / pr["conv"]
        outcome = "positive" if is_qual or random.random() < 0.5 else random.choice(["neutral", "not_interested"])
        add_event(brand, con, camp, ch, "replied", outcome, rep, attempt, root,
                  "Contact expressed interest in discussing a festival partnership." if outcome == "positive" else "Contact replied without committing.")
        add_qual(brand, "engaged", "A contact responded; response alone does not establish brand fit.", camp, rep)
        if outcome == "not_interested":
            add_qual(brand, "unqualified", "No viable sponsorship discussion is open after the response.", camp, rep + timedelta(days=1))
            continue
        mb = t(rep + timedelta(days=random.randint(1, 3)), 15)
        mh = t(mb + timedelta(days=random.randint(2, 6)), 11)
        if mb > TODAY: continue
        add_event(brand, con, camp, ch, "meeting_booked", "scheduled", mb, attempt, root, "Sponsor discovery conversation scheduled.")
        if mh > TODAY: continue
        add_event(brand, con, camp, ch, "meeting_held", "attended", mh, attempt, root, "Discovery conversation took place with the brand contact.")
        if not is_qual:
            add_qual(brand, "unqualified", "Contact interest exists, but the brand does not match the partnership brief.", camp, mh + timedelta(days=1))
            continue
        add_qual(brand, "qualified", "Audience and partnership fit confirmed through the conversation.", camp, mh + timedelta(days=1))
        if random.random() > pr["opp"] / pr["qual"]: continue
        # --- opportunity
        slot = pick_slot(seg, cid)
        if slot is None: continue
        oc = t(mh + timedelta(days=random.randint(1, 3)), 9)
        if oc > TODAY: continue
        prefix = "MOS" if cid == "SC07" else "MO"
        oid = nid("o", prefix, 3)
        sup = "in_kind" if cid == "SC08" else "cash"
        o = dict(opportunity_id=oid, opportunity_name=f"{brand['brand_name']} – {slot_name[slot]}", brand_name=brand["brand_name"],
                 primary_contact_name=con["contact_name"], originating_campaign_name=cname, support_type=sup, created_at=oc,
                 brand_id=bid, primary_contact_id=con["contact_id"], sponsor_campaign_id=cid, slot_id=slot)
        opps.append(o)
        list_p = slot_price[slot] if sup == "cash" else random.choice([100_000, 150_000, 200_000, 250_000])
        proposed = round(list_p * random.uniform(0.92, 1.0) / 5000) * 5000 if sup == "cash" else list_p
        won = random.random() < pr["win"]
        slow = seg == "PSU & banks"
        if cid == "SC07":
            steps = [("partner_confirmed", 0)]
        else:
            steps = [("prospecting", 0), ("contacted", random.randint(1, 3)), ("proposal_sent", random.randint(2, 5)),
                     ("negotiating", random.randint(3, 7) + (6 if slow else 0)),
                     ("partner_confirmed" if won else random.choice(["lost", "lost", "withdrawn"]), random.randint(3, 10) + (10 if slow else 0))]
        when = oc
        for stage, gap in steps:
            when = t(when + timedelta(days=gap), random.choice([10, 12, 15, 17]))
            if when > TODAY: break
            conf = round(proposed * random.uniform(0.85, 1.0) / 5000) * 5000 if stage == "partner_confirmed" and sup == "cash" else (proposed if stage == "partner_confirmed" else 0)
            if stage == "partner_confirmed" and cid == "SC07": conf = proposed
            add_hist(o, stage, proposed, conf, owner, when)
            if stage == "partner_confirmed":
                confirmations.append((when, o, seg, conf, owner, brand, con, camp))


# ---- post-pass: a slot can only be sold as many times as it exists. First confirmation wins;
# a later confirmation for a full slot becomes "lost" that day (another brand took the slot).
confirmations.sort(key=lambda x: x[0])
sold = {}
final_conf = []
for when, o, seg, conf, owner, brand, con, camp in confirmations:
    sid = o["slot_id"]
    cap = slot_pool[sid]
    if sold.get(sid, 0) >= cap:
        for h in ohist:
            if h["opportunity_id"] == o["opportunity_id"] and h["stage"] == "partner_confirmed":
                h["stage"] = "lost"; h["confirmed_value_inr"] = 0
        continue
    sold[sid] = sold.get(sid, 0) + 1
    final_conf.append((when, o, seg, conf, owner, brand, con, camp))
for when, o, seg, conf, owner, brand, con, camp in final_conf:
    invoice_and_pay(o, seg, when, conf)
    if camp[0] == "SC08" and random.random() < 0.40:
        ot = t(when + timedelta(days=random.randint(3, 10)), 10)
        if ot <= TODAY:
            tid = nid("o", "MO", 3)
            to = dict(opportunity_id=tid, opportunity_name=f"{brand['brand_name']} cash top-up", brand_name=brand["brand_name"],
                      primary_contact_name=con["contact_name"], originating_campaign_name=camp[1], support_type="cash", created_at=ot,
                      brand_id=brand["brand_id"], primary_contact_id=con["contact_id"], sponsor_campaign_id="SC08", slot_id="S71")
            opps.append(to)
            add_hist(to, "proposal_sent", 60_000, 0, owner, ot)
            ct = t(ot + timedelta(days=random.randint(3, 8)), 15)
            if random.random() < 0.7 and ct <= TODAY:
                add_hist(to, "partner_confirmed", 60_000, 60_000, owner, ct)
                invoice_and_pay(to, "D2C & apparel", ct, 60_000)

# ---- the title sponsor: still open on 29 Nov (matches the public record: no 2026 title announced)
for k, (seg, nm, stage_at) in enumerate([("Fintech & consumer internet", "Vayu Pay", datetime(2026, 11, 20, 15)),
                                         ("Fintech & consumer internet", "Indus Play", datetime(2026, 11, 12, 12))]):
    bid = nid("b", "MB", 3)
    created = datetime(2026, 10, 1, 8) + timedelta(days=7 * k)
    brand = dict(brand_id=bid, brand_name=nm, industry=SEG[seg][3], owner_name=TEAMD["T01"], created_at=created,
                 owner_id="T01", segment=seg, pay_terms_days=30, is_returning=False)
    used.add(nm); brands.append(brand)
    con = dict(contact_id=nid("c", "MCON", 3), contact_name=f"{random.choice(FIRST)} {random.choice(LAST)}", job_title="Marketing Director",
               brand_name=nm, created_at=created + timedelta(minutes=10), brand_id=bid)
    contacts.append(con)
    camp = CAMPAIGNS[1]
    add_qual(brand, "unreviewed", "Brand added to sponsorship research; fit has not been assessed.", camp, created)
    a = nid("a", "MA", 4)
    r = add_event(brand, con, camp, "introduction", "introduction_received", "introduced", created + timedelta(days=1, hours=2), a, None, "Initial sponsorship conversation recorded for this contact.")
    add_event(brand, con, camp, "introduction", "replied", "positive", created + timedelta(days=2, hours=4), a, r, "Contact expressed interest in discussing a festival partnership.")
    add_event(brand, con, camp, "introduction", "meeting_booked", "scheduled", created + timedelta(days=3, hours=7), a, r, "Sponsor discovery conversation scheduled.")
    add_event(brand, con, camp, "introduction", "meeting_held", "attended", created + timedelta(days=6, hours=3), a, r, "Discovery conversation took place with the brand contact.")
    add_qual(brand, "qualified", "Audience and partnership fit confirmed through the conversation.", camp, created + timedelta(days=7))
    oid = nid("o", "MO", 3)
    o = dict(opportunity_id=oid, opportunity_name=f"{nm} title sponsorship", brand_name=nm, primary_contact_name=con["contact_name"],
             originating_campaign_name=camp[1], support_type="cash", created_at=created + timedelta(days=8), brand_id=bid,
             primary_contact_id=con["contact_id"], sponsor_campaign_id="SC02", slot_id="S01")
    opps.append(o)
    add_hist(o, "prospecting", 7_500_000, 0, "T01", created + timedelta(days=8))
    add_hist(o, "proposal_sent", 7_500_000, 0, "T01", created + timedelta(days=14))
    add_hist(o, "negotiating", 7_000_000 if k == 0 else 6_500_000, 0, "T01", stage_at)

# ---- a few import retries, as in the supplied dataset
for src in (inter, qual, ohist):
    for row in random.sample(src, 2):
        src.append(dict(row))

event = pd.DataFrame([dict(event_name="Mood Indigo 2026 (simulated sponsorship)", history_start=date(2026, 9, 1), history_end=date(2026, 11, 29),
                           event_starts_at=DAY1, event_ends_at=datetime(2026, 12, 24, 23, 0), timezone="Asia/Kolkata", currency="INR", fictional=True)])
targets = pd.DataFrame([
    dict(effective_at=datetime(2026, 9, 1, 9), qualified_brands_goal=80, confirmed_partnerships_goal=40, target_version="Season plan", cash_goal_inr=15_000_000),
    dict(effective_at=datetime(2026, 11, 1, 9), qualified_brands_goal=90, confirmed_partnerships_goal=57, target_version="Revised plan (self-serve + advance clause)", cash_goal_inr=17_400_000),
])
camps = pd.DataFrame([dict(campaign_name=c[1], channel=c[2], objective=c[3], audience=c[4], owner_name=TEAMD[c[5]],
                           planned_start_at=c[6], planned_end_at=c[7], created_at=SEASON_START - timedelta(days=3), sponsor_campaign_id=c[0], owner_id=c[5])
                      for c in CAMPAIGNS])
inv_df = pd.DataFrame([dict(slot_id=s[0], slot_name=s[1], tier=s[2], night=s[3], list_price_inr=s[4], units=s[5], cash_only=s[6]) for s in INVENTORY])

out = "app/data/moodi_2026_sponsor_sim.xlsx"
with pd.ExcelWriter(out, engine="openpyxl") as w:
    pd.DataFrame([dict(note="SIMULATED. Mood Indigo 2026 sponsorship season, 1 Sep to 29 Nov 2026. Fictional brands, people and deals. "
                       "Same sheets and columns as the supplied sponsor dataset plus Inventory, Invoices and Payments. "
                       "Amounts are INR excluding GST; gst_inr is shown separately because GST is passed to the government, not festival cash.")]).to_excel(w, "Read me", index=False)
    event.to_excel(w, "Event", index=False)
    targets.to_excel(w, "Targets", index=False)
    pd.DataFrame(brands).to_excel(w, "Brands", index=False)
    pd.DataFrame(contacts).to_excel(w, "Sponsor contacts", index=False)
    camps.to_excel(w, "Sponsor campaigns", index=False)
    pd.DataFrame(inter).sort_values("occurred_at").to_excel(w, "Sponsor interactions", index=False)
    pd.DataFrame(qual).sort_values("effective_at").to_excel(w, "Brand qualification", index=False)
    pd.DataFrame(opps).to_excel(w, "Partner opportunities", index=False)
    pd.DataFrame(ohist).sort_values("effective_at").to_excel(w, "Opportunity history", index=False)
    pd.DataFrame(columns=["activation_id", "brand_name", "opportunity_name", "attendee_campaign_name", "activation_note", "linked_at", "brand_id", "opportunity_id", "attendee_campaign_id"]).to_excel(w, "Sponsor activations", index=False)
    inv_df.to_excel(w, "Inventory", index=False)
    pd.DataFrame(invoices).to_excel(w, "Invoices", index=False)
    pd.DataFrame(payments).to_excel(w, "Payments", index=False)
print("brands", len(brands), "contacts", len(contacts), "interactions", len(inter), "opps", len(opps), "invoices", len(invoices), "payments", len(payments))
