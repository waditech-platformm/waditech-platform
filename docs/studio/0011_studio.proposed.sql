-- WadiTech AI Operations Studio — PROPOSED schema (v1 runs on a private file store; see docs/studio/README.md).
-- NOT in supabase/migrations on purpose: applying a migration to staging needs the owner's explicit approval.
-- When approved: copy to supabase/migrations/0011_studio.sql, run locally (npm run db:reset + test:db), then apply.

create schema if not exists studio;

create type studio.role as enum ('owner','admin','editor','reviewer','viewer');
create type studio.item_status as enum ('draft','in_review','changes_requested','approved','scheduled','published');
create type studio.consent as enum ('granted','pending','denied','not_required');

create table studio.members (
  user_id uuid primary key references auth.users(id) on delete cascade,
  role studio.role not null,
  added_by uuid references auth.users(id),
  created_at timestamptz not null default now()
);

create or replace function studio.my_role() returns studio.role
language sql stable security definer set search_path = '' as $$
  select role from studio.members where user_id = auth.uid()
$$;

-- Same matrix as features/studio/permissions.ts
create or replace function studio.has(cap text) returns boolean
language sql stable security definer set search_path = '' as $$
  select case studio.my_role()
    when 'owner' then true
    when 'admin' then cap <> 'manage_members'
    when 'editor' then cap in ('view','create_campaign','edit_content','render','submit_review','manage_assets')
    when 'reviewer' then cap in ('view','approve')
    when 'viewer' then cap = 'view'
    else false end
$$;

create table studio.brands (id uuid primary key default gen_random_uuid(), parent_id uuid references studio.brands(id), name text not null, name_ar text not null, kit jsonb not null default '{}');
create table studio.programs (id uuid primary key default gen_random_uuid(), brand_id uuid not null references studio.brands(id), name text not null, name_ar text not null, facts jsonb not null default '[]', landing_url text);
create table studio.assets (
  id uuid primary key default gen_random_uuid(), brand_id uuid not null references studio.brands(id),
  kind text not null, title text not null, storage_path text not null, mime text not null, bytes bigint not null default 0,
  source text not null, rights text not null, shows_students boolean not null default false,
  consent studio.consent not null default 'not_required',
  check (not shows_students or consent <> 'not_required'),
  created_by uuid references auth.users(id), created_at timestamptz not null default now()
);
create table studio.campaigns (
  id uuid primary key default gen_random_uuid(), brand_id uuid not null references studio.brands(id), program_id uuid references studio.programs(id),
  name jsonb not null, request text not null, starts_on date not null, ends_on date not null, channels text[] not null,
  brief jsonb not null, generation jsonb not null, created_by uuid references auth.users(id), created_at timestamptz not null default now()
);
create table studio.deliverables (
  id uuid primary key default gen_random_uuid(), campaign_id uuid not null references studio.campaigns(id) on delete cascade,
  kind text not null, track text not null check (track in ('organic','paid')), title jsonb not null, channels text[] not null,
  scheduled_for timestamptz, status studio.item_status not null default 'draft', output_mode text not null default 'text_draft',
  current_version_id uuid
);
create table studio.versions (
  id uuid primary key default gen_random_uuid(), deliverable_id uuid not null references studio.deliverables(id) on delete cascade,
  number int not null, content jsonb not null, outputs uuid[] not null default '{}', hash text not null,
  note text, created_by uuid, created_at timestamptz not null default now(), unique (deliverable_id, number)
);
create table studio.approvals (
  id uuid primary key default gen_random_uuid(), deliverable_id uuid not null references studio.deliverables(id) on delete cascade,
  version_id uuid not null references studio.versions(id), version_hash text not null, channels text[] not null, account text not null,
  scheduled_for timestamptz, budget_jod numeric(10,3), approved_by uuid not null references auth.users(id),
  approved_at timestamptz not null default now(), revoked_at timestamptz
);
-- Idempotency for external actions (publish, ads): one row per (approval, channel); retries check state first.
create table studio.publish_actions (
  id uuid primary key default gen_random_uuid(), approval_id uuid not null references studio.approvals(id),
  channel text not null, state text not null default 'pending', external_id text, attempts int not null default 0,
  last_error text, updated_at timestamptz not null default now(), unique (approval_id, channel)
);
create table studio.audit (id bigint generated always as identity primary key, at timestamptz not null default now(), actor uuid, action text not null, target text not null, detail jsonb not null default '{}');

-- Approve: only approvers, never the author of the version, only the current version, budget needs spend rights.
create or replace function studio.approve(p_version uuid, p_budget numeric default null) returns uuid
language plpgsql security definer set search_path = '' as $$
declare v studio.versions; d studio.deliverables; a uuid;
begin
  if not studio.has('approve') then raise exception 'forbidden'; end if;
  select * into v from studio.versions where id = p_version;
  select * into d from studio.deliverables where id = v.deliverable_id for update;
  if d.current_version_id is distinct from v.id then raise exception 'version_changed'; end if;
  if d.status <> 'in_review' then raise exception 'not_in_review'; end if;
  if v.created_by = auth.uid() then raise exception 'cannot_approve_own_version'; end if;
  if p_budget is not null and not studio.has('manage_spend') then raise exception 'spend_not_allowed'; end if;
  insert into studio.approvals(deliverable_id, version_id, version_hash, channels, account, scheduled_for, budget_jod, approved_by)
    values (d.id, v.id, v.hash, d.channels, 'manual', d.scheduled_for, p_budget, auth.uid()) returning id into a;
  update studio.deliverables set status = 'approved' where id = d.id;
  insert into studio.audit(actor, action, target, detail) values (auth.uid(), 'review.approved', d.id::text, jsonb_build_object('version', v.number));
  return a;
end $$;

-- A new version revokes older approvals and sends the item back to draft.
create or replace function studio.on_new_version() returns trigger
language plpgsql security definer set search_path = '' as $$
begin
  update studio.approvals set revoked_at = now() where deliverable_id = new.deliverable_id and revoked_at is null and version_id <> new.id;
  update studio.deliverables set current_version_id = new.id, status = 'draft' where id = new.deliverable_id;
  return new;
end $$;
create trigger trg_new_version after insert on studio.versions for each row execute function studio.on_new_version();

alter table studio.members enable row level security;
alter table studio.brands enable row level security;
alter table studio.programs enable row level security;
alter table studio.assets enable row level security;
alter table studio.campaigns enable row level security;
alter table studio.deliverables enable row level security;
alter table studio.versions enable row level security;
alter table studio.approvals enable row level security;
alter table studio.publish_actions enable row level security;
alter table studio.audit enable row level security;

create policy view_members on studio.members for select using (studio.has('view'));
create policy manage_members on studio.members for all using (studio.has('manage_members')) with check (studio.has('manage_members'));
create policy read_brands on studio.brands for select using (studio.has('view'));
create policy edit_brands on studio.brands for all using (studio.has('manage_brand')) with check (studio.has('manage_brand'));
create policy read_programs on studio.programs for select using (studio.has('view'));
create policy edit_programs on studio.programs for all using (studio.has('manage_brand')) with check (studio.has('manage_brand'));
create policy read_assets on studio.assets for select using (studio.has('view'));
create policy add_assets on studio.assets for insert with check (studio.has('manage_assets') and (not shows_students or consent = 'pending'));
create policy consent_assets on studio.assets for update using (studio.has('approve_consent')) with check (studio.has('approve_consent'));
create policy read_campaigns on studio.campaigns for select using (studio.has('view'));
create policy add_campaigns on studio.campaigns for insert with check (studio.has('create_campaign'));
create policy read_items on studio.deliverables for select using (studio.has('view'));
create policy edit_items on studio.deliverables for update using (studio.has('edit_content')) with check (studio.has('edit_content') and status in ('draft','in_review'));
create policy read_versions on studio.versions for select using (studio.has('view'));
create policy add_versions on studio.versions for insert with check (studio.has('edit_content') and created_by = auth.uid());
create policy read_approvals on studio.approvals for select using (studio.has('view'));
-- approvals are written only through studio.approve(); publish_actions only by the server (service role)
create policy read_publish on studio.publish_actions for select using (studio.has('view'));
create policy read_audit on studio.audit for select using (studio.has('view'));

-- Storage: private bucket (no public URLs); the server issues short-lived signed URLs after a role check.
insert into storage.buckets (id, name, public) values ('studio', 'studio', false) on conflict do nothing;
