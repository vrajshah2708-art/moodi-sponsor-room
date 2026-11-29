// One place for definitions, assumptions and limits. Shown on the Data page and given to the analyst.
export const DEFINITIONS = {
  selected_day: "A selected date means the end of that day in India time. Nothing effective after it is used.",
  cleaning: "Rows repeated with the same stable ID are import retries and counted once. History tables are full-state versions: the latest version on or before the day is the state.",
  prospects: "Brands added to sponsorship research on or before the day.",
  contacted: "Brands with at least one outreach, introduction or inbound request.",
  conversations: "Brands with a two-way signal: reply, meeting, introduction or inbound, excluding not-interested and wrong-contact replies.",
  qualified: "Brands whose latest qualification status is 'qualified' (fit confirmed in conversation).",
  proposals: "Opportunities that reached proposal_sent or a later stage.",
  signed: "Opportunities whose latest stage is partner_confirmed. A deal confirmed and later withdrawn is not signed.",
  signed_cash_value: "Sum of confirmed values of signed deals that are not in-kind. A reported amount, not cash received.",
  in_kind: "Goods or services instead of money (media, food, products). Never counted as cash.",
  cash_collected: "Payments received on or before the day, excluding GST (GST is passed to the government). Only available where invoice and payment records exist.",
  outstanding: "Invoiced amount not yet received, plus signed cash value not yet invoiced.",
  forecast_by_day1: "Cash collected + each outstanding amount × its probability of arriving by the eve of Day 1. Open (unsigned) deals are excluded and shown separately as upside.",
  payment_probability: "Expected payment date = due date + the segment's usual delay (this season's own average once invoices have been paid late; otherwise the default). Payment is assumed to land uniformly within ± max(7 days, half the payment terms) of that date.",
  segment_defaults: "Payment terms / usual delay (assumptions): PSU & banks 60 / 15 days; FMCG & beverage 45 / 10; Fintech & consumer internet 30 / 5; D2C & apparel 21 / 3; Education & careers 30 / 5. Anchors: Atradius India barometer (large firms ~47 days invoice-to-cash), MSMED Act 45-day cap.",
  stage_upside: "Upside on open deals uses assumed win chances (negotiating 60% warm / 30% cold; proposal 40% / 15%; contacted 20% / 5%; prospecting 10% / 3%) and assumes half the value lands before Day 1 if signed now with an advance. Never added to the forecast.",
  warm_channel: "Introductions, inbound requests and renewals of past partners. Cold = email or LinkedIn outreach the team starts.",
  stale_deal: "An open deal whose stage has not changed for more than 14 days (threshold editable on Decide).",
  win_rate: "Signed ÷ (signed + lost + withdrawn) among a channel's opportunities.",
  inventory: "Sponsorship slots that can be sold (title, nights, category partners …) with list prices. Prices in the simulated season are assumptions.",
};

export const CANNOT_ANSWER: Record<string, string[]> = {
  original: [
    "How much cash was collected or is still owed: the supplied dataset has no invoice or payment records; confirmed value is a reported amount, not bank receipt.",
    "Whether a sponsor activation caused attendees: activation links record an association only.",
    "Why a brand said no beyond the qualification reason recorded.",
    "Sponsor budgets, prices other brands paid elsewhere, or market share.",
    "Anything after the last record date (20 Apr 2025) or before 15 Jan 2025.",
    "Personal details of contacts beyond name and job title.",
  ],
  simulated: [
    "Real Mood Indigo figures: this season is simulated; brands and amounts are fictional.",
    "Whether a sponsor will actually pay on a date: the forecast is a probability using stated assumptions.",
    "Causal impact of a channel: win rates show association, not proof that the channel caused the deal.",
    "Anything after 29 Nov 2026 (the simulated 'today').",
  ],
};
