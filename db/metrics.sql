-- Metric layer. Every page, every rule and the analyst read these functions, so a number
-- means the same thing everywhere. Argument d = selected day; the cutoff is the end of that
-- day in India time. Nothing effective after the cutoff is visible.

create or replace function f_cut(d date) returns timestamp
language sql immutable as $$ select (d + 1)::timestamp - interval '1 second' $$;

-- Warm = third-party introductions and inbound; cold = email / LinkedIn outreach we start.
create or replace function f_is_warm(channel text) returns boolean
language sql immutable as $$ select channel in ('introduction', 'web_inbound', 'renewal') $$;

create or replace function v_event(p_ws text)
returns table (event_name text, event_starts_at timestamp, event_ends_at timestamp,
               history_start date, history_end date, currency text)
language sql stable as $$
  select event_name, event_starts_at, event_ends_at, history_start, history_end, currency
  from src_event where ws = p_ws limit 1
$$;

create or replace function v_target(p_ws text, d date)
returns table (target_version text, effective_at timestamp, qualified_brands_goal int,
               confirmed_partnerships_goal int, cash_goal_inr bigint)
language sql stable as $$
  select target_version, effective_at, qualified_brands_goal, confirmed_partnerships_goal, cash_goal_inr
  from src_targets where ws = p_ws and effective_at <= f_cut(d)
  order by effective_at desc limit 1
$$;

create or replace function v_campaigns(p_ws text)
returns table (sponsor_campaign_id text, campaign_name text, channel text, warm boolean,
               objective text, audience text, owner_name text, status text, notes text)
language sql stable as $$
  select c.sponsor_campaign_id, c.campaign_name, c.channel, f_is_warm(c.channel), c.objective,
         c.audience, c.owner_name, coalesce(m.status, 'active'), m.notes
  from src_campaigns c
  left join app_campaign_meta m on m.ws = c.ws and m.sponsor_campaign_id = c.sponsor_campaign_id
  where c.ws = p_ws and not c.is_copy
$$;

create or replace function v_brands(p_ws text, d date)
returns table (brand_id text, brand_name text, industry text, owner_name text, created_at timestamp,
               segment text, pay_terms_days int, is_returning boolean)
language sql stable as $$
  select brand_id, brand_name, industry, owner_name, created_at, segment, pay_terms_days, is_returning
  from src_brands where ws = p_ws and not is_copy and created_at <= f_cut(d)
$$;

create or replace function v_interactions(p_ws text, d date)
returns table (interaction_id text, brand_id text, brand_name text, contact_id text, contact_name text,
               sponsor_campaign_id text, campaign_name text, channel text, event_type text, outcome text,
               occurred_at timestamp, attempt_id text, is_root boolean)
language sql stable as $$
  select interaction_id, brand_id, brand_name, contact_id, contact_name, sponsor_campaign_id,
         campaign_name, channel, event_type, outcome, occurred_at, attempt_id,
         origin_interaction_id is null
  from src_interactions where ws = p_ws and not is_copy and occurred_at <= f_cut(d)
$$;

create or replace function v_brand_qual(p_ws text, d date)
returns table (brand_id text, brand_name text, qualification_status text, reason text,
               source_campaign_name text, sponsor_campaign_id text, effective_at timestamp)
language sql stable as $$
  select distinct on (brand_id) brand_id, brand_name, qualification_status, reason,
         source_campaign_name, sponsor_campaign_id, effective_at
  from src_qualification
  where ws = p_ws and not is_copy and effective_at <= f_cut(d)
  order by brand_id, effective_at desc, history_id desc
$$;

-- One row per opportunity that exists on day d, with its latest stage on or before d.
create or replace function v_opp_state(p_ws text, d date)
returns table (opportunity_id text, opportunity_name text, brand_id text, brand_name text,
               sponsor_campaign_id text, campaign_name text, channel text, warm boolean,
               support_type text, slot_id text, created_at timestamp, stage text,
               proposed_value_inr bigint, confirmed_value_inr bigint, owner_name text,
               stage_since timestamp, days_in_stage int, first_confirmed_at timestamp,
               reached_proposal boolean, is_open boolean)
language sql stable as $$
  with h as (
    select distinct on (opportunity_id) opportunity_id, stage, proposed_value_inr, confirmed_value_inr,
           owner_name, effective_at
    from src_opp_history
    where ws = p_ws and not is_copy and effective_at <= f_cut(d)
    order by opportunity_id, effective_at desc, history_id desc
  ), fc as (
    select opportunity_id, min(effective_at) as first_confirmed_at,
           bool_or(stage in ('proposal_sent','negotiating','partner_confirmed')) as reached_proposal
    from src_opp_history
    where ws = p_ws and not is_copy and effective_at <= f_cut(d)
    group by opportunity_id
  )
  select o.opportunity_id, o.opportunity_name, o.brand_id, o.brand_name, o.sponsor_campaign_id,
         o.originating_campaign_name, c.channel, f_is_warm(c.channel), o.support_type, o.slot_id,
         o.created_at, h.stage, h.proposed_value_inr, h.confirmed_value_inr, h.owner_name,
         h.effective_at, (f_cut(d)::date - h.effective_at::date),
         (select min(x.effective_at) from src_opp_history x
            where x.ws = p_ws and not x.is_copy and x.opportunity_id = o.opportunity_id
              and x.stage = 'partner_confirmed' and x.effective_at <= f_cut(d)),
         coalesce(fc.reached_proposal, false),
         h.stage in ('prospecting','contacted','proposal_sent','negotiating')
  from src_opportunities o
  join h on h.opportunity_id = o.opportunity_id
  left join fc on fc.opportunity_id = o.opportunity_id
  left join src_campaigns c on c.ws = o.ws and c.sponsor_campaign_id = o.sponsor_campaign_id and not c.is_copy
  where o.ws = p_ws and not o.is_copy and o.created_at <= f_cut(d)
$$;

-- Invoices issued by day d and what had been received against them by day d.
create or replace function v_invoices(p_ws text, d date)
returns table (invoice_id text, opportunity_id text, brand_id text, brand_name text, milestone text,
               amount_inr bigint, gst_inr bigint, issued_at timestamp, due_at timestamp,
               po_received_at timestamp, vendor_code_at timestamp, paid_inr bigint,
               outstanding_inr bigint, last_paid_at timestamp, status text, days_overdue int)
language sql stable as $$
  with p as (
    select invoice_id, sum(amount_inr) as paid, max(received_at) as last_paid
    from src_payments where ws = p_ws and not is_copy and received_at <= f_cut(d)
    group by invoice_id
  )
  select i.invoice_id, i.opportunity_id, i.brand_id, b.brand_name, i.milestone, i.amount_inr, i.gst_inr,
         i.issued_at, i.due_at,
         case when i.po_received_at <= f_cut(d) then i.po_received_at end,
         case when i.vendor_code_at <= f_cut(d) then i.vendor_code_at end,
         coalesce(p.paid, 0), i.amount_inr - coalesce(p.paid, 0), p.last_paid,
         case when coalesce(p.paid, 0) >= i.amount_inr then 'paid'
              when i.due_at < f_cut(d) then 'overdue'
              when coalesce(p.paid, 0) > 0 then 'part-paid'
              else 'open' end,
         case when coalesce(p.paid, 0) < i.amount_inr and i.due_at < f_cut(d)
              then (f_cut(d)::date - i.due_at::date) else 0 end
  from src_invoices i
  left join p on p.invoice_id = i.invoice_id
  left join src_brands b on b.ws = i.ws and b.brand_id = i.brand_id and not b.is_copy
  where i.ws = p_ws and not i.is_copy and i.issued_at <= f_cut(d)
$$;

create or replace function f_has_payment_records(p_ws text) returns boolean
language sql stable as $$ select exists (select 1 from src_invoices where ws = p_ws) $$;

-- The funnel the prompt asks for: prospects -> conversations -> proposals -> signed -> cash.
create or replace function m_funnel(p_ws text, d date)
returns table (stage text, ord int, value bigint, unit text, definition text)
language sql stable as $$
  select * from (
    select 'Prospects', 1, (select count(*) from v_brands(p_ws, d))::bigint, 'brands',
           'Brands added to sponsorship research on or before the day'
    union all
    select 'Contacted', 2, (select count(distinct brand_id) from v_interactions(p_ws, d) where is_root)::bigint,
           'brands', 'Brands with at least one outreach, introduction or inbound request'
    union all
    select 'Conversations', 3, (select count(distinct brand_id) from v_interactions(p_ws, d)
             where event_type in ('replied','meeting_booked','meeting_held','introduction_received','web_inbound')
               and coalesce(outcome,'') not in ('not_interested','wrong_contact'))::bigint,
           'brands', 'Brands with a two-way signal: reply, meeting, introduction or inbound (excludes not-interested and wrong-contact replies)'
    union all
    select 'Proposals', 4, (select count(*) from v_opp_state(p_ws, d) where reached_proposal)::bigint,
           'opportunities', 'Opportunities that reached proposal_sent or a later stage'
    union all
    select 'Signed', 5, (select count(*) from v_opp_state(p_ws, d) where stage = 'partner_confirmed')::bigint,
           'opportunities', 'Opportunities whose latest stage is partner_confirmed'
    union all
    select 'Cash collected', 6,
           case when f_has_payment_records(p_ws)
                then (select coalesce(sum(paid_inr),0) from v_invoices(p_ws, d))::bigint end,
           'INR', 'Payments received on or before the day (null = no payment records in this dataset)'
  ) t(stage, ord, value, unit, definition)
$$;

create or replace function m_campaigns(p_ws text, d date)
returns table (sponsor_campaign_id text, campaign_name text, channel text, warm boolean, status text,
               attempts bigint, brands_touched bigint, conversations bigint, positive_brands bigint,
               meetings bigint, opt_outs bigint, qualified bigint, opps bigint, proposals bigint,
               signed bigint, lost bigint, open_opps bigint, stale_open bigint, signed_value bigint,
               signed_cash_value bigint, open_value bigint, win_rate numeric, median_days_to_sign numeric)
language sql stable as $$
  with i as (select * from v_interactions(p_ws, d)),
       o as (select * from v_opp_state(p_ws, d)),
       q as (select * from v_brand_qual(p_ws, d))
  select c.sponsor_campaign_id, c.campaign_name, c.channel, c.warm, c.status,
    (select count(distinct attempt_id) from i where i.sponsor_campaign_id = c.sponsor_campaign_id),
    (select count(distinct brand_id) from i where i.sponsor_campaign_id = c.sponsor_campaign_id),
    (select count(distinct brand_id) from i where i.sponsor_campaign_id = c.sponsor_campaign_id
       and event_type in ('replied','meeting_booked','meeting_held','introduction_received','web_inbound')
       and coalesce(outcome,'') not in ('not_interested','wrong_contact')),
    (select count(distinct brand_id) from i where i.sponsor_campaign_id = c.sponsor_campaign_id and outcome = 'positive'),
    (select count(distinct brand_id) from i where i.sponsor_campaign_id = c.sponsor_campaign_id and event_type = 'meeting_held'),
    (select count(distinct brand_id) from i where i.sponsor_campaign_id = c.sponsor_campaign_id and event_type = 'opt_out'),
    (select count(*) from q where q.sponsor_campaign_id = c.sponsor_campaign_id and qualification_status = 'qualified'),
    (select count(*) from o where o.sponsor_campaign_id = c.sponsor_campaign_id),
    (select count(*) from o where o.sponsor_campaign_id = c.sponsor_campaign_id and reached_proposal),
    (select count(*) from o where o.sponsor_campaign_id = c.sponsor_campaign_id and stage = 'partner_confirmed'),
    (select count(*) from o where o.sponsor_campaign_id = c.sponsor_campaign_id and stage in ('lost','withdrawn')),
    (select count(*) from o where o.sponsor_campaign_id = c.sponsor_campaign_id and is_open),
    (select count(*) from o where o.sponsor_campaign_id = c.sponsor_campaign_id and is_open and days_in_stage > 14),
    (select coalesce(sum(confirmed_value_inr),0) from o where o.sponsor_campaign_id = c.sponsor_campaign_id and stage = 'partner_confirmed')::bigint,
    (select coalesce(sum(confirmed_value_inr),0) from o where o.sponsor_campaign_id = c.sponsor_campaign_id and stage = 'partner_confirmed' and support_type = 'cash')::bigint,
    (select coalesce(sum(proposed_value_inr),0) from o where o.sponsor_campaign_id = c.sponsor_campaign_id and is_open)::bigint,
    (select case when count(*) filter (where stage in ('partner_confirmed','lost','withdrawn')) = 0 then null
            else round(count(*) filter (where stage = 'partner_confirmed')::numeric
                       / count(*) filter (where stage in ('partner_confirmed','lost','withdrawn')), 3) end
       from o where o.sponsor_campaign_id = c.sponsor_campaign_id),
    (select percentile_cont(0.5) within group (order by (first_confirmed_at::date - created_at::date))::numeric
       from o where o.sponsor_campaign_id = c.sponsor_campaign_id and stage = 'partner_confirmed')
  from v_campaigns(p_ws) c
  order by c.sponsor_campaign_id
$$;

create or replace function m_headline(p_ws text, d date)
returns table (as_of date, target_version text, qualified_brands bigint, qualified_goal int,
               signed_partnerships bigint, signed_goal int, signed_value bigint, signed_cash_value bigint,
               signed_inkind_value bigint, open_opps bigint, open_value bigint, stale_open bigint,
               stale_open_value bigint, withdrawn_after_signing bigint, cash_goal_inr bigint,
               has_payment_records boolean, invoiced_inr bigint, collected_inr bigint,
               overdue_inr bigint, days_to_event int)
language sql stable as $$
  with o as (select * from v_opp_state(p_ws, d)),
       t as (select * from v_target(p_ws, d)),
       inv as (select * from v_invoices(p_ws, d))
  select d, (select target_version from t),
    (select count(*) from v_brand_qual(p_ws, d) where qualification_status = 'qualified'),
    (select qualified_brands_goal from t),
    (select count(*) from o where stage = 'partner_confirmed'),
    (select confirmed_partnerships_goal from t),
    (select coalesce(sum(confirmed_value_inr),0) from o where stage = 'partner_confirmed')::bigint,
    (select coalesce(sum(confirmed_value_inr),0) from o where stage = 'partner_confirmed' and support_type <> 'in_kind')::bigint,
    (select coalesce(sum(confirmed_value_inr),0) from o where stage = 'partner_confirmed' and support_type = 'in_kind')::bigint,
    (select count(*) from o where is_open),
    (select coalesce(sum(proposed_value_inr),0) from o where is_open)::bigint,
    (select count(*) from o where is_open and days_in_stage > 14),
    (select coalesce(sum(proposed_value_inr),0) from o where is_open and days_in_stage > 14)::bigint,
    (select count(*) from o where stage = 'withdrawn' and first_confirmed_at is not null),
    (select cash_goal_inr from t),
    f_has_payment_records(p_ws),
    case when f_has_payment_records(p_ws) then (select coalesce(sum(amount_inr),0) from inv)::bigint end,
    case when f_has_payment_records(p_ws) then (select coalesce(sum(paid_inr),0) from inv)::bigint end,
    case when f_has_payment_records(p_ws) then (select coalesce(sum(outstanding_inr),0) from inv where status = 'overdue')::bigint end,
    ((select event_starts_at::date from v_event(p_ws)) - d)
$$;

-- ---------------------------------------------------------------------------------------
-- Cash forecast to Day 1. Assumption table (A) for how late each segment pays beyond the due
-- date; once this season has paid invoices for a segment, its own average replaces the default.
create or replace function f_seg_default_slip(segment text) returns int
language sql immutable as $$
  select case segment when 'PSU & banks' then 15 when 'FMCG & beverage' then 10
         when 'Fintech & consumer internet' then 5 when 'D2C & apparel' then 3
         when 'Education & careers' then 5 else 7 end
$$;

create or replace function f_seg_slip(p_ws text, d date, p_segment text) returns numeric
language sql stable as $$
  select coalesce(
    (select avg(greatest(0, last_paid_at::date - due_at::date))
       from v_invoices(p_ws, d) i join src_brands b on b.ws = p_ws and b.brand_id = i.brand_id and not b.is_copy
      where i.status = 'paid' and b.segment = p_segment and i.last_paid_at > i.due_at),
    null)
$$;

-- Probability a receivable lands by the cutoff, if payment arrives uniformly within a window
-- of +/- w days around the expected date (A: w = max(7, half the payment terms)).
create or replace function f_p_by(cutoff date, expected date, w numeric) returns numeric
language sql immutable as $$
  select case when w <= 0 then (case when expected <= cutoff then 1 else 0 end)::numeric
              else least(1, greatest(0, ((cutoff - expected) + w) / (2 * w)))::numeric end
$$;

create or replace function m_receivables(p_ws text, d date)
returns table (kind text, ref_id text, opportunity_id text, brand_id text, brand_name text, segment text,
               milestone text, amount_inr bigint, outstanding_inr bigint, issued_at timestamp, due_at timestamp,
               status text, days_overdue int, expected_date date, p_by_day1 numeric, expected_by_day1 bigint,
               vendor_code boolean, po boolean)
language sql stable as $$
  with ev as (select (event_starts_at::date - 1) as cutoff from v_event(p_ws)),
  inv as (
    select i.*, b.segment, b.pay_terms_days,
           coalesce(f_seg_slip(p_ws, d, b.segment), f_seg_default_slip(b.segment)) as slip
    from v_invoices(p_ws, d) i
    left join src_brands b on b.ws = p_ws and b.brand_id = i.brand_id and not b.is_copy
    where i.outstanding_inr > 0
  ),
  inv2 as (
    select inv.*, greatest(d + 1, (due_at::date + round(slip)::int)) as exp_date,
           greatest(7, coalesce(pay_terms_days, 30) / 2.0) as w
    from inv
  ),
  signed_not_invoiced as (
    select o.opportunity_id, o.brand_id, o.brand_name, b.segment, b.pay_terms_days,
           o.confirmed_value_inr - coalesce((select sum(amount_inr) from src_invoices x
              where x.ws = p_ws and not x.is_copy and x.opportunity_id = o.opportunity_id and x.issued_at <= f_cut(d)), 0) as gap,
           o.first_confirmed_at
    from v_opp_state(p_ws, d) o
    left join src_brands b on b.ws = p_ws and b.brand_id = o.brand_id and not b.is_copy
    where o.stage = 'partner_confirmed' and o.support_type <> 'in_kind'
  )
  select 'invoice', invoice_id, opportunity_id, brand_id, brand_name, segment, milestone, amount_inr,
         outstanding_inr, issued_at, due_at, status, days_overdue, exp_date,
         round(f_p_by((select cutoff from ev), exp_date, w), 3),
         round(outstanding_inr * f_p_by((select cutoff from ev), exp_date, w))::bigint,
         vendor_code_at is not null, po_received_at is not null
  from inv2
  union all
  select 'not invoiced', opportunity_id, opportunity_id, brand_id, brand_name, segment, null, gap, gap, null, null,
         'signed, not invoiced', 0,
         (d + 3 + coalesce(pay_terms_days, 30) + f_seg_default_slip(segment)),
         round(f_p_by((select cutoff from ev), (d + 3 + coalesce(pay_terms_days, 30) + f_seg_default_slip(segment)), greatest(7, coalesce(pay_terms_days, 30) / 2.0)), 3),
         round(gap * f_p_by((select cutoff from ev), (d + 3 + coalesce(pay_terms_days, 30) + f_seg_default_slip(segment)), greatest(7, coalesce(pay_terms_days, 30) / 2.0)))::bigint,
         false, false
  from signed_not_invoiced where gap > 0 and f_has_payment_records(p_ws)
$$;

-- Stage win chances for open deals (A, stated on the Data page): used only for the "upside" line,
-- never inside the cash forecast.
create or replace function f_stage_p(stage text, warm boolean) returns numeric
language sql immutable as $$
  select case stage when 'negotiating' then (case when warm then 0.6 else 0.3 end)
                    when 'proposal_sent' then (case when warm then 0.4 else 0.15 end)
                    when 'contacted' then (case when warm then 0.2 else 0.05 end)
                    when 'prospecting' then (case when warm then 0.1 else 0.03 end) else 0 end
$$;

create or replace function m_cash_forecast(p_ws text, d date)
returns table (as_of date, cutoff date, cash_goal_inr bigint, collected_inr bigint, outstanding_inr bigint,
               expected_from_receivables bigint, forecast_by_day1 bigint, at_risk_inr bigint,
               pipeline_open_value bigint, pipeline_upside_by_day1 bigint, gap_to_goal bigint)
language sql stable as $$
  with r as (select * from m_receivables(p_ws, d)),
       ev as (select (event_starts_at::date - 1) as cutoff from v_event(p_ws)),
       col as (select coalesce(sum(paid_inr), 0)::bigint c from v_invoices(p_ws, d)),
       up as (
         select coalesce(sum(proposed_value_inr), 0)::bigint v,
                coalesce(sum(proposed_value_inr * f_stage_p(stage, warm) * 0.5), 0)::bigint u   -- A: half lands by Day 1 if signed now with advance
         from v_opp_state(p_ws, d) where is_open and support_type <> 'in_kind')
  select d, (select cutoff from ev), (select cash_goal_inr from v_target(p_ws, d)),
         (select c from col), (select coalesce(sum(outstanding_inr), 0) from r)::bigint,
         (select coalesce(sum(expected_by_day1), 0) from r)::bigint,
         ((select c from col) + (select coalesce(sum(expected_by_day1), 0) from r))::bigint,
         (select coalesce(sum(outstanding_inr - expected_by_day1), 0) from r)::bigint,
         (select v from up), (select u from up),
         ((select cash_goal_inr from v_target(p_ws, d)) - ((select c from col) + (select coalesce(sum(expected_by_day1), 0) from r)))::bigint
  where f_has_payment_records(p_ws)
$$;

create or replace function m_inventory(p_ws text, d date)
returns table (slot_id text, slot_name text, tier text, night text, units int, list_price_inr bigint,
               sold int, open_bids int, sold_value bigint, list_value bigint, unsold_units int)
language sql stable as $$
  with o as (select * from v_opp_state(p_ws, d))
  select s.slot_id, s.slot_name, s.tier, s.night, s.units, s.list_price_inr,
         (select count(*) from o where o.slot_id = s.slot_id and o.stage = 'partner_confirmed')::int,
         (select count(*) from o where o.slot_id = s.slot_id and o.is_open)::int,
         (select coalesce(sum(confirmed_value_inr), 0) from o where o.slot_id = s.slot_id and o.stage = 'partner_confirmed')::bigint,
         (s.units * s.list_price_inr)::bigint,
         greatest(0, s.units - (select count(*) from o where o.slot_id = s.slot_id and o.stage = 'partner_confirmed'))::int
  from src_inventory s where s.ws = p_ws and not s.is_copy
  order by s.slot_id
$$;

-- Expected cumulative cash for every day from d to the eve of Day 1, with an ~80% band.
-- Same rule as the forecast: each unpaid amount x its chance of having landed by that day.
-- Band: payments treated as independent, +/- 1.28 standard deviations (A).
create or replace function m_cash_projection(p_ws text, d date)
returns table (day date, expected bigint, low bigint, high bigint)
language sql stable as $$
  with r as (
    select r.outstanding_inr::numeric o, r.expected_date, greatest(7, coalesce(b.pay_terms_days, 30) / 2.0) w
    from m_receivables(p_ws, d) r
    left join src_brands b on b.ws = p_ws and b.brand_id = r.brand_id and not b.is_copy),
  col as (select coalesce(sum(paid_inr), 0)::numeric c from v_invoices(p_ws, d)),
  ev as (select (event_starts_at::date - 1) as cutoff from v_event(p_ws)),
  g as (
    select gs::date dd,
      coalesce(sum(r.o * f_p_by(gs::date, r.expected_date, r.w)), 0) e,
      sqrt(coalesce(sum(r.o * r.o * f_p_by(gs::date, r.expected_date, r.w) * (1 - f_p_by(gs::date, r.expected_date, r.w))), 0)) sd
    from generate_series(d, (select cutoff from ev), interval '1 day') gs left join r on true
    group by gs)
  select dd, ((select c from col) + e)::bigint, greatest((select c from col), (select c from col) + e - 1.28 * sd)::bigint,
         ((select c from col) + e + 1.28 * sd)::bigint
  from g where f_has_payment_records(p_ws) order by dd
$$;

-- Budget, spend to date and current owner per campaign. Null budget/spend = not recorded.
create or replace function m_campaign_budget(p_ws text)
returns table (sponsor_campaign_id text, campaign_name text, owner_name text, budget_inr bigint, spent_inr bigint, budget_used numeric)
language sql stable as $$
  select c.sponsor_campaign_id, c.campaign_name, coalesce(m.owner_name, c.owner_name), m.budget_inr, m.spent_inr,
         case when m.budget_inr > 0 then round(m.spent_inr::numeric / m.budget_inr, 3) end
  from src_campaigns c left join app_campaign_meta m on m.ws = c.ws and m.sponsor_campaign_id = c.sponsor_campaign_id
  where c.ws = p_ws and not c.is_copy order by 1
$$;
