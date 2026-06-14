-- ============================================================================
--  MAGIC REVIEW SYSTEM — Database Schema (Supabase / Postgres)
--  Safe to re-run: pehle purana setup hata deta hai, phir naya banata hai.
-- ============================================================================

create extension if not exists "pgcrypto";

-- ---- SAFE RE-RUN: agar pehle se kuch bana hai to saaf karo (fresh DB pe yeh
-- ---- kuch nahi karta, bas dobara run karne par error nahi aata) -------------
drop table if exists feedback        cascade;
drop table if exists review_events   cascade;
drop table if exists locations       cascade;
drop table if exists members         cascade;
drop table if exists organizations   cascade;
drop function if exists auth_org_ids cascade;

-- ---- ORGANIZATIONS (tenants) -----------------------------------------------
create table organizations (
  id              uuid primary key default gen_random_uuid(),
  name            text not null,
  plan            text not null default 'free',
  created_at      timestamptz not null default now()
);

-- ---- MEMBERS (links auth user to an org; RLS anchor) -----------------------
create table members (
  id               uuid primary key default gen_random_uuid(),
  organization_id  uuid not null references organizations(id) on delete cascade,
  user_id          uuid not null references auth.users(id) on delete cascade,
  role             text not null default 'owner',
  created_at       timestamptz not null default now(),
  unique (organization_id, user_id)
);

create or replace function auth_org_ids()
returns setof uuid
language sql stable security definer set search_path = public as $$
  select organization_id from members where user_id = auth.uid();
$$;

-- ---- LOCATIONS (one row per outlet / Google Business Profile) ---------------
create table locations (
  id                    uuid primary key default gen_random_uuid(),
  organization_id       uuid not null references organizations(id) on delete cascade,
  slug                  text not null unique,
  name                  text not null,
  city                  text,
  google_place_id       text,
  google_review_url     text,
  business_blurb        text,
  products              text[],
  keywords              text[],
  positive_threshold    int  not null default 4,
  brand_primary         text default '#C9A36A',
  active                boolean not null default true,
  created_at            timestamptz not null default now()
);

create index on locations (organization_id);
create index on locations (slug);

-- ---- REVIEW EVENTS (every rating tap, no PII) ------------------------------
create table review_events (
  id                uuid primary key default gen_random_uuid(),
  location_id       uuid not null references locations(id) on delete cascade,
  rating            int  not null check (rating between 1 and 5),
  path_taken        text,
  ip_hash           text,
  user_agent        text,
  utm_source        text,
  created_at        timestamptz not null default now()
);

create index on review_events (location_id, created_at desc);
create index on review_events (location_id, rating);

-- ---- FEEDBACK (private service-recovery inbox) -----------------------------
create table feedback (
  id                uuid primary key default gen_random_uuid(),
  location_id       uuid not null references locations(id) on delete cascade,
  review_event_id   uuid references review_events(id) on delete set null,
  rating            int  not null check (rating between 1 and 5),
  message           text not null,
  contact           text,
  sentiment         text,
  category          text,
  ai_summary        text,
  status            text not null default 'new',
  resolved_at       timestamptz,
  created_at        timestamptz not null default now()
);

create index on feedback (location_id, status, created_at desc);

-- ---- ROW LEVEL SECURITY ----------------------------------------------------
alter table organizations  enable row level security;
alter table members        enable row level security;
alter table locations      enable row level security;
alter table review_events  enable row level security;
alter table feedback       enable row level security;

create policy org_read on organizations
  for select using (id in (select auth_org_ids()));

create policy member_self on members
  for select using (organization_id in (select auth_org_ids()));

create policy loc_rw on locations
  for all using (organization_id in (select auth_org_ids()))
  with check (organization_id in (select auth_org_ids()));

create policy events_read on review_events
  for select using (location_id in
    (select id from locations where organization_id in (select auth_org_ids())));

create policy feedback_rw on feedback
  for all using (location_id in
    (select id from locations where organization_id in (select auth_org_ids())))
  with check (location_id in
    (select id from locations where organization_id in (select auth_org_ids())));

-- ---- SEED: The Sugar Story as tenant #1 ------------------------------------
insert into organizations (id, name, plan)
values ('00000000-0000-0000-0000-000000000001', 'The Sugar Story', 'pro')
on conflict do nothing;

insert into locations (
  organization_id, slug, name, city, business_blurb, products, keywords,
  google_review_url
) values (
  '00000000-0000-0000-0000-000000000001',
  'sugar-story-bhopal',
  'The Sugar Story — Bhopal',
  'Bhopal',
  'Premium artisan bakery in Bhopal founded by an ex-Taj chef. Known for '
  || 'small-batch celebration cakes, French pastries, fresh sourdough and '
  || 'a calm cafe corner.',
  array['celebration cakes','French pastries','sourdough','custom cakes','desserts'],
  array['best bakery in Bhopal','artisan cakes Bhopal','custom cake Bhopal'],
  'https://search.google.com/local/writereview?placeid=YOUR_PLACE_ID'
)
on conflict (slug) do nothing;
