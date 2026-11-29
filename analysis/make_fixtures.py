# Independent recomputation (pandas, no shared code with the app) -> JSON fixtures for the app tests.
import json, sys
sys.path.insert(0, 'analysis')
import pandas as pd
from sponsor_metrics import load, snapshot, headline, by_campaign
d = load('data/campusfest_2025_sponsor.xlsx')
out = {"headline": {}, "campaigns": {}}
for day in pd.date_range('2025-01-15', '2025-04-20', freq='D'):
    ds = str(day.date()); s = snapshot(d, ds)
    h = headline(s)
    out["headline"][ds] = {k: h[k] for k in ["qualified_brands","confirmed_partnerships","confirmed_value","confirmed_cash_value","confirmed_inkind_value","open_opps","open_proposed_value","open_stale_14d","open_stale_value_14d"]}
    c = by_campaign(s)
    out["campaigns"][ds] = {name: {k: int(v) for k, v in row.items()} for name, row in c.iterrows()}
json.dump(out, open('tests/fixtures_campusfest.json', 'w'))
print(len(out["headline"]), 'days')
