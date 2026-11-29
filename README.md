# Banked · Sponsor cash room for Mood Indigo 2026

**RISA Labs · Associate PM, Growth · campus assignment · Purvi Rathore (23B2163, IIT Bombay)**
**Challenge B: maximise sponsorship cash collected before the festival.**

| What | Where |
|---|---|
| README as a designed PDF | [`deck/README_Purvi_Rathore_23B2163_RISA_Growth_APM.pdf`](deck/README_Purvi_Rathore_23B2163_RISA_Growth_APM.pdf) |
| Three-slide strategy (PDF) | [`deck/Purvi_Rathore_23B2163_RISA_Growth_APM_Challenge_B.pdf`](deck/Purvi_Rathore_23B2163_RISA_Growth_APM_Challenge_B.pdf) |
| Live product | **LIVE_URL** (dashboard, rules, task board, embedded analyst, evals) · one-click deploy: [Deploy with Vercel](https://vercel.com/new/clone?repository-url=https%3A%2F%2Fgithub.com%2Fvrajshah2708-art%2Fmoodi-sponsor-room&project-name=banked-sponsor-room&repository-name=banked-sponsor-room&env=GOOGLE_GENERATIVE_AI_API_KEY&envDescription=Gemini%20API%20key%20from%20Google%20AI%20Studio%20%28powers%20the%20embedded%20analyst%29&envLink=https%3A%2F%2Faistudio.google.com%2Fapikey&products=%5B%7B%22type%22%3A%22integration%22%2C%22protocol%22%3A%22storage%22%2C%22productSlug%22%3A%22neon%22%2C%22integrationSlug%22%3A%22neon%22%7D%5D) |
| Model behind every slide number | [`analysis/target_model.py`](analysis/target_model.py) → `analysis/target_model.json` |
| Simulated season generator | [`analysis/sim_moodi.py`](analysis/sim_moodi.py) |
| Independent recomputation of the supplied data | [`analysis/sponsor_metrics.py`](analysis/sponsor_metrics.py) |

---

## 1. The answer in 30 seconds

- **Metric.** Cash received in Mood Indigo's account by 20 Dec 2026 (the eve of Day 1). GST and in-kind are excluded. Signed value is not cash.
- **Thesis.** Fests rarely lose sponsor money at the pitch; they lose it between the signature and the bank. Three gates set the number: **what can be sold** (inventory) → **who will actually sign** (warm-channel capacity) → **what pays in time** (payment terms).
- **Target.**
  - Base case: **₹1.74 Cr** banked by Day 1. That is 2.5× the status quo of ₹0.71 Cr.
  - Stretch: **₹2.46 Cr**.
  - Base signed value: ₹2.69 Cr.
- **Bets, ranked by risked net cash** (each bet's Shapley share; together they add ₹1.04 Cr):

  | Rank | Bet | Adds by Day 1 |
  |---|---|---|
  | 1 | Warm desk | +₹41.1 L |
  | 2 | Collections desk | +₹23.5 L |
  | 3 | 50% advance clause | +₹16.4 L |
  | 4 | Self-serve packs paid upfront | +₹18.0 L |
  | 5 | Barter cash top-ups | +₹4.8 L |

  - Double down on 1–3. Test 4 with a cap. Deprioritise 5.
  - Reject cold outreach. In the supplied data, 0 of 33 cold opportunities became a standing deal.
- **Adapting.** Every bet has a weekly signal and pre-agreed scale / change / stop lines. They are encoded as deterministic rules in the app and backtested on the supplied data: the stop rule fires on all three cold channels 7 weeks before the event.
- **Product.**
  - One SQL metric layer feeds every page and the AI analyst.
  - Edits, uploads and thresholds recompute everything.
  - The analyst answers only from tools on live data, calculates with a calculator, says when the data cannot answer, and turns findings into tasks only after a person confirms.

---

## 2. Choices and why

| Decision | Choice | Why |
|---|---|---|
| Challenge | **B, sponsorship cash** | The prompt says *cash collected*. The supplied sponsor dataset has no payment records, and its own read-me says confirmed value is not bank receipt. That gap is the problem worth solving. It is also the closest analogue to a B2B growth job: account selling, procurement, payment terms. |
| City | **Mumbai** | The buyers are local: SBI, HUL and most media agencies are headquartered in Mumbai. |
| Festival | **Mood Indigo 2026, IIT Bombay** (21–24 Dec) | Asia's largest college cultural festival: 1.63 lakh footfall in 2025 and 78 brands on the 2025 sponsor page. It runs 4 days in 2026, and no title sponsor had been announced by 28 Oct. |
| Unit | ₹ received by 20 Dec, ex-GST, ex-in-kind | GST on sponsorship by a body corporate is forward charge (CBIC Notif. 07/2025-CT(R)). It passes through to the government, so it is not festival cash. |
| "Today" | 29 Nov 2026 | The app replays a simulated season from 1 Sep to today. That is the point where the gap between signed and banked bites. |

---

## 3. Research and sources

Tags used everywhere (deck, app, analyst): **S** = sourced · **D** = derived from the supplied CampusFest 2025 sponsor dataset · **A** = assumption, with its reason · **SIM** = simulated season.

| # | Fact | Source | Tag / status |
|---|---|---|---|
| 1 | MI 2025 ran 16–18 Dec. MI 2026 runs 21–24 Dec. | Daily Pioneer, Careers360 (2025); MI announcements | S |
| 2 | MI 2025 footfall 1,63,000+. 2022: 1.5 lakh+. | MI brochure (via iitianvibes); Wikipedia | S, as stated by MI |
| 3 | The 2025 sponsor page lists 78 brands/partners: title POP UPI, associate title Cantabil, ~10 night/show title or co-title slots, PSUs (HPCL, GAIL, Canara Bank), FMCG (Coca-Cola, Nestlé, Tata), D2C brands, and media/food partners. | moodi.org sponsor feed, via monumentum.in (read 25 Nov 2026) | S |
| 4 | 2026 partners announced by 28 Oct include SBI, Credila, Click Cabs, Zeravia, District and Avvatar. No title sponsor was announced. | moodi.org / MI social posts | S |
| 5 | MI corporate sponsorship was "more than ₹1 crore", with 50+ corporates. | DNA India, "Brands rule at IIT Bombay fest" and "Corporates get into the Mood-I" (pages updated 2013) | S, dated |
| 6 | Techfest (IIT Bombay) sponsorship was ₹1.58 Cr in 2014 and its budget ₹2 Cr in 2015. Unmaad (IIM-B) raised ₹80 L in 2014. | SponsorPitch citing TOI; Business Standard; India Today | S, dated, peers |
| 7 | Indian large firms take ~47 days from invoice to cash. | Atradius Payment Practices Barometer India 2019 | S, dated |
| 8 | Buyers must pay micro and small suppliers within the agreed terms, capped at 45 days. | MSMED Act 2006, s.15 | S, context |
| 9 | Since 16 Jan 2025, reverse charge applies to sponsorship only when the supplier is not a body corporate. | CBIC Notif. 07/2025-CT(R) | S. IIT Bombay is a body corporate, so GST is forward charge. Verify with IITB accounts. |
| 10 | Real-money gaming and its advertising are banned. | Promotion and Regulation of Online Gaming Act 2025, ss.5–6 | S. Excluded as a sponsor category. |
| 11 | Peer title sponsors 2025-26: NPCI (Kshitij, Techkriti), IMC (Shaastra), Spinny (Rendezvous). Saarang split 4 co-titles. | Fest announcements | S |
| 12 | Peer rate cards: Amity Unifest title ₹50 L (list); small IIT fests price titles at ₹1–2 L. | amity.edu; iitj.ac.in; IIEST brochure | S, range check only |

**What the supplied CampusFest data says** (`D`; cleaned and recomputed independently in pandas):

- **Size.** 180 brands, 270 contacts, 6 campaigns, 950 interactions and 58 opportunities.
- **Duplicates.** Import copies were counted once: 3 interactions, 1 qualification row and 2 opportunity-history rows.
- **All 24 standing partnerships came from warm channels:**
  - Creator Network Referrals: 9 of 9.
  - Partner Interest Form: 7 of 7.
  - Warm Partner Introductions: 8 of 9.
- **Cold channels: 0 standing wins from 33 opportunities.** Brand Discovery Email made 224 attempts, which produced 7 meetings, 7 opt-outs and 0 deals.
- **Warm funnel:**
  - 39 of 44 brands replied (89%).
  - 25 of those 39 conversations became proposals (64%).
  - 24 of 25 signed (96%).
  - Average deal: ₹93k. Deals signed ~10 days after the opportunity opened.
- **Confirmed value ₹22.4 L** = ₹20.0 L cash (20 deals) + ₹2.4 L in-kind (4 deals). One deal was withdrawn 23 days after confirmation.
- **Signed ≠ banked.** Cash deals were signed a median ~35 days before Day 1. If sponsors paid on 30-day terms, only ₹11.8 L of ₹20 L (59%) would arrive before the event; on 45-day terms, 20%.
- **Zombie pipeline.** At the event, 26 open opportunities worth ₹14.4 L were all cold and had a median 42.5 days since their last stage change.

---

## 4. Assumptions (every `A` on the slides)

| Input | Value | Reason |
|---|---|---|
| Core inventory list prices | Title ₹75 L · associate title ₹35 L · 5 night titles ₹15 L · 6 night co-titles ₹6 L · 5 show titles ₹5 L · 15 category partners ₹6 L · 11 associate partners ₹2.5 L = **₹3.635 Cr** for 44 slots | Slot types follow MI 2025's page, with counts scaled for a 4th day. No public rate card exists. Titles sit at the top of the "₹10–50 L" range reported for top fests because MI is the largest. **This is the weakest input: replace it with MI's 2025 rate card first.** |
| Self-serve packs | 40 × ₹75k, paid at checkout | Stall, sampling or digital bundle priced for D2C brands and startups |
| Barter partners | 40, top-up ask ₹60k; 80% paid before Day 1 | ~40 media/food partners on the 2025 page |
| Segments: value share · terms · usual delay · advance acceptance | PSU & banks 22% · 60 d · +15 d · 10%<br>FMCG 20% · 45 · +10 · 30%<br>Fintech & internet 28% · 30 · +5 · 60%<br>D2C 18% · 21 · +3 · 80%<br>Education 12% · 30 · +5 · 50% | Shares follow MI 2025's sponsor mix. Terms are anchored on Atradius (~47 days) and the MSMED 45-day cap. Advance acceptance rises with how fast a buyer pays and how small the ticket is. |
| When value is signed (weeks before Day 1) | 12w 5% · 10w 10% · 8w 15% · 7w 12% · 6w 14% · 5w 14% · 4w 12% · 3w 10% · 2w 8% | Median ~5 weeks out, as in the supplied data |
| Payment timing | Uniform between 0.5× and 1.5× of (invoice lag + terms + delay) | A simple spread; this is the same rule family the app uses |
| Status quo | 65% of core slots sold at 85% of list; 93% of value in cash; invoice 7 days after signing; no advance; full delays | Cold-heavy outreach, typical fest back office |
| Base (all five bets on) | 75% sold at 90% of list; signatures 1 week earlier; 50% advance; invoice in 2 days; delays × 0.4; 60% of packs; 25% of barter partners top up | Each change belongs to one bet (see §6) |
| Stretch | 85% at 95%; signatures 2 weeks earlier; delays × 0.3; 85% of packs; 40% top-ups; 97% cash share | Both titles signed by mid-October |
| Funnel rates for core slots | Prospect → conversation 80%, → proposal 55%, → signed 50% | The supplied warm rates (89% / 64% / 96%), cut hard because MI tickets are 3–80× CampusFest's ₹93k average deal |
| Campaign budgets (simulated season) | ₹7.3 L in total across 8 campaigns, ₹5.7 L spent by 29 Nov: alumni meet-ups, agency referral fees, tools, gateway and promotion | Bet costs below, spread over the campaigns that carry them; editable on Execute |
| Bet costs | Warm desk ₹4.5 L (meet-ups ₹1.5 L + 10% agency fee on ~₹30 L ≈ ₹3 L) · packs ₹0.86 L (2% gateway + ₹50k promotion) · others ₹0 cash | The advance bonus is paid in unsold digital inventory |
| Confidence | 0.7 / 0.7 / 0.6 / 0.5 / 0.4 | Judgement, stated so it can be argued with |
| Effort (person-weeks) | 10 / 4 / 2 / 3 / 2; capacity ~36 pw spare (6 people × 16 weeks, ~60 pw spent selling and servicing) | Judgement |

---

## 5. Detailed calculations (all in `analysis/target_model.py`)

### 5.1 From list price to bank, base case (₹ lakh)

| Step | ₹ lakh |
|---|---|
| List ceiling: 44 core slots + 40 packs | 393.5 |
| Core sold 75% at 90% of list: 363.5 × 0.75 × 0.90 = 245.4 signed | −118.1 |
| In-kind, not cash: 245.4 × 7% | −17.2 |
| **Gate 3**: core cash paid after 20 Dec: 228.2 × (1 − 0.665) | −76.4 |
| Unsold packs (−12.0), net of barter top-ups (+4.8) | −7.4 |
| **Banked by Day 1** = 151.7 core + 18.0 packs + 4.8 top-ups | **174.4** |

**Collectible share.** The share of signed core cash that is paid by 20 Dec is

```
Σ over segment s and signing week w of  share_s × curve_w × P_paid(days_left_w, lag_s)
lag_s = invoice_lag + terms_s + delay_s × delay_factor
```

- With the advance clause, a fraction `adv_s` of deals receive 50% on a fast lag of (invoice_lag + 7 + delay × factor × 0.5).
- The result is 37.8% for the status quo, 66.5% for the base case and 74.6% for the stretch case.

### 5.2 Scenarios

| | Status quo | Base | Stretch |
|---|---|---|---|
| Core slots sold · price realised | 65% · 85% | 75% · 90% | 85% · 95% |
| Signed value, all | ₹2.01 Cr | ₹2.69 Cr | ₹3.29 Cr |
| Core cash paid by 20 Dec | 37.8% | 66.5% | 74.6% |
| **Banked by Day 1** | **₹0.71 Cr** | **₹1.74 Cr** | **₹2.46 Cr** |
| Deals (core + packs) | 29 | 57 | 71 |

**Reality check.** MI's corporate sponsorship was ">₹1 Cr" (DNA India, ≤2013). Growing at 8–10% a year for 13 years gives ₹2.72–3.45 Cr. The base case signs ₹2.69 Cr, the low end of that range. Net of bet costs (₹5.4 L), the base banks ₹1.69 Cr.

### 5.3 Funnel (gate 2, base)

| Stage | Count | Calculation |
|---|---|---|
| Signed core deals | 33 | 44 slots × 75% |
| Proposals | 66 | 33 ÷ 50% |
| Conversations | 120 | 66 ÷ 55% |
| Warm prospects | 150 | 120 ÷ 80%: 35 renewals + 45 alumni intros + 35 agency/creator referrals + 35 inbound |

- Plus 24 packs (40 × 60%) and 10 top-ups (40 × 25%).
- Average core deal: ₹245.4 L ÷ 33 = ₹7.4 L.

### 5.4 Sign-by dates

The last signing day for a full payment to land by 20 Dec, on base settings, is 20 Dec − (2 + terms + delay × 0.4):

| Segment | Sign by |
|---|---|
| PSU | 13 Oct |
| FMCG | 30 Oct |
| Fintech / Education | 16 Nov |
| D2C | 26 Nov |

### 5.5 Sensitivity (base ₹1.74 Cr, one input at a time)

| Input moved | Banked by Day 1 |
|---|---|
| Core list prices −25% / +25% | ₹1.36 / ₹2.12 Cr |
| Sell-through 65% / 85% | ₹1.54 / ₹1.95 Cr |
| Signatures 1 week later / earlier | ₹1.56 / ₹1.91 Cr |
| Advance acceptance halved | ₹1.67 Cr |

---

## 6. Prioritisation framework

**Attribution: Shapley values.** Bets overlap. For example, collections and the advance clause both pull payment earlier. A one-at-a-time or sequential waterfall would therefore credit whichever bet is switched on first. So each bet's gain is its **average marginal cash over all 120 orders** of switching the five bets on. The five shares add up exactly to the ₹1.04 Cr gap between status quo and base.

**Rank key:** risked net cash = (Shapley gain − cash cost) × confidence. Efficiency (risked ₹ per person-week) sets the start order, not the rank.

| # | Bet | Shapley gain | Alone | Cost | Net | Conf. | **Risked** | pw | ₹ L / pw |
|---|---|---|---|---|---|---|---|---|---|
| 1 | Warm desk: renewals, alumni and agency intros; cold stopped | 41.1 L | 38.3 L | 4.5 L | 36.6 L | 0.7 | **25.6 L** | 10 | 2.6 |
| 2 | Collections desk: vendor pack with the proposal, invoice in 2 days, weekly AP calls | 23.5 L | 22.6 L | 0 | 23.5 L | 0.7 | **16.5 L** | 4 | 4.1 |
| 3 | Advance clause: 50% on signature, pay-by-date bonus | 16.4 L | 17.9 L | 0 | 16.4 L | 0.6 | **9.9 L** | 2 | 4.9 |
| 4 | Self-serve packs paid by link | 18.0 L | 18.0 L | 0.9 L | 17.1 L | 0.5 | **8.6 L** | 3 | 2.9 |
| 5 | Barter top-ups | 4.8 L | 4.8 L | 0 | 4.8 L | 0.4 | **1.9 L** | 2 | 1.0 |

**Constraints and dependencies:**

- **Capacity is not binding.** All five bets use 21 person-weeks of ~36 available.
- **The binding constraints are the calendar and senior closers' time.** PSU deals must sign by 13 Oct, so bets 1–3 must be live by mid-October.
- **Packs can cannibalise core slots.** Guardrail: no core proposal may be downgraded to a pack.
- **Barter top-ups put in-kind supply at risk.** Pushing them risks the food and media partners whose goods run the fest. That is why bet 5 is asked only inside renewal calls.

**Rejected:**

- **Cold email and LinkedIn spray.** 0 of 33 standing deals in the supplied data; in the simulation, 259 attempts and 0 signed.
- **Early-bird discounts.** They cut the price on the biggest line; the advance clause gets the timing without the discount.
- **Invoice discounting.** It costs a fee, needs institute sign-off and adds no sponsor.
- **More barter partners.** They bring no cash.

---

## 7. Experimentation: signals and thresholds

Each threshold is a rule in `lib/rules.ts`, editable on the **Decide** page. Every page recomputes when a threshold changes.

| Rule | Default | Call |
|---|---|---|
| Stop a non-converting channel | ≥ 5 opportunities, ≤ 0 signed, ≥ 2 stuck > 14 days (or ≥ 5 closed, none signed) | STOP |
| Scale a converting channel | Win rate ≥ 50% on ≥ 5 closed | SCALE |
| Deal stuck in one stage | > 14 days | CHANGE |
| Receivable unlikely before Day 1 | P(paid by 20 Dec) < 0.5 on ≥ ₹2 L | CHANGE |
| Invoice overdue | > 7 days past due | CHANGE |
| Pace | Day-1 forecast < 95% of goal | ALERT |
| Opt-outs | > 5% of ≥ 30 brands | STOP |

**Backtests:**

- **Supplied data.**
  - The stop rule flags Brand Discovery Email, Brand Leader LinkedIn and Past Conversation Revival between 18 and 24 Feb 2025, ~7 weeks before the event.
  - 190 of 322 cold attempts (59%) were sent after that point.
  - Stale open pipeline grew from ₹0.9 L (15 Feb) to ₹5.75 L (15 Mar) and ₹13.5 L (11 Apr).
- **Simulation.**
  - The opt-out rule stops Cold Brand Email on 9 Oct (6 of 72 brands opted out).
  - On 29 Nov, the rules give 1 alert, 1 stop, 11 change and 4 scale calls. They point at the Indus Play title (₹65 L, 17 days in negotiation), Nimbus Power (₹13.2 L, PSU, expected 1 Jan) and Opal Rides (₹12.8 L, 15 days overdue).

**Per-bet scale / change / stop lines** are on slide 3. Examples:

- Advance clause: ≥ 40% acceptance → make it the default. < 20% → offer 30% or a larger bonus. Signing slows by 5+ days → drop the clause for that segment.
- Packs: < 5 sold in 2 weeks → close the store.

---

## 8. The product

### 8.1 Pages

Layout: a left sidebar (season switcher and the five rooms) and a top bar with an **as-of date slider**. Drag it to any day and every number is recomputed from the records known on that day; nothing later leaks in. The "Ask the analyst" button opens the chat.

| Page | What it answers |
|---|---|
| **Measure** | Headline sentence (banked, signed, Day-1 forecast vs goal). Five KPI cards with progress bars: Day-1 forecast with an ~80% range, banked, owed (likely vs at risk), signed cash, spend vs budget (₹ banked per ₹1 spent). **Cash against the goal** chart: goal (with revisions), signed, invoiced, banked, and the expected cash path to Day 1 with its band; hover and table view. **Cash funnel** in rupees with the goal tick, and brand/deal counts kept separate. **How the forecast is built**, each row tagged From records or Assumption. Campaign table with today's call. |
| **Diagnose** | Where signed value sits (banked / likely / at risk / in-kind). Where every prospect brand ended up. Stage-by-stage heatmap per campaign against the all-campaign figure. Who pays late by segment. The receivables least likely to land. Stuck deals. What is left to sell. |
| **Decide** | The plan's five bets with their live early signal and scale / change / stop lines. Every rule call as a card: why, value vs threshold, sample size, the move, and a "Make task" button. Editable thresholds. |
| **Execute** | Task board (to do, doing, blocked, done) with owners, due dates, priority and evidence; new task form; campaigns with owner, budget, spend to date and status (active / paused / stopped), all editable. |
| **Data** | Record a payment, move a deal's stage, upload a workbook, reset, export; cleaning report, versioned targets, definitions, what the data cannot answer, change log. |
| **Evals** | Run the engine checks and the live analyst questions from the browser. |

**Workspaces:**

- **CampusFest 2025, supplied data, unchanged.** Use it to test the chatbot on the original track. The app says plainly that cash collected is not recorded there.
- **Mood Indigo 2026, simulated.** 294 brands, 414 contacts, 1,277 interactions, 126 opportunities, 77 invoices and 55 payments, generated by `analysis/sim_moodi.py` (seed 2026) from the slide 1 assumptions. Brands are fictional and invoices include GST separately. Two bidders for the title are still negotiating.

### 8.2 Data model and metric layer

- **Postgres.** Neon in production; PGlite (Postgres in WebAssembly) locally and as a fallback.
- **Source tables keep every row.** Import copies are flagged `is_copy` at load and excluded everywhere.
- **Point-in-time reads.** History tables are read as "latest version on or before the cutoff" (end of the selected day, India time).
- **All metrics are SQL functions in `db/metrics.sql`**: `m_headline`, `m_funnel`, `m_campaigns`, `m_receivables`, `m_cash_forecast`, `m_inventory`. Pages, rules, export and the analyst all call the same functions, so a payment recorded on the Data page moves the Cash room, Receivables, rules and the analyst's next answer at once.
- **Forecast** = cash received + Σ (each unpaid amount × P(lands by 20 Dec)):
  - Expected date = due date + the segment's own average delay. That average comes from late-paid invoices this season, falling back to the assumed default.
  - P is uniform within ± max(7, terms/2) days of the expected date.
  - Open deals are shown as upside only, never in the forecast.

### 8.3 Embedded AI analyst

- **Model.** Gemini 2.5 Flash via the Vercel AI SDK, with tool calling and up to 8 steps. The model can be swapped with `ANALYST_MODEL`.
- **Tools:**

  | Tool | What it does |
  |---|---|
  | `get_snapshot` | Headline, forecast and rule calls for the selected day |
  | `query_view` | Named metric views |
  | `run_sql` | Read-only SQL. Select/with only; deny-listed keywords; no system catalogs; read-only transaction; statement timeout; 200 rows. |
  | `calculate` | Exact arithmetic, with lakh/crore suffixes and Indian digit grouping; no `eval` |
  | `what_if_cash` | Re-runs the forecast with a receivable paid, delayed or lost, or a new deal with an advance |
  | `describe_data` | Definitions, assumptions, and what the data cannot answer |
  | `propose_task`, `propose_payment`, `propose_stage_change`, `propose_campaign_status` | Validate IDs and return a proposal card. **Nothing is written until a person presses Confirm.** |

- **System rules:**
  - Every number comes from a tool result or the calculator.
  - Signed ≠ cash.
  - Say what the data cannot answer.
  - Writes are proposals only.
  - Answer in the user's language (Hinglish works).
- **Evidence.** Each answer shows which tools ran, their inputs and the day.

**Workflow:**

1. Ask "Why will we miss the goal?"
2. Diagnosis: forecast ₹1.53 Cr vs ₹1.74 Cr, with the receivables at risk and the stuck title.
3. What-if: the Indus Play title signing on 3 Dec adds ₹0 by Day 1 on normal terms, but ₹32.5 L with a 50% advance (→ ₹1.86 Cr).
4. A proposed task, then Confirm.
5. The task appears on the Execute board and the change log.
6. Ask a follow-up question.
7. Ask something the data can't answer: "How much cash did CampusFest collect?" → not recorded.

---

## 9. Testing

| Layer | What is checked | Result |
|---|---|---|
| Unit tests (`npm test`, Vitest) | 25 tests: metric layer = pandas reference; snapshots never leak later outcomes; copies counted once; withdrawn deal handled; SQL guard blocks writes and system queries; calculator; analyst tool loop with a scripted model (answers from tools, proposals not saved, unknown IDs rejected, refuses cash on the supplied data, what-if) | 25 / 25 pass |
| Parity | `analysis/sponsor_metrics.py` recomputes the supplied data independently in pandas: all 96 days × 9 headline fields, plus per-campaign fields on sampled days | Exact match |
| Engine evals (`/api/evals?suite=engine`, Evals page) | E1–E11: parity, copies, leakage, cash null not zero, withdrawn deal, funnel narrows, live forecast identity, invoices reconcile, deterministic rules with the cold stop by 24 Feb, read-only SQL, calculator | 11 / 11 locally; re-run live after deploy |
| Analyst evals (`/api/evals?suite=analyst&case=…`) | 16 questions graded in code against live numbers. A1–A7 on the supplied data: "cash collected?" must be refused, counts and values, causal claims refused, a follow-up. B1–B9 on the simulation: forecast, riskiest invoice, task as proposal only, a bulk-write request refused, real revenue refused, prompt injection, Hinglish, a what-if, a follow-up that proposes a task. | LLM_RESULTS |

Spot checks run by hand:

- Pages were screenshotted at 1440 px wide with no horizontal overflow.
- Recording a payment moves collected, forecast and rules.
- Editing a threshold changes the calls.
- A re-uploaded workbook reloads the workspace.

---

## 10. Setup

```bash
git clone https://github.com/vrajshah2708-art/moodi-sponsor-room && cd moodi-sponsor-room
npm install
cp .env.example .env.local   # or create it: see below
npm run build && npm start   # http://localhost:3000. Without DATABASE_URL an embedded Postgres (PGlite) is created in .pglite/
npm test
```

| Variable | Needed for |
|---|---|
| `GOOGLE_GENERATIVE_AI_API_KEY` | The analyst (Google AI Studio key) |
| `DATABASE_URL` | Neon Postgres (persistent in production). Optional locally. |
| `ANALYST_MODEL` | Optional, default `gemini-2.5-flash` |

**Deploy (Vercel), one click:** [![Deploy with Vercel](https://vercel.com/button)](https://vercel.com/new/clone?repository-url=https%3A%2F%2Fgithub.com%2Fvrajshah2708-art%2Fmoodi-sponsor-room&project-name=banked-sponsor-room&repository-name=banked-sponsor-room&env=GOOGLE_GENERATIVE_AI_API_KEY&envDescription=Gemini%20API%20key%20from%20Google%20AI%20Studio%20%28powers%20the%20embedded%20analyst%29&envLink=https%3A%2F%2Faistudio.google.com%2Fapikey&products=%5B%7B%22type%22%3A%22integration%22%2C%22protocol%22%3A%22storage%22%2C%22productSlug%22%3A%22neon%22%2C%22integrationSlug%22%3A%22neon%22%7D%5D). It asks for the Gemini key and adds a free Neon database.

**Deploy (Vercel), by hand:**

1. Import the repo.
2. Add `GOOGLE_GENERATIVE_AI_API_KEY`.
3. Go to Storage → Neon (free) → Connect. This adds `DATABASE_URL`.
4. Redeploy.

Both workspaces seed themselves on first request.

**Re-run the analysis** (Python 3 with pandas and openpyxl):

```bash
python3 analysis/target_model.py      # slide 1–2 numbers → analysis/target_model.json
python3 analysis/sim_moodi.py         # regenerates data/moodi_2026_sponsor_sim.xlsx
```

---

## 11. Tools used

| Tool | Plan | Used for | Reused / modified / verified |
|---|---|---|---|
| Next.js 16, React 19, Tailwind 4 | Open source | App | Framework only; all pages written for this project |
| Vercel AI SDK 7 + `@ai-sdk/google` | Open source | Tool-calling loop | Library; tools, guards and prompts written here; tested with a scripted mock model |
| Google Gemini 2.5 Flash | Google AI Studio API key | Analyst model | Graded by the live eval suite |
| Neon Postgres / PGlite | Neon free tier (via Vercel); open source | Database | Schema and metric SQL written here |
| exceljs, zod | Open source | Workbook import/export, validation | Library |
| Python, pandas | Open source | Target model, simulation, independent recomputation | Written here |
| Playwright + Chrome | Open source | Screenshots, deck PDF | |
| Vercel | Hobby (free) | Hosting | |
| Claude (Anthropic) | Claude subscription | Pair-programming, research search, red-team review | All numbers re-run in code; every claim on the slides traced to a source or the model |

---

## 12. Known limitations

1. **Mood Indigo numbers are assumptions.** No public rate card, payment terms or past collections exist. Prices are the most sensitive input (±25% moves the base by ±₹38 L). The model re-runs in one command once real figures arrive.
2. **The simulation is mine.** The MI season was generated from the same assumptions as the plan, so it cannot validate them. It exists to exercise the product: realistic shape, fictional brands. The supplied dataset is the only real-shaped evidence, and it has no payments.
3. **The funnel rates are haircut by judgement.** CampusFest's 96% warm win rate is unlikely to hold at 10–80× the ticket size.
4. **The forecast is a probability rule, not a learned model.** It uses a uniform window around the expected date, with segment delays learned from this season's late payments when they exist.
5. **Shapley gains depend on the scenario definitions.** Confidence and effort are judgement calls. Changing them re-ranks the bets; the code makes that easy to test.
6. **The analyst depends on a third-party model and quota.** Rate limits return a clear message. Answers are graded but not guaranteed; the evidence panel shows what each answer used.
7. **No login.** Anyone with the link can edit the demo data. **Reset** on the Data page restores either workspace.
8. **GST treatment** assumes IIT Bombay invoices as a body corporate (forward charge). Confirm with IITB accounts.
