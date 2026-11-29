-- Source tables keep every row exactly as loaded (including import copies).
-- is_copy marks a row whose stable ID already appeared earlier in the same table.
-- All timestamps are India time (Asia/Kolkata) stored without zone, as in the workbook.

create table if not exists workspace (
  ws text primary key,
  label text not null,
  kind text not null,              -- 'original' | 'simulated'
  description text,
  loaded_at timestamp not null default now(),
  source_file text
);

create table if not exists src_event (
  ws text not null, event_name text, history_start date, history_end date,
  event_starts_at timestamp, event_ends_at timestamp, timezone text, currency text, fictional boolean
);

create table if not exists src_targets (
  ws text not null, effective_at timestamp not null, qualified_brands_goal int,
  confirmed_partnerships_goal int, target_version text,
  cash_goal_inr bigint                -- extension: only in simulated workspaces
);

create table if not exists src_brands (
  ws text not null, brand_id text not null, brand_name text, industry text, owner_name text,
  created_at timestamp, owner_id text,
  segment text, pay_terms_days int, is_returning boolean,   -- extension columns (simulated)
  is_copy boolean not null default false, row_no int
);

create table if not exists src_contacts (
  ws text not null, contact_id text not null, contact_name text, job_title text, brand_name text,
  created_at timestamp, brand_id text,
  is_copy boolean not null default false, row_no int
);

create table if not exists src_campaigns (
  ws text not null, sponsor_campaign_id text not null, campaign_name text, channel text, objective text,
  audience text, owner_name text, planned_start_at timestamp, planned_end_at timestamp,
  created_at timestamp, owner_id text,
  is_copy boolean not null default false, row_no int
);

create table if not exists src_interactions (
  ws text not null, interaction_id text not null, brand_name text, contact_name text, campaign_name text,
  channel text, event_type text, outcome text, summary text, occurred_at timestamp,
  attempt_id text, origin_interaction_id text, brand_id text, contact_id text,
  sponsor_campaign_id text, owner_id text,
  is_copy boolean not null default false, row_no int
);

create table if not exists src_qualification (
  ws text not null, history_id text not null, brand_name text, qualification_status text, reason text,
  source_campaign_name text, effective_at timestamp, brand_id text, sponsor_campaign_id text,
  is_copy boolean not null default false, row_no int
);

create table if not exists src_opportunities (
  ws text not null, opportunity_id text not null, opportunity_name text, brand_name text,
  primary_contact_name text, originating_campaign_name text, support_type text, created_at timestamp,
  brand_id text, primary_contact_id text, sponsor_campaign_id text,
  slot_id text,                                             -- extension (simulated)
  is_copy boolean not null default false, row_no int
);

create table if not exists src_opp_history (
  ws text not null, history_id text not null, opportunity_name text, brand_name text, stage text,
  proposed_value_inr bigint, confirmed_value_inr bigint, owner_name text, effective_at timestamp,
  opportunity_id text, brand_id text, owner_id text,
  is_copy boolean not null default false, row_no int
);

create table if not exists src_activations (
  ws text not null, activation_id text not null, brand_name text, opportunity_name text,
  attendee_campaign_name text, activation_note text, linked_at timestamp, brand_id text,
  opportunity_id text, attendee_campaign_id text,
  is_copy boolean not null default false, row_no int
);

-- Extension tables: only populated in simulated workspaces. The original dataset has no
-- invoice or payment records, so cash collected is unknown there.
create table if not exists src_inventory (
  ws text not null, slot_id text not null, slot_name text, tier text, night text,
  list_price_inr bigint, units int, cash_only boolean,
  is_copy boolean not null default false, row_no int
);

create table if not exists src_invoices (
  ws text not null, invoice_id text not null, opportunity_id text, brand_id text, milestone text,
  amount_inr bigint, gst_inr bigint, issued_at timestamp, due_at timestamp,
  po_received_at timestamp, vendor_code_at timestamp,
  is_copy boolean not null default false, row_no int
);

create table if not exists src_payments (
  ws text not null, payment_id text not null, invoice_id text, received_at timestamp,
  amount_inr bigint, method text,
  is_copy boolean not null default false, row_no int
);

-- App tables (kept across data uploads).
create table if not exists app_task (
  id serial primary key, ws text not null, title text not null, detail text,
  status text not null default 'todo',          -- todo | doing | blocked | done
  priority text not null default 'P1',
  owner_name text, due_date date, sponsor_campaign_id text, brand_id text, opportunity_id text,
  source text not null default 'manual',        -- manual | rule | analyst (confirmed)
  evidence text,
  created_at timestamp not null default now(), updated_at timestamp not null default now()
);

create table if not exists app_decision (
  id serial primary key, ws text not null, call text not null, subject text not null, reasoning text,
  data_as_of date, source text not null default 'manual', created_at timestamp not null default now()
);

create table if not exists app_threshold (
  ws text not null, rule_id text not null, value numeric not null, min_sample int not null,
  primary key (ws, rule_id)
);

create table if not exists app_campaign_meta (
  ws text not null, sponsor_campaign_id text not null, status text not null default 'active',
  notes text, primary key (ws, sponsor_campaign_id)
);

create table if not exists app_change_log (
  id serial primary key, ws text not null, at timestamp not null default now(),
  actor text not null, action text not null, detail text
);

create table if not exists app_eval_run (
  id serial primary key, ws text, at timestamp not null default now(), suite text not null,
  passed int not null, total int not null, detail jsonb
);

-- Campaign budgets, spend to date and owner reassignment (editable on Execute; seeded for the simulated season).
alter table app_campaign_meta add column if not exists budget_inr bigint;
alter table app_campaign_meta add column if not exists spent_inr bigint;
alter table app_campaign_meta add column if not exists owner_name text;
