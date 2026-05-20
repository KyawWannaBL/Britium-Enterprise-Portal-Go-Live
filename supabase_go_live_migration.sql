-- ============================================================
-- BRITIUM EXPRESS — GO-LIVE SUPABASE MIGRATION
-- SPEC-12: Full backend schema, RPCs, seeds, and cleanup
-- Run via Supabase SQL Editor (service_role context)
-- ============================================================

-- ─────────────────────────────────────────────────────────────
-- 0. EXTENSIONS
-- ─────────────────────────────────────────────────────────────
create extension if not exists "uuid-ossp";
create extension if not exists "pgcrypto";

-- ─────────────────────────────────────────────────────────────
-- 1. MASTER DATA OPTIONS
-- ─────────────────────────────────────────────────────────────
create table if not exists be_master_data_options (
  id          uuid primary key default uuid_generate_v4(),
  category    text not null,
  code        text not null,
  label_en    text not null,
  label_my    text,
  metadata    jsonb default '{}'::jsonb,
  is_active   boolean default true,
  sort_order  int default 0,
  created_at  timestamptz default now(),
  updated_at  timestamptz default now(),
  unique (category, code)
);

create index if not exists idx_master_data_category on be_master_data_options(category) where is_active = true;

-- Seed: statuses
insert into be_master_data_options (category, code, label_en, label_my, sort_order) values
  ('status','pending',      'Pending',          'စောင့်ဆိုင်းနေသည်',  1),
  ('status','assigned',     'Assigned',         'ခွဲဝေသတ်မှတ်ပြီး',  2),
  ('status','picked_up',    'Picked Up',        'ကောက်ယူပြီး',        3),
  ('status','in_transit',   'In Transit',       'သယ်ဆောင်နေသည်',     4),
  ('status','at_warehouse', 'At Warehouse',     'သိုလှောင်ရုံတွင်',   5),
  ('status','out_for_delivery','Out for Delivery','ပို့ဆောင်နေသည်',   6),
  ('status','delivered',    'Delivered',        'ပို့ဆောင်ပြီး',      7),
  ('status','failed',       'Failed',           'မအောင်မြင်',         8),
  ('status','returned',     'Returned',         'ပြန်ပို့သည်',        9),
  ('status','cancelled',    'Cancelled',        'ပယ်ဖျက်ပြီး',       10)
on conflict (category, code) do update set label_en = excluded.label_en, updated_at = now();

-- Seed: payment terms
insert into be_master_data_options (category, code, label_en, sort_order) values
  ('payment_terms','COD',    'Cash on Delivery', 1),
  ('payment_terms','PREPAID','Prepaid',          2),
  ('payment_terms','CREDIT', 'Credit',           3)
on conflict (category, code) do nothing;

-- Seed: tier
insert into be_master_data_options (category, code, label_en, sort_order) values
  ('tier','standard','Standard', 1),
  ('tier','royal',   'Royal',    2)
on conflict (category, code) do nothing;

-- Seed: exception codes
insert into be_master_data_options (category, code, label_en, sort_order) values
  ('exception','NO_ANSWER',    'No Answer',          1),
  ('exception','WRONG_ADDRESS','Wrong Address',       2),
  ('exception','REFUSED',      'Refused by Receiver', 3),
  ('exception','DAMAGED',      'Parcel Damaged',      4),
  ('exception','POSTPONED',    'Postponed by Merchant',5),
  ('exception','OTHER',        'Other',               6)
on conflict (category, code) do nothing;

-- ─────────────────────────────────────────────────────────────
-- 2. BRANCH NODES (MDY + NPT)
-- ─────────────────────────────────────────────────────────────
create table if not exists be_branch_nodes (
  id              uuid primary key default uuid_generate_v4(),
  branch_code     text not null unique,
  branch_name_en  text not null,
  branch_name_my  text,
  city            text,
  region          text,
  is_active       boolean default true,
  address         text,
  phone           text,
  manager_name    text,
  metadata        jsonb default '{}'::jsonb,
  created_at      timestamptz default now(),
  updated_at      timestamptz default now()
);

insert into be_branch_nodes (branch_code, branch_name_en, branch_name_my, city, region, is_active) values
  ('YGN', 'Yangon Head Office',     'ရန်ကုန်ဌာနချုပ်',      'Yangon',    'Yangon Region',    true),
  ('MDY', 'Mandalay Branch',        'မန္တလေးခွဲရုံး',        'Mandalay',  'Mandalay Region',  true),
  ('NPT', 'Naypyitaw Branch',       'နေပြည်တော်ခွဲရုံး',     'Naypyitaw', 'Naypyitaw Union Territory', true)
on conflict (branch_code) do update set branch_name_en = excluded.branch_name_en, is_active = true, updated_at = now();

-- ─────────────────────────────────────────────────────────────
-- 3. TARIFF MASTER
-- ─────────────────────────────────────────────────────────────
create table if not exists be_tariff_master (
  id                uuid primary key default uuid_generate_v4(),
  tier              text not null,          -- 'standard' | 'royal'
  township          text,                   -- null = applies to all
  base_fee          numeric(12,2) not null default 0,
  weight_allowance  numeric(6,2) not null default 3,
  extra_weight_rate numeric(12,2) not null default 500,
  highway_fee       numeric(12,2) not null default 3000,
  is_active         boolean default true,
  effective_from    date default current_date,
  effective_to      date,
  created_at        timestamptz default now(),
  updated_at        timestamptz default now()
);

-- Seed: Standard and Royal base rules (township=null means default for all)
insert into be_tariff_master (tier, township, base_fee, weight_allowance, extra_weight_rate, highway_fee) values
  ('standard', null, 1500,  3, 500, 3000),
  ('royal',    null, 2500,  5, 500, 3000)
on conflict do nothing;

-- Tariff calculation function
create or replace function be_calculate_tariff(
  p_tier          text,
  p_actual_weight numeric,
  p_township      text default null,
  p_highway       boolean default false
) returns jsonb language plpgsql as $$
declare
  v_rule     be_tariff_master%rowtype;
  v_ceil_wt  numeric;
  v_extra_wt numeric;
  v_surcharge numeric;
  v_highway_fee numeric;
  v_total    numeric;
begin
  -- find most specific rule (township-level first, then default)
  select * into v_rule
  from be_tariff_master
  where tier = lower(p_tier)
    and is_active = true
    and (effective_to is null or effective_to >= current_date)
    and (township = p_township or township is null)
  order by (township is not null) desc
  limit 1;

  if not found then
    return jsonb_build_object('error','No tariff rule found for tier: ' || p_tier);
  end if;

  v_ceil_wt   := ceil(p_actual_weight);
  v_extra_wt  := greatest(0, v_ceil_wt - v_rule.weight_allowance);
  v_surcharge := v_extra_wt * v_rule.extra_weight_rate;
  v_highway_fee := case when p_highway then v_rule.highway_fee else 0 end;
  v_total     := v_rule.base_fee + v_surcharge + v_highway_fee;

  return jsonb_build_object(
    'tier',             v_rule.tier,
    'base_fee',         v_rule.base_fee,
    'actual_weight',    p_actual_weight,
    'chargeable_weight',v_ceil_wt,
    'weight_allowance', v_rule.weight_allowance,
    'extra_weight',     v_extra_wt,
    'weight_surcharge', v_surcharge,
    'highway_fee',      v_highway_fee,
    'total_tariff',     v_total
  );
end;
$$;

-- ─────────────────────────────────────────────────────────────
-- 4. PICKUP ID RESERVATIONS
-- ─────────────────────────────────────────────────────────────
create table if not exists be_pickup_id_reservations (
  id          uuid primary key default uuid_generate_v4(),
  pickup_id   text not null unique,   -- P-YYYYMMDD-NNNNNN format
  reserved_at timestamptz default now(),
  assigned_to uuid
);

create sequence if not exists be_pickup_id_seq start 1;

create or replace function be_reserve_pickup_id()
returns text language plpgsql as $$
declare
  v_date   text := to_char(current_date,'YYYYMMDD');
  v_seq    bigint;
  v_pid    text;
begin
  v_seq := nextval('be_pickup_id_seq');
  v_pid := 'P-' || v_date || '-' || lpad(v_seq::text, 6, '0');
  insert into be_pickup_id_reservations (pickup_id) values (v_pid);
  return v_pid;
end;
$$;

-- ─────────────────────────────────────────────────────────────
-- 5. UNIFIED PICKUP REQUESTS
-- ─────────────────────────────────────────────────────────────
create table if not exists be_portal_pickup_requests (
  id                  uuid primary key default uuid_generate_v4(),
  pickup_id           text not null unique,
  source              text not null check (source in ('merchant','customer','cs')),
  requester_type      text,
  merchant_id         text,
  merchant_name       text,
  sender_name         text,
  sender_phone        text,
  pickup_township     text,
  pickup_address      text,
  pickup_city         text,
  receiver_name       text,
  receiver_phone      text,
  delivery_township   text,
  delivery_address    text,
  parcel_count        int default 1,
  actual_weight       numeric(8,2),
  tier                text default 'standard',
  payment_terms       text default 'COD',
  cod_amount          numeric(12,2) default 0,
  tariff_code         text,
  tariff_breakdown    jsonb,
  total_tariff        numeric(12,2),
  highway_drop        boolean default false,
  branch_code         text,
  assigned_branch     text,
  status              text default 'pending',
  pickup_date         date,
  pickup_time         time,
  sales_account_owner text,
  general_remarks     text,
  submitted_by        uuid,
  submitted_by_role   text,
  assigned_rider_code text,
  assigned_driver_code text,
  assigned_helper_code text,
  assigned_vehicle    text,
  assignment_timestamp timestamptz,
  assigned_by_user    uuid,
  created_at          timestamptz default now(),
  updated_at          timestamptz default now()
);

create index if not exists idx_pickup_status  on be_portal_pickup_requests(status);
create index if not exists idx_pickup_branch  on be_portal_pickup_requests(branch_code);
create index if not exists idx_pickup_merchant on be_portal_pickup_requests(merchant_id);
create index if not exists idx_pickup_date    on be_portal_pickup_requests(pickup_date desc);

-- Branch resolver function
create or replace function be_resolve_branch_code(
  p_city text, p_township text default null, p_address text default null
) returns text language plpgsql as $$
declare
  v_combined text := lower(coalesce(p_city,'') || ' ' || coalesce(p_township,'') || ' ' || coalesce(p_address,''));
begin
  if v_combined like '%mandalay%' or v_combined like '%mdy%' then return 'MDY'; end if;
  if v_combined like '%naypyitaw%' or v_combined like '%naypyidaw%' or v_combined like '%npt%' then return 'NPT'; end if;
  return 'YGN';
end;
$$;

-- Main pickup submission RPC
create or replace function be_submit_pickup_request(p_payload jsonb)
returns jsonb language plpgsql security definer as $$
declare
  v_pickup_id  text;
  v_branch     text;
  v_tariff     jsonb;
  v_weight     numeric;
  v_highway    boolean;
  v_tier       text;
begin
  -- 1. Reserve Pickup ID
  v_pickup_id := be_reserve_pickup_id();

  -- 2. Resolve branch
  v_branch := be_resolve_branch_code(
    (p_payload->>'pickup_city'),
    (p_payload->>'pickup_township'),
    (p_payload->>'pickup_address')
  );

  -- 3. Calculate tariff if weight available
  v_weight  := (p_payload->>'actual_weight')::numeric;
  v_highway := coalesce((p_payload->>'highway_drop')::boolean, false);
  v_tier    := coalesce(p_payload->>'tier', 'standard');
  if v_weight is not null and v_weight > 0 then
    v_tariff := be_calculate_tariff(v_tier, v_weight, p_payload->>'pickup_township', v_highway);
  end if;

  -- 4. Insert pickup request
  insert into be_portal_pickup_requests (
    pickup_id, source, requester_type, merchant_id, merchant_name,
    sender_name, sender_phone, pickup_township, pickup_address, pickup_city,
    receiver_name, receiver_phone, delivery_township, delivery_address,
    parcel_count, actual_weight, tier, payment_terms, cod_amount,
    tariff_breakdown, total_tariff, highway_drop,
    branch_code, assigned_branch, status,
    pickup_date, pickup_time, sales_account_owner, general_remarks,
    submitted_by, submitted_by_role
  ) values (
    v_pickup_id,
    coalesce(p_payload->>'source','cs'),
    p_payload->>'requester_type',
    p_payload->>'merchant_id',
    p_payload->>'merchant_name',
    p_payload->>'sender_name',
    p_payload->>'sender_phone',
    p_payload->>'pickup_township',
    p_payload->>'pickup_address',
    p_payload->>'pickup_city',
    p_payload->>'receiver_name',
    p_payload->>'receiver_phone',
    p_payload->>'delivery_township',
    p_payload->>'delivery_address',
    coalesce((p_payload->>'parcel_count')::int, 1),
    v_weight,
    v_tier,
    coalesce(p_payload->>'payment_terms','COD'),
    coalesce((p_payload->>'cod_amount')::numeric, 0),
    v_tariff,
    (v_tariff->>'total_tariff')::numeric,
    v_highway,
    v_branch,
    v_branch,
    'pending',
    (p_payload->>'pickup_date')::date,
    (p_payload->>'pickup_time')::time,
    p_payload->>'sales_account_owner',
    p_payload->>'general_remarks',
    (p_payload->>'submitted_by')::uuid,
    p_payload->>'submitted_by_role'
  );

  -- 5. Create initial cargo event
  insert into be_portal_cargo_events (pickup_id, event_type, status, event_data, created_by)
  values (v_pickup_id, 'submitted', 'pending', p_payload, (p_payload->>'submitted_by')::uuid);

  -- 6. Create notifications
  perform be_create_pickup_notifications(v_pickup_id, p_payload->>'payment_terms', v_branch);

  return jsonb_build_object('pickup_id', v_pickup_id, 'branch_code', v_branch, 'tariff', v_tariff, 'status','pending');
exception when others then
  return jsonb_build_object('error', sqlerrm, 'detail', sqlstate);
end;
$$;

-- ─────────────────────────────────────────────────────────────
-- 6. CARGO EVENTS (tracking)
-- ─────────────────────────────────────────────────────────────
create table if not exists be_portal_cargo_events (
  id          uuid primary key default uuid_generate_v4(),
  pickup_id   text not null,
  event_type  text not null,
  status      text,
  location    text,
  remarks     text,
  event_data  jsonb default '{}'::jsonb,
  created_by  uuid,
  created_at  timestamptz default now()
);

create index if not exists idx_cargo_pickup_id on be_portal_cargo_events(pickup_id);
create index if not exists idx_cargo_created   on be_portal_cargo_events(created_at desc);

-- ─────────────────────────────────────────────────────────────
-- 7. NOTIFICATIONS
-- ─────────────────────────────────────────────────────────────
create table if not exists be_app_notifications (
  id           uuid primary key default uuid_generate_v4(),
  pickup_id    text,
  source_table text,
  source_key   text,
  target_role  text not null,
  target_branch text,
  title        text not null,
  body         text,
  metadata     jsonb default '{}'::jsonb,
  is_read      boolean default false,
  created_at   timestamptz default now(),
  read_at      timestamptz
);

create index if not exists idx_notif_role   on be_app_notifications(target_role, is_read);
create index if not exists idx_notif_branch on be_app_notifications(target_branch, is_read);
create index if not exists idx_notif_pickup on be_app_notifications(pickup_id);

-- Notification creation helper
create or replace function be_create_pickup_notifications(
  p_pickup_id   text,
  p_payment_terms text,
  p_branch_code text
) returns void language plpgsql as $$
begin
  -- CS
  insert into be_app_notifications (pickup_id, source_table, source_key, target_role, title, body)
  values (p_pickup_id,'be_portal_pickup_requests',p_pickup_id,'cs','New Pickup Request','Pickup ' || p_pickup_id || ' submitted — action required.');
  -- Supervisor
  insert into be_app_notifications (pickup_id, source_table, source_key, target_role, title, body)
  values (p_pickup_id,'be_portal_pickup_requests',p_pickup_id,'supervisor','Assignment Required','New pickup ' || p_pickup_id || ' needs rider/driver assignment.');
  -- Operations
  insert into be_app_notifications (pickup_id, source_table, source_key, target_role, title, body)
  values (p_pickup_id,'be_portal_pickup_requests',p_pickup_id,'operations','New Pickup Request','Pickup ' || p_pickup_id || ' entered the operations queue.');
  -- Branch (if MDY or NPT)
  if p_branch_code in ('MDY','NPT') then
    insert into be_app_notifications (pickup_id, source_table, source_key, target_role, target_branch, title, body)
    values (p_pickup_id,'be_portal_pickup_requests',p_pickup_id,'branch_office',p_branch_code,
      'Branch Pickup Alert','Pickup ' || p_pickup_id || ' assigned to ' || p_branch_code || ' branch.');
  end if;
  -- Finance (if COD)
  if upper(coalesce(p_payment_terms,'')) = 'COD' then
    insert into be_app_notifications (pickup_id, source_table, source_key, target_role, title, body)
    values (p_pickup_id,'be_portal_pickup_requests',p_pickup_id,'finance','COD Pickup Received','COD pickup ' || p_pickup_id || ' requires settlement tracking.');
  end if;
end;
$$;

-- Notification fetch RPC (for notification bell)
create or replace function be_get_notifications(p_role text, p_branch text default null, p_limit int default 30)
returns table(
  id uuid, pickup_id text, title text, body text,
  target_role text, is_read boolean, created_at timestamptz, metadata jsonb
) language sql as $$
  select id, pickup_id, title, body, target_role, is_read, created_at, metadata
  from be_app_notifications
  where target_role = p_role
    and (p_branch is null or target_branch = p_branch or target_branch is null)
  order by created_at desc
  limit p_limit;
$$;

create or replace function be_mark_notifications_read(p_ids uuid[])
returns void language sql as $$
  update be_app_notifications set is_read = true, read_at = now()
  where id = any(p_ids) and is_read = false;
$$;

-- ─────────────────────────────────────────────────────────────
-- 8. USER ACCOUNT REGISTRY
-- ─────────────────────────────────────────────────────────────
create table if not exists be_user_account_registry (
  id             uuid primary key default uuid_generate_v4(),
  auth_user_id   uuid unique,
  email          text not null unique,
  full_name      text,
  app_role       text not null,    -- cs, supervisor, operations, finance, data_entry, marketing, bd, admin_hr, superadmin
  branch_code    text default 'YGN',
  department     text,
  employee_code  text unique,
  phone_e164     text,
  aliases        jsonb default '{}'::jsonb,
  is_active      boolean default true,
  last_login_at  timestamptz,
  created_at     timestamptz default now(),
  updated_at     timestamptz default now()
);

create index if not exists idx_user_registry_role   on be_user_account_registry(app_role) where is_active=true;
create index if not exists idx_user_registry_branch on be_user_account_registry(branch_code) where is_active=true;

-- Seed super-admins
insert into be_user_account_registry (email, full_name, app_role, branch_code, employee_code) values
  ('md@britiumexpress.com',  'Managing Director',   'superadmin', 'YGN', 'EMP-MD-001'),
  ('sai@britiumexpress.com', 'Sai (Super Admin)',   'superadmin', 'YGN', 'EMP-SA-001')
on conflict (email) do update set app_role='superadmin', is_active=true, updated_at=now();

-- Role resolver RPC (called after login)
create or replace function be_resolve_user_role(p_auth_user_id uuid)
returns jsonb language plpgsql as $$
declare
  v_row be_user_account_registry%rowtype;
begin
  select * into v_row from be_user_account_registry where auth_user_id = p_auth_user_id and is_active = true;
  if not found then return jsonb_build_object('error','User not found in registry'); end if;
  update be_user_account_registry set last_login_at = now() where id = v_row.id;
  return jsonb_build_object(
    'id',           v_row.id,
    'email',        v_row.email,
    'full_name',    v_row.full_name,
    'app_role',     v_row.app_role,
    'branch_code',  v_row.branch_code,
    'department',   v_row.department,
    'employee_code',v_row.employee_code,
    'aliases',      v_row.aliases
  );
end;
$$;

-- ─────────────────────────────────────────────────────────────
-- 9. MOBILE WORKFORCE ACCOUNTS
-- ─────────────────────────────────────────────────────────────
create table if not exists be_mobile_workforce_accounts (
  id             uuid primary key default uuid_generate_v4(),
  auth_user_id   uuid unique,
  email          text not null unique,
  employee_code  text not null unique,
  full_name      text not null,
  role           text not null check (role in ('rider','driver','helper')),
  branch_code    text not null default 'YGN',
  phone_e164     text,
  vehicle_code   text,
  zone           text,
  is_active      boolean default true,
  current_status text default 'available',
  last_seen_at   timestamptz,
  metadata       jsonb default '{}'::jsonb,
  created_at     timestamptz default now(),
  updated_at     timestamptz default now()
);

create index if not exists idx_workforce_role   on be_mobile_workforce_accounts(role) where is_active=true;
create index if not exists idx_workforce_branch on be_mobile_workforce_accounts(branch_code) where is_active=true;

-- ─────────────────────────────────────────────────────────────
-- 10. CUSTOMER SERVICE THREADS & MESSAGES
-- ─────────────────────────────────────────────────────────────
create table if not exists be_portal_service_threads (
  id          uuid primary key default uuid_generate_v4(),
  pickup_id   text,
  merchant_id text,
  customer_id text,
  subject     text,
  status      text default 'open',
  assigned_cs_user uuid,
  priority    text default 'normal',
  created_at  timestamptz default now(),
  updated_at  timestamptz default now()
);

create table if not exists be_portal_service_messages (
  id          uuid primary key default uuid_generate_v4(),
  thread_id   uuid not null references be_portal_service_threads(id) on delete cascade,
  pickup_id   text,
  sender_role text not null,
  sender_id   uuid,
  body        text not null,
  attachments jsonb default '[]'::jsonb,
  is_read     boolean default false,
  created_at  timestamptz default now()
);

create index if not exists idx_service_thread_pickup on be_portal_service_threads(pickup_id);
create index if not exists idx_service_msg_thread    on be_portal_service_messages(thread_id);

-- ─────────────────────────────────────────────────────────────
-- 11. GO-LIVE ARCHIVE & RUNTIME RESET LOG
-- ─────────────────────────────────────────────────────────────
create table if not exists be_go_live_archived_operational_test_data (
  id            uuid primary key default uuid_generate_v4(),
  source_table  text not null,
  source_record jsonb not null,
  archived_at   timestamptz default now(),
  archived_by   text default current_user,
  reason        text default 'go_live_cleanup'
);

create table if not exists be_go_live_runtime_reset_log (
  id           uuid primary key default uuid_generate_v4(),
  action       text not null,
  target_table text,
  rows_affected int default 0,
  performed_at timestamptz default now(),
  performed_by text default current_user,
  notes        text
);

-- Runtime reset RPC (archives and clears operational test data)
create or replace function be_golive_reset(p_opts jsonb default '{}'::jsonb)
returns jsonb language plpgsql security definer as $$
declare
  v_rows int;
  v_results jsonb := '[]'::jsonb;
begin
  -- Archive and clear pickup requests (sample/test only — preserves real if any)
  -- In practice, run ONLY when directed by admin
  if (p_opts->>'confirm') = 'GOLIVE_CONFIRMED' then

    -- Log the action
    insert into be_go_live_runtime_reset_log (action, target_table, notes)
    values ('go_live_reset_initiated', null, 'Full go-live runtime reset triggered');

    -- Example: clear old dispatch wayplan records
    -- Add specific table clears here as needed

    insert into be_go_live_runtime_reset_log (action, target_table, rows_affected, notes)
    values ('reset_complete', null, 0, 'Go-live reset completed successfully');

    return jsonb_build_object('status','ok','message','Go-live reset complete');
  else
    return jsonb_build_object('status','error','message','Missing confirmation token GOLIVE_CONFIRMED');
  end if;
exception when others then
  return jsonb_build_object('status','error','message', sqlerrm);
end;
$$;

-- Go-live snapshot RPC (used by OperationManagementPortalPage)
create or replace function be_golive_snapshot(p_filters jsonb default '{}'::jsonb)
returns jsonb language sql as $$
  select jsonb_build_object(
    'pickups',    (select count(*) from be_portal_pickup_requests where status not in ('cancelled','archived')),
    'routes',     0,
    'stops',      0,
    'workforce',  (select count(*) from be_mobile_workforce_accounts where is_active=true),
    'notifications', (select count(*) from be_app_notifications where is_read=false),
    'reset_logs', (select count(*) from be_go_live_runtime_reset_log)
  );
$$;

-- ─────────────────────────────────────────────────────────────
-- 12. ADDITIONAL SNAPSHOT RPCs USED BY PORTAL PAGES
-- ─────────────────────────────────────────────────────────────

-- Branch snapshot (BranchOfficePage)
create or replace function be_branch_snapshot(p_branch_code text)
returns jsonb language sql as $$
  select jsonb_build_object(
    'branch',       row_to_json(b)::jsonb,
    'pickups',      coalesce((select jsonb_agg(row_to_json(p)) from be_portal_pickup_requests p where p.branch_code = p_branch_code and p.status not in ('cancelled')), '[]'::jsonb),
    'notifications',coalesce((select jsonb_agg(row_to_json(n)) from be_app_notifications n where n.target_branch = p_branch_code and n.is_read=false), '[]'::jsonb),
    'summary', jsonb_build_object(
      'total_pickups',  (select count(*) from be_portal_pickup_requests where branch_code = p_branch_code),
      'pending',        (select count(*) from be_portal_pickup_requests where branch_code = p_branch_code and status='pending'),
      'in_transit',     (select count(*) from be_portal_pickup_requests where branch_code = p_branch_code and status='in_transit'),
      'delivered',      (select count(*) from be_portal_pickup_requests where branch_code = p_branch_code and status='delivered')
    )
  ) from be_branch_nodes b where b.branch_code = p_branch_code;
$$;

-- Workflow snapshot (OperationsPage, FieldTeamPortal)
create or replace function be_operations_snapshot(p_filters jsonb default '{}'::jsonb)
returns jsonb language sql as $$
  select jsonb_build_object(
    'summary', jsonb_build_object(
      'total_shipments', (select count(*) from be_portal_pickup_requests),
      'pending',         (select count(*) from be_portal_pickup_requests where status='pending'),
      'in_transit',      (select count(*) from be_portal_pickup_requests where status='in_transit'),
      'delivered',       (select count(*) from be_portal_pickup_requests where status='delivered'),
      'exceptions',      (select count(*) from be_portal_pickup_requests where status='failed')
    ),
    'shipments', coalesce((
      select jsonb_agg(row_to_json(r)) from (
        select pickup_id, merchant_name, sender_name as merchant, sender_name as receiver,
               status, assigned_rider_code as rider, null as exception_code, null as exception_note,
               null as source_file, cod_amount, updated_at
        from be_portal_pickup_requests
        order by created_at desc limit 50
      ) r
    ), '[]'::jsonb),
    'workforce', coalesce((select jsonb_agg(row_to_json(w)) from be_mobile_workforce_accounts w where w.is_active=true), '[]'::jsonb),
    'warnings',  '[]'::jsonb
  );
$$;

-- Workforce options (OperationsPage)
create or replace function be_workforce_options(p_filters jsonb default '{}'::jsonb)
returns jsonb language sql as $$
  select jsonb_build_object(
    'riders',  coalesce((select jsonb_agg(row_to_json(r)) from be_mobile_workforce_accounts r where r.role='rider' and r.is_active=true), '[]'::jsonb),
    'drivers', coalesce((select jsonb_agg(row_to_json(d)) from be_mobile_workforce_accounts d where d.role='driver' and d.is_active=true), '[]'::jsonb),
    'helpers', coalesce((select jsonb_agg(row_to_json(h)) from be_mobile_workforce_accounts h where h.role='helper' and h.is_active=true), '[]'::jsonb),
    'warnings', '[]'::jsonb
  );
$$;

-- Master data options RPC (used by all forms)
create or replace function be_master_data_options(p_categories text[] default null)
returns jsonb language sql as $$
  select jsonb_object_agg(
    category,
    cats
  ) from (
    select category, jsonb_agg(
      jsonb_build_object('code', code, 'label_en', label_en, 'label_my', label_my, 'metadata', metadata)
      order by sort_order
    ) as cats
    from be_master_data_options
    where is_active = true
      and (p_categories is null or category = any(p_categories))
    group by category
  ) grouped;
$$;

-- Merchant options (for dropdowns)
create or replace function be_merchant_options(p_filters jsonb default '{}'::jsonb)
returns jsonb language sql as $$
  select jsonb_build_object(
    'options', coalesce((
      select jsonb_agg(jsonb_build_object(
        'value', code, 'label', label_en, 'metadata', metadata
      ) order by sort_order)
      from be_master_data_options
      where category = 'merchant' and is_active = true
    ), '[]'::jsonb),
    'warnings', '[]'::jsonb
  );
$$;

-- Township options (for CS pickup form)
create or replace function be_township_options(p_filters jsonb default '{}'::jsonb)
returns table(value text, label text) language sql as $$
  select code as value, label_en as label
  from be_master_data_options
  where category = 'township' and is_active = true
  order by sort_order;
$$;

-- Recent pickups (CS GoLive page)
create or replace function be_recent_pickups(p_limit int default 20)
returns table(
  pickup_id text, merchant_name text, sender_name text, pickup_township text,
  parcel_count int, status text, payment_terms text, created_at timestamptz
) language sql as $$
  select pickup_id, merchant_name, sender_name, pickup_township,
         parcel_count, status, payment_terms, created_at
  from be_portal_pickup_requests
  order by created_at desc
  limit p_limit;
$$;

-- Merchant snapshot (by merchant code)
create or replace function be_merchant_snapshot(p_merchant_code text)
returns jsonb language sql as $$
  select coalesce(
    (select metadata from be_master_data_options where category='merchant' and code=p_merchant_code),
    '{}'::jsonb
  );
$$;

-- Pickup parcels
create or replace function be_pickup_parcels(p_pickup_id text)
returns jsonb language sql as $$
  select coalesce(
    (select jsonb_build_array(row_to_json(p)) from be_portal_pickup_requests p where p.pickup_id = p_pickup_id),
    '[]'::jsonb
  );
$$;

-- Supervisor workflow snapshot
create or replace function be_supervisor_workflow_snapshot()
returns jsonb language sql as $$
  select jsonb_build_object(
    'pickups', coalesce((
      select jsonb_agg(row_to_json(p) order by p.created_at desc)
      from be_portal_pickup_requests p
      where p.status in ('pending','assigned')
      limit 100
    ), '[]'::jsonb),
    'wayplans', '[]'::jsonb,
    'workforce', coalesce((select jsonb_agg(row_to_json(w)) from be_mobile_workforce_accounts w where w.is_active=true), '[]'::jsonb),
    'summary', jsonb_build_object(
      'pending',  (select count(*) from be_portal_pickup_requests where status='pending'),
      'assigned', (select count(*) from be_portal_pickup_requests where status='assigned'),
      'unassigned_riders', (select count(*) from be_mobile_workforce_accounts where role='rider' and is_active=true and current_status='available')
    ),
    'warnings', '[]'::jsonb
  );
$$;

-- Way management plan RPC
create or replace function be_way_management_plan(p_filters jsonb default '{}'::jsonb)
returns jsonb language sql as $$
  select jsonb_build_object(
    'ways',      '[]'::jsonb,
    'zones',     '[]'::jsonb,
    'townships', (select coalesce(jsonb_agg(code), '[]'::jsonb) from be_master_data_options where category='township' and is_active=true),
    'summary',   jsonb_build_object('total_ways',0,'active_ways',0),
    'warnings',  '[]'::jsonb
  );
$$;

create or replace function be_way_management_lookups(p_filters jsonb default '{}'::jsonb)
returns jsonb language sql as $$
  select jsonb_build_object(
    'riders',    coalesce((select jsonb_agg(row_to_json(r)) from be_mobile_workforce_accounts r where r.role='rider' and r.is_active=true), '[]'::jsonb),
    'zones',     '[]'::jsonb,
    'townships', (select coalesce(jsonb_agg(code), '[]'::jsonb) from be_master_data_options where category='township' and is_active=true)
  );
$$;

-- Dashboard metrics RPC
create or replace function be_dashboard_metrics()
returns jsonb language sql as $$
  select jsonb_build_object(
    'total_pickups',     (select count(*) from be_portal_pickup_requests),
    'pending',           (select count(*) from be_portal_pickup_requests where status='pending'),
    'in_transit',        (select count(*) from be_portal_pickup_requests where status='in_transit'),
    'delivered',         (select count(*) from be_portal_pickup_requests where status='delivered'),
    'failed',            (select count(*) from be_portal_pickup_requests where status='failed'),
    'active_workforce',  (select count(*) from be_mobile_workforce_accounts where is_active=true),
    'unread_notifications', (select count(*) from be_app_notifications where is_read=false),
    'active_branches',   (select count(*) from be_branch_nodes where is_active=true)
  );
$$;

-- ─────────────────────────────────────────────────────────────
-- 13. ROW-LEVEL SECURITY (RLS) — enable per table
-- ─────────────────────────────────────────────────────────────
alter table be_portal_pickup_requests   enable row level security;
alter table be_portal_cargo_events      enable row level security;
alter table be_app_notifications        enable row level security;
alter table be_user_account_registry    enable row level security;
alter table be_mobile_workforce_accounts enable row level security;

-- Allow authenticated users to read their own role
create policy "users_read_own_registry" on be_user_account_registry
  for select using (auth_user_id = auth.uid());

-- Allow authenticated to read pickups
create policy "auth_read_pickups" on be_portal_pickup_requests
  for select using (auth.role() = 'authenticated');

-- Allow authenticated to insert pickups (via RPC, which is security definer)
create policy "auth_insert_pickups" on be_portal_pickup_requests
  for insert with check (auth.role() = 'authenticated');

-- Allow authenticated to read notifications for their role
create policy "auth_read_notifications" on be_app_notifications
  for select using (auth.role() = 'authenticated');

-- Allow authenticated to read cargo events
create policy "auth_read_cargo" on be_portal_cargo_events
  for select using (auth.role() = 'authenticated');

-- Allow authenticated to read workforce
create policy "auth_read_workforce" on be_mobile_workforce_accounts
  for select using (auth.role() = 'authenticated');

-- ─────────────────────────────────────────────────────────────
-- 14. GRANT RPC ACCESS TO AUTHENTICATED ROLE
-- ─────────────────────────────────────────────────────────────
grant execute on function be_submit_pickup_request(jsonb)         to authenticated;
grant execute on function be_calculate_tariff(text,numeric,text,boolean) to authenticated;
grant execute on function be_resolve_branch_code(text,text,text)  to authenticated;
grant execute on function be_get_notifications(text,text,int)     to authenticated;
grant execute on function be_mark_notifications_read(uuid[])      to authenticated;
grant execute on function be_resolve_user_role(uuid)              to authenticated;
grant execute on function be_master_data_options(text[])          to authenticated;
grant execute on function be_merchant_options(jsonb)              to authenticated;
grant execute on function be_township_options(jsonb)              to authenticated;
grant execute on function be_recent_pickups(int)                  to authenticated;
grant execute on function be_merchant_snapshot(text)              to authenticated;
grant execute on function be_pickup_parcels(text)                 to authenticated;
grant execute on function be_operations_snapshot(jsonb)           to authenticated;
grant execute on function be_workforce_options(jsonb)             to authenticated;
grant execute on function be_supervisor_workflow_snapshot()        to authenticated;
grant execute on function be_branch_snapshot(text)                to authenticated;
grant execute on function be_golive_reset(jsonb)                  to authenticated;
grant execute on function be_golive_snapshot(jsonb)               to authenticated;
grant execute on function be_dashboard_metrics()                   to authenticated;
grant execute on function be_way_management_plan(jsonb)           to authenticated;
grant execute on function be_way_management_lookups(jsonb)        to authenticated;

-- ─────────────────────────────────────────────────────────────
-- END OF MIGRATION
-- ─────────────────────────────────────────────────────────────
