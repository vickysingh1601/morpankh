-- Run once in Supabase: SQL Editor > New query > paste > Run. Safe to run again.
create table if not exists public.rsvps (
  id bigint generated always as identity primary key,
  at timestamptz not null default now(),
  name text not null,
  attendance text not null check (attendance in ('yes', 'no')),
  guests integer not null default 0 check (guests >= 0),
  events text[] not null default '{}',
  phone text not null default '',
  message text not null default ''
);

-- Replies hold names and phone numbers. Row level security with no policies, and no
-- grants to the public roles, means only the secret key and the dashboard can use them.
alter table public.rsvps enable row level security;
revoke all on public.rsvps from public, anon, authenticated;
grant select, insert, update, delete on public.rsvps to service_role;
