-- ============================================================
-- FaithTech LA portal: database setup for the attendee hub.
--
-- How to run it (one time):
--   1. Change you@example.com near the bottom to your own email.
--   2. In Supabase, open SQL Editor, click "New query", paste this whole file, click Run.
-- It is safe to run again later; it only adds what is missing.
-- ============================================================

-- ---------- Profiles: one row per person who signs in ----------
create table if not exists public.profiles (
  id uuid primary key references auth.users (id) on delete cascade,
  email text,
  display_name text,
  avatar_url text,
  contact_email text,
  phone text,
  linkedin_url text,
  website_url text,
  meal_prefs text[] not null default '{}',
  roles text[] not null default '{attendee}',
  share_token text unique not null default replace(gen_random_uuid()::text, '-', ''),
  share_name boolean not null default true,
  share_photo boolean not null default true,
  share_email boolean not null default false,
  share_phone boolean not null default false,
  share_linkedin boolean not null default true,
  share_website boolean not null default true,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

-- People whose account becomes an admin as soon as they sign in.
create table if not exists public.bootstrap_admins (email text primary key);
alter table public.bootstrap_admins enable row level security;

-- Make a profile automatically when someone signs up (email or Google).
create or replace function public.handle_new_user() returns trigger
language plpgsql security definer set search_path = public as $$
begin
  insert into public.profiles (id, email, display_name, avatar_url, contact_email, roles)
  values (
    new.id,
    new.email,
    coalesce(new.raw_user_meta_data ->> 'full_name', new.raw_user_meta_data ->> 'name', split_part(new.email, '@', 1)),
    new.raw_user_meta_data ->> 'avatar_url',
    new.email,
    case when exists (select 1 from public.bootstrap_admins b where lower(b.email) = lower(new.email))
      then array['attendee', 'organizer', 'admin'] else array['attendee'] end
  )
  on conflict (id) do nothing;
  return new;
end $$;

drop trigger if exists on_auth_user_created on auth.users;
create trigger on_auth_user_created after insert on auth.users
  for each row execute function public.handle_new_user();

-- Helpers the security rules below use.
create or replace function public.has_role(r text) returns boolean
language sql stable security definer set search_path = public as $$
  select coalesce((select r = any (roles) from public.profiles where id = auth.uid()), false);
$$;

create or replace function public.is_staff() returns boolean
language sql stable security definer set search_path = public as $$
  select public.has_role('admin') or public.has_role('organizer');
$$;

alter table public.profiles enable row level security;
drop policy if exists "read own or staff" on public.profiles;
create policy "read own or staff" on public.profiles for select
  using (id = auth.uid() or public.is_staff());
drop policy if exists "insert own" on public.profiles;
create policy "insert own" on public.profiles for insert
  with check (id = auth.uid() and roles = '{attendee}');
drop policy if exists "update own" on public.profiles;
create policy "update own" on public.profiles for update using (id = auth.uid()) with check (id = auth.uid());

-- Stop people from giving themselves roles. Only set_user_roles() below can change roles.
create or replace function public.protect_roles() returns trigger
language plpgsql as $$
begin
  if new.roles is distinct from old.roles and current_setting('app.allow_roles', true) is distinct from 'on' then
    new.roles := old.roles;
  end if;
  new.updated_at := now();
  return new;
end $$;
drop trigger if exists profiles_protect_roles on public.profiles;
create trigger profiles_protect_roles before update on public.profiles
  for each row execute function public.protect_roles();

-- Admins change someone's roles. "attendee" is always kept.
create or replace function public.set_user_roles(target uuid, new_roles text[]) returns void
language plpgsql security definer set search_path = public as $$
begin
  if not public.has_role('admin') then
    raise exception 'Only admins can change roles';
  end if;
  perform set_config('app.allow_roles', 'on', true);
  update public.profiles
    set roles = array(select distinct unnest(array['attendee'] || new_roles))
    where id = target;
end $$;

-- What other people see when they scan your QR: only the fields you switched on.
create or replace function public.get_share_card(token text)
returns table (id uuid, display_name text, avatar_url text, contact_email text, phone text, linkedin_url text, website_url text)
language sql stable security definer set search_path = public as $$
  select p.id,
    case when p.share_name then p.display_name end,
    case when p.share_photo then p.avatar_url end,
    case when p.share_email then p.contact_email end,
    case when p.share_phone then p.phone end,
    case when p.share_linkedin then p.linkedin_url end,
    case when p.share_website then p.website_url end
  from public.profiles p where p.share_token = token;
$$;

-- ---------- Saved sessions ("My schedule") ----------
create table if not exists public.saved_sessions (
  user_id uuid not null references auth.users (id) on delete cascade,
  event_slug text not null,
  session_id text not null,
  created_at timestamptz not null default now(),
  primary key (user_id, event_slug, session_id)
);
alter table public.saved_sessions enable row level security;
drop policy if exists "own saved sessions" on public.saved_sessions;
create policy "own saved sessions" on public.saved_sessions for all
  using (user_id = auth.uid()) with check (user_id = auth.uid());

-- ---------- Contacts you saved from someone's share card ----------
create table if not exists public.contacts (
  owner_id uuid not null references auth.users (id) on delete cascade,
  contact_id uuid not null references auth.users (id) on delete cascade,
  created_at timestamptz not null default now(),
  primary key (owner_id, contact_id)
);
alter table public.contacts enable row level security;
drop policy if exists "own contacts" on public.contacts;
create policy "own contacts" on public.contacts for all
  using (owner_id = auth.uid()) with check (owner_id = auth.uid());

-- Your saved contacts, showing only what each person chose to share.
create or replace function public.get_my_contacts()
returns table (id uuid, display_name text, avatar_url text, contact_email text, phone text, linkedin_url text, website_url text, saved_at timestamptz)
language sql stable security definer set search_path = public as $$
  select p.id,
    case when p.share_name then p.display_name end,
    case when p.share_photo then p.avatar_url end,
    case when p.share_email then p.contact_email end,
    case when p.share_phone then p.phone end,
    case when p.share_linkedin then p.linkedin_url end,
    case when p.share_website then p.website_url end,
    c.created_at
  from public.contacts c join public.profiles p on p.id = c.contact_id
  where c.owner_id = auth.uid()
  order by c.created_at desc;
$$;

-- True when you are on the team of the organization that runs this event (by its id).
create or replace function public.manages_event(event_key text) returns boolean
language plpgsql stable security definer set search_path = public as $$
begin
  return exists (
    select 1 from public.events e join public.org_members m on m.org_id = e.org_id
    where e.id::text = event_key and m.user_id = auth.uid()
  );
exception when undefined_table then
  return false;
end $$;

-- ---------- Announcements ----------
create table if not exists public.announcements (
  id uuid primary key default gen_random_uuid(),
  event_slug text not null,
  title text not null,
  body text not null default '',
  publish_at timestamptz not null default now(),
  active boolean not null default true,
  archived boolean not null default false,
  created_by uuid references auth.users (id) on delete set null,
  created_at timestamptz not null default now()
);
alter table public.announcements enable row level security;
drop policy if exists "read live announcements" on public.announcements;
create policy "read live announcements" on public.announcements for select
  using ((auth.uid() is not null and active and not archived and publish_at <= now()) or public.is_staff() or public.manages_event(event_slug));
drop policy if exists "staff write announcements" on public.announcements;
create policy "staff write announcements" on public.announcements for all
  using (public.is_staff() or public.manages_event(event_slug)) with check (public.is_staff() or public.manages_event(event_slug));

create table if not exists public.announcement_dismissals (
  user_id uuid not null references auth.users (id) on delete cascade,
  announcement_id uuid not null references public.announcements (id) on delete cascade,
  primary key (user_id, announcement_id)
);
alter table public.announcement_dismissals enable row level security;
drop policy if exists "own dismissals" on public.announcement_dismissals;
create policy "own dismissals" on public.announcement_dismissals for all
  using (user_id = auth.uid()) with check (user_id = auth.uid());

-- ---------- Profile photos ----------
insert into storage.buckets (id, name, public) values ('avatars', 'avatars', true)
  on conflict (id) do nothing;
drop policy if exists "upload own avatar" on storage.objects;
create policy "upload own avatar" on storage.objects for insert
  with check (bucket_id = 'avatars' and (storage.foldername(name))[1] = auth.uid()::text);
drop policy if exists "replace own avatar" on storage.objects;
create policy "replace own avatar" on storage.objects for update
  using (bucket_id = 'avatars' and (storage.foldername(name))[1] = auth.uid()::text);

-- ============================================================
-- Organizations, event types, events and add-ons
-- ============================================================

create table if not exists public.organizations (
  id uuid primary key default gen_random_uuid(),
  slug text unique not null check (slug ~ '^[a-z0-9-]{2,60}$'),
  name text not null,
  about text not null default '',
  website text,
  contact_email text,
  is_nonprofit boolean not null default false,
  -- [{ "label": "Give monthly", "url": "https://..." }]
  donation_links jsonb not null default '[]',
  -- Basic is free: the organization page and event pages.
  plan text not null default 'basic',
  -- Paid extras: participant_hub, integrations, reporting.
  addons text[] not null default '{}',
  created_by uuid references auth.users (id) on delete set null,
  created_at timestamptz not null default now()
);

create table if not exists public.org_members (
  org_id uuid not null references public.organizations (id) on delete cascade,
  user_id uuid not null references auth.users (id) on delete cascade,
  role text not null default 'admin' check (role in ('owner', 'admin', 'organizer')),
  primary key (org_id, user_id)
);

-- Secrets an organization keeps for its integrations. Only its admins can read them.
create table if not exists public.org_secrets (
  org_id uuid primary key references public.organizations (id) on delete cascade,
  luma_api_key text,
  webhook_secret text not null default replace(gen_random_uuid()::text, '-', '')
);

create or replace function public.is_org_member(o uuid) returns boolean
language sql stable security definer set search_path = public as $$
  select exists (select 1 from public.org_members m where m.org_id = o and m.user_id = auth.uid());
$$;

create or replace function public.is_org_admin(o uuid) returns boolean
language sql stable security definer set search_path = public as $$
  select exists (select 1 from public.org_members m where m.org_id = o and m.user_id = auth.uid() and m.role in ('owner', 'admin'));
$$;

-- Whoever creates an organization becomes its owner.
create or replace function public.handle_new_org() returns trigger
language plpgsql security definer set search_path = public as $$
begin
  if auth.uid() is not null then
    insert into public.org_members (org_id, user_id, role) values (new.id, auth.uid(), 'owner') on conflict do nothing;
  end if;
  insert into public.org_secrets (org_id) values (new.id) on conflict do nothing;
  return new;
end $$;
drop trigger if exists on_org_created on public.organizations;
create trigger on_org_created after insert on public.organizations
  for each row execute function public.handle_new_org();

alter table public.organizations enable row level security;
drop policy if exists "anyone reads orgs" on public.organizations;
create policy "anyone reads orgs" on public.organizations for select using (true);
drop policy if exists "signed in creates org" on public.organizations;
create policy "signed in creates org" on public.organizations for insert
  with check (auth.uid() is not null and created_by = auth.uid() and plan = 'basic' and addons = '{}');
drop policy if exists "admins edit org" on public.organizations;
create policy "admins edit org" on public.organizations for update using (public.is_org_admin(id));
drop policy if exists "owners delete org" on public.organizations;
create policy "owners delete org" on public.organizations for delete
  using (exists (select 1 from public.org_members m where m.org_id = id and m.user_id = auth.uid() and m.role = 'owner'));

alter table public.org_members enable row level security;
drop policy if exists "members see team" on public.org_members;
create policy "members see team" on public.org_members for select using (public.is_org_member(org_id) or user_id = auth.uid());
drop policy if exists "admins manage team" on public.org_members;
create policy "admins manage team" on public.org_members for all using (public.is_org_admin(org_id)) with check (public.is_org_admin(org_id));

alter table public.org_secrets enable row level security;
drop policy if exists "admins use secrets" on public.org_secrets;
create policy "admins use secrets" on public.org_secrets for all using (public.is_org_admin(org_id)) with check (public.is_org_admin(org_id));

create table if not exists public.event_types (
  id uuid primary key default gen_random_uuid(),
  org_id uuid not null references public.organizations (id) on delete cascade,
  name text not null,
  -- Which sections events of this type show, like {location,parking,agenda,food}.
  features text[] not null default '{location}',
  created_at timestamptz not null default now()
);
alter table public.event_types enable row level security;
drop policy if exists "anyone reads types" on public.event_types;
create policy "anyone reads types" on public.event_types for select using (true);
drop policy if exists "members manage types" on public.event_types;
create policy "members manage types" on public.event_types for all using (public.is_org_member(org_id)) with check (public.is_org_member(org_id));

create table if not exists public.events (
  id uuid primary key default gen_random_uuid(),
  org_id uuid not null references public.organizations (id) on delete cascade,
  type_id uuid references public.event_types (id) on delete set null,
  slug text not null check (slug ~ '^[a-z0-9-]{2,80}$'),
  title text not null,
  starts_on date not null,
  time_text text not null default '',
  place text not null default '',
  address text,
  summary text not null default '',
  description text,
  price text,
  register_url text,
  register_label text,
  luma_event_id text,
  published boolean not null default false,
  -- Everything the event's features need: sessions, parking, speakers, hackathon tracks, meals...
  details jsonb not null default '{}',
  created_at timestamptz not null default now(),
  unique (org_id, slug)
);
-- Whether people can sign in and add this event to their hub. Off means a public landing page only.
alter table public.events add column if not exists hub_enabled boolean not null default true;
alter table public.events enable row level security;
drop policy if exists "read published or own" on public.events;
create policy "read published or own" on public.events for select using (published or public.is_org_member(org_id));
drop policy if exists "members manage events" on public.events;
create policy "members manage events" on public.events for all using (public.is_org_member(org_id)) with check (public.is_org_member(org_id));

-- People registered for an event, from Luma, a webhook, or added by hand.
create table if not exists public.event_registrations (
  id uuid primary key default gen_random_uuid(),
  event_id uuid not null references public.events (id) on delete cascade,
  name text,
  email text not null,
  status text not null default 'going',
  checked_in boolean not null default false,
  source text not null default 'manual',
  created_at timestamptz not null default now(),
  unique (event_id, email)
);
alter table public.event_registrations enable row level security;
drop policy if exists "members see registrations" on public.event_registrations;
create policy "members see registrations" on public.event_registrations for all
  using (public.is_org_member((select e.org_id from public.events e where e.id = event_id)))
  with check (public.is_org_member((select e.org_id from public.events e where e.id = event_id)));

-- Webhooks: another app (Zapier, a form, Luma automations) posts a registration here.
-- The secret in the URL proves the sender is allowed. Runs without a signed-in user.
create or replace function public.webhook_register(org_slug text, secret text, event_slug text, p_name text, p_email text, p_status text, p_checked_in boolean)
returns text
language plpgsql security definer set search_path = public as $$
declare o uuid; e uuid;
begin
  select org.id into o from public.organizations org join public.org_secrets s on s.org_id = org.id
    where org.slug = org_slug and s.webhook_secret = secret and 'integrations' = any (org.addons);
  if o is null then return 'unauthorized'; end if;
  select ev.id into e from public.events ev where ev.org_id = o and ev.slug = event_slug;
  if e is null then return 'no_event'; end if;
  if p_email is null or position('@' in p_email) = 0 then return 'bad_email'; end if;
  insert into public.event_registrations (event_id, name, email, status, checked_in, source)
    values (e, left(p_name, 120), lower(left(p_email, 200)), coalesce(nullif(p_status, ''), 'going'), coalesce(p_checked_in, false), 'webhook')
    on conflict (event_id, email) do update set name = excluded.name, status = excluded.status,
      checked_in = public.event_registrations.checked_in or excluded.checked_in;
  return 'ok';
end $$;
grant execute on function public.webhook_register(text, text, text, text, text, text, boolean) to anon, authenticated;

-- Add-ons are paid extras. Until billing is connected, only a site admin can switch them on.
create or replace function public.set_org_addons(o uuid, new_addons text[]) returns void
language plpgsql security definer set search_path = public as $$
begin
  if not public.has_role('admin') then raise exception 'Only site admins can change add-ons for now'; end if;
  update public.organizations set addons = array(
    select distinct a from unnest(new_addons) a where a in ('participant_hub', 'integrations', 'reporting')
  ) where id = o;
end $$;

-- Stop org admins from giving themselves paid add-ons by editing the row directly.
create or replace function public.protect_addons() returns trigger
language plpgsql as $$
begin
  if (new.addons is distinct from old.addons or new.plan is distinct from old.plan)
     and auth.uid() is not null and not public.has_role('admin') then
    new.addons := old.addons;
    new.plan := old.plan;
  end if;
  return new;
end $$;
drop trigger if exists organizations_protect_addons on public.organizations;
create trigger organizations_protect_addons before update on public.organizations
  for each row execute function public.protect_addons();

-- Add a teammate to an organization by the email they signed in with.
create or replace function public.add_org_member(o uuid, member_email text, member_role text) returns text
language plpgsql security definer set search_path = public as $$
declare uid uuid;
begin
  if not public.is_org_admin(o) then raise exception 'Only organization admins can add teammates'; end if;
  if member_role not in ('admin', 'organizer') then raise exception 'Role must be admin or organizer'; end if;
  select id into uid from public.profiles where lower(email) = lower(member_email);
  if uid is null then return 'not_found'; end if;
  insert into public.org_members (org_id, user_id, role) values (o, uid, member_role)
    on conflict (org_id, user_id) do update set role = excluded.role
    where public.org_members.role <> 'owner';
  return 'ok';
end $$;

-- Teammates with their names, for the organization settings page.
drop function if exists public.org_team(uuid);
create or replace function public.org_team(o uuid)
returns table (user_id uuid, role text, display_name text, email text)
language sql stable security definer set search_path = public as $$
  select m.user_id, m.role, p.display_name, p.email
  from public.org_members m left join public.profiles p on p.id = m.user_id
  where m.org_id = o and public.is_org_member(o)
  order by m.role, p.display_name;
$$;

-- Numbers for one event's report. Only the event's team (or site staff) can run it.
create or replace function public.event_report(event_key text)
returns table (registered bigint, going bigint, checked_in bigint, hub_people bigint, meal_counts jsonb, session_counts jsonb)
language plpgsql stable security definer set search_path = public as $$
begin
  if not (public.manages_event(event_key) or public.is_staff()) then
    raise exception 'Not allowed';
  end if;
  return query
  with regs as (
    select r.* from public.event_registrations r where r.event_id::text = event_key
  ),
  hub as (
    select distinct s.user_id from public.saved_sessions s where s.event_slug = event_key
  ),
  people as (
    select p.meal_prefs from public.profiles p
    where p.id in (select user_id from hub) or lower(p.email) in (select lower(email) from regs)
  )
  select
    (select count(*) from regs),
    (select count(*) from regs where status = 'going'),
    (select count(*) from regs where checked_in),
    (select count(*) from hub),
    coalesce((select jsonb_object_agg(m, n) from (select unnest(meal_prefs) m, count(*) n from people group by 1) t), '{}'::jsonb),
    coalesce((select jsonb_object_agg(session_id, n) from (select session_id, count(*) n from public.saved_sessions where event_slug = event_key group by 1) t), '{}'::jsonb);
end $$;


-- ============================================================
-- Programs: chapters, series, resource library and the member directory
-- ============================================================

-- ---------- Chapters: one organization, several cities ----------
create table if not exists public.chapters (
  id uuid primary key default gen_random_uuid(),
  org_id uuid not null references public.organizations (id) on delete cascade,
  slug text not null check (slug ~ '^[a-z0-9-]{2,60}$'),
  name text not null,
  city text not null default '',
  created_at timestamptz not null default now(),
  unique (org_id, slug)
);
alter table public.chapters enable row level security;
drop policy if exists "anyone reads chapters" on public.chapters;
create policy "anyone reads chapters" on public.chapters for select using (true);
drop policy if exists "admins manage chapters" on public.chapters;
create policy "admins manage chapters" on public.chapters for all using (public.is_org_admin(org_id)) with check (public.is_org_admin(org_id));

-- A teammate with a chapter only works on that chapter's events. No chapter means the whole organization.
alter table public.org_members add column if not exists chapter_id uuid references public.chapters (id) on delete set null;

-- Adding a teammate can now pick a chapter.
drop function if exists public.add_org_member(uuid, text, text);
create or replace function public.add_org_member(o uuid, member_email text, member_role text, member_chapter uuid default null) returns text
language plpgsql security definer set search_path = public as $$
declare uid uuid;
begin
  if not public.is_org_admin(o) then raise exception 'Only organization admins can add teammates'; end if;
  if member_role not in ('admin', 'organizer') then raise exception 'Role must be admin or organizer'; end if;
  if member_chapter is not null and not exists (select 1 from public.chapters c where c.id = member_chapter and c.org_id = o) then
    raise exception 'That chapter belongs to another organization';
  end if;
  select id into uid from public.profiles where lower(email) = lower(member_email);
  if uid is null then return 'not_found'; end if;
  insert into public.org_members (org_id, user_id, role, chapter_id) values (o, uid, member_role, member_chapter)
    on conflict (org_id, user_id) do update set role = excluded.role, chapter_id = excluded.chapter_id
    where public.org_members.role <> 'owner';
  return 'ok';
end $$;

-- ---------- Series: a cohort, a workshop series, a monthly meetup ----------
create table if not exists public.series (
  id uuid primary key default gen_random_uuid(),
  org_id uuid not null references public.organizations (id) on delete cascade,
  chapter_id uuid references public.chapters (id) on delete set null,
  slug text not null check (slug ~ '^[a-z0-9-]{2,60}$'),
  name text not null,
  description text not null default '',
  created_at timestamptz not null default now(),
  unique (org_id, slug)
);
alter table public.series enable row level security;
drop policy if exists "anyone reads series" on public.series;
create policy "anyone reads series" on public.series for select using (true);
drop policy if exists "members manage series" on public.series;
create policy "members manage series" on public.series for all using (public.is_org_member(org_id)) with check (public.is_org_member(org_id));

alter table public.events add column if not exists chapter_id uuid references public.chapters (id) on delete set null;
alter table public.events add column if not exists series_id uuid references public.series (id) on delete set null;

-- True when you can edit events in this chapter: you're on the whole team, or on that chapter's team.
create or replace function public.edits_chapter(o uuid, c uuid) returns boolean
language sql stable security definer set search_path = public as $$
  select exists (
    select 1 from public.org_members m
    where m.org_id = o and m.user_id = auth.uid() and (m.chapter_id is null or m.chapter_id = c)
  );
$$;

drop policy if exists "members manage events" on public.events;
create policy "members manage events" on public.events for all
  using (public.edits_chapter(org_id, chapter_id)) with check (public.edits_chapter(org_id, chapter_id));

-- Team list now includes each person's chapter.
drop function if exists public.org_team(uuid);
create or replace function public.org_team(o uuid)
returns table (user_id uuid, role text, display_name text, email text, chapter_id uuid)
language sql stable security definer set search_path = public as $$
  select m.user_id, m.role, p.display_name, p.email, m.chapter_id
  from public.org_members m left join public.profiles p on p.id = m.user_id
  where m.org_id = o and public.is_org_member(o)
  order by m.role, p.display_name;
$$;

-- ---------- Resource library: slides, recordings and links, kept after the event ----------
create table if not exists public.resources (
  id uuid primary key default gen_random_uuid(),
  org_id uuid not null references public.organizations (id) on delete cascade,
  event_id uuid references public.events (id) on delete set null,
  series_id uuid references public.series (id) on delete set null,
  title text not null,
  url text not null,
  kind text not null default 'link' check (kind in ('slides', 'recording', 'link', 'doc', 'code')),
  topic text not null default 'General',
  description text not null default '',
  published boolean not null default true,
  created_at timestamptz not null default now()
);
alter table public.resources enable row level security;
drop policy if exists "read published resources" on public.resources;
create policy "read published resources" on public.resources for select using (published or public.is_org_member(org_id));
drop policy if exists "members manage resources" on public.resources;
create policy "members manage resources" on public.resources for all using (public.is_org_member(org_id)) with check (public.is_org_member(org_id));

-- ---------- Member directory (opt in) ----------
alter table public.profiles add column if not exists in_directory boolean not null default false;
alter table public.profiles add column if not exists headline text;
alter table public.profiles add column if not exists skills text[] not null default '{}';
alter table public.profiles add column if not exists interests text[] not null default '{}';

-- Signed-in people can search those who opted in. Only what each person chose to share comes back.
create or replace function public.directory_search(q text default '')
returns table (display_name text, avatar_url text, headline text, skills text[], interests text[], share_token text, linkedin_url text, website_url text)
language sql stable security definer set search_path = public as $$
  select
    case when p.share_name then p.display_name else 'FaithTech member' end,
    case when p.share_photo then p.avatar_url end,
    p.headline, p.skills, p.interests, p.share_token,
    case when p.share_linkedin then p.linkedin_url end,
    case when p.share_website then p.website_url end
  from public.profiles p
  where auth.uid() is not null and p.in_directory
    and (coalesce(q, '') = ''
      or p.display_name ilike '%' || q || '%'
      or p.headline ilike '%' || q || '%'
      or exists (select 1 from unnest(p.skills || p.interests) t where t ilike '%' || q || '%'))
  order by p.display_name
  limit 200;
$$;
grant execute on function public.directory_search(text) to authenticated;

-- ---------- Event planning (team only) ----------
-- Which planning tools an event uses. Admins switch them on and off per event.
alter table public.events add column if not exists planning_tools text[] not null default '{tasks,budget,venues,promotion,shopping,people}';

-- One row of a planning tool: a task, a budget line, a venue, a post, an item to buy...
create table if not exists public.plan_items (
  id uuid primary key default gen_random_uuid(),
  event_id uuid not null references public.events (id) on delete cascade,
  tool text not null check (tool in ('tasks', 'budget', 'venues', 'dates', 'promotion', 'shopping', 'people', 'outreach')),
  position int not null default 0,
  data jsonb not null default '{}',
  updated_by uuid references auth.users (id) on delete set null,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
create index if not exists plan_items_event on public.plan_items (event_id, tool, position);
alter table public.plan_items enable row level security;
drop policy if exists "team plans events" on public.plan_items;
create policy "team plans events" on public.plan_items for all
  using (exists (select 1 from public.events e where e.id = event_id and public.edits_chapter(e.org_id, e.chapter_id)))
  with check (exists (select 1 from public.events e where e.id = event_id and public.edits_chapter(e.org_id, e.chapter_id)));

-- ---------- Themes ----------
-- { "preset": "ocean", "accent": "#1d8fb9" } for everyone. Organizations with the
-- custom_branding add-on can also set colors, font, logo and extra CSS.
alter table public.organizations add column if not exists theme jsonb not null default '{}';

create or replace function public.limit_theme() returns trigger
language plpgsql as $$
begin
  if not ('custom_branding' = any (new.addons)) then
    new.theme := jsonb_strip_nulls(jsonb_build_object('preset', new.theme -> 'preset', 'accent', new.theme -> 'accent'));
  end if;
  return new;
end $$;
drop trigger if exists organizations_limit_theme on public.organizations;
create trigger organizations_limit_theme before insert or update on public.organizations
  for each row execute function public.limit_theme();

-- Add-ons now include custom branding.
create or replace function public.set_org_addons(o uuid, new_addons text[]) returns void
language plpgsql security definer set search_path = public as $$
begin
  if not public.has_role('admin') then raise exception 'Only site admins can change add-ons for now'; end if;
  update public.organizations set addons = array(
    select distinct a from unnest(new_addons) a where a in ('participant_hub', 'integrations', 'reporting', 'custom_branding')
  ) where id = o;
end $$;

-- ---------- Richer attendee details for the attendee report ----------
alter table public.event_registrations add column if not exists registered_at timestamptz;
alter table public.event_registrations add column if not exists came_from text;
alter table public.event_registrations add column if not exists area text;
alter table public.event_registrations add column if not exists answers jsonb not null default '{}';

-- Webhooks can also send where someone heard about the event and their area.
drop function if exists public.webhook_register(text, text, text, text, text, text, boolean);
create or replace function public.webhook_register(org_slug text, secret text, event_slug text, p_name text, p_email text, p_status text, p_checked_in boolean, p_came_from text default null, p_area text default null)
returns text
language plpgsql security definer set search_path = public as $$
declare o uuid; e uuid;
begin
  select org.id into o from public.organizations org join public.org_secrets s on s.org_id = org.id
    where org.slug = org_slug and s.webhook_secret = secret and 'integrations' = any (org.addons);
  if o is null then return 'unauthorized'; end if;
  select ev.id into e from public.events ev where ev.org_id = o and ev.slug = event_slug;
  if e is null then return 'no_event'; end if;
  if p_email is null or position('@' in p_email) = 0 then return 'bad_email'; end if;
  insert into public.event_registrations (event_id, name, email, status, checked_in, source, registered_at, came_from, area)
    values (e, left(p_name, 120), lower(left(p_email, 200)), coalesce(nullif(p_status, ''), 'going'), coalesce(p_checked_in, false), 'webhook', now(), left(p_came_from, 80), left(p_area, 80))
    on conflict (event_id, email) do update set name = excluded.name, status = excluded.status,
      checked_in = public.event_registrations.checked_in or excluded.checked_in,
      came_from = coalesce(excluded.came_from, public.event_registrations.came_from),
      area = coalesce(excluded.area, public.event_registrations.area);
  return 'ok';
end $$;
grant execute on function public.webhook_register(text, text, text, text, text, text, boolean, text, text) to anon, authenticated;

-- ---------- FaithTech LA's own organization ----------
-- Its web address is /ftla. Older setups used faithtech-la, so rename that once.
update public.organizations set slug = 'ftla'
where slug = 'faithtech-la' and not exists (select 1 from public.organizations where slug = 'ftla');
-- True once the built-in events from lib/events.ts have been copied into the database.
alter table public.organizations add column if not exists builtins_imported boolean not null default false;
-- The homepage's sections (banner, events, about, links, custom HTML...) in order. Empty means the starter layout.
alter table public.organizations add column if not exists home_sections jsonb;
-- Comes with every add-on. The admins listed at the bottom of this file become its owners.
insert into public.organizations (slug, name, about, website, is_nonprofit, addons)
values ('ftla', 'FaithTech LA', 'Christians in tech in Los Angeles, building for the good of the city.', 'https://faithtech.com', true,
  '{participant_hub,integrations,reporting,custom_branding}')
on conflict (slug) do nothing;
update public.organizations set addons = '{participant_hub,integrations,reporting,custom_branding}' where slug = 'ftla';
insert into public.event_types (org_id, name, features)
select o.id, t.name, t.features
from public.organizations o,
  (values ('Meetup', '{location,registration}'::text[]),
          ('Dinner', '{location,parking,registration,food}'::text[]),
          ('Workshop', '{location,parking,registration,agenda,speakers,food}'::text[]),
          ('Hackathon', '{location,parking,registration,agenda,food,hackathon,perks,on_the_day}'::text[]),
          ('Conference', '{location,parking,registration,agenda,speakers,food,perks,on_the_day}'::text[])) as t(name, features)
where o.slug = 'ftla' and not exists (select 1 from public.event_types et where et.org_id = o.id);
insert into public.org_secrets (org_id) select id from public.organizations where slug = 'ftla' on conflict do nothing;
-- Setups that already copied the built-in events in don't need it again (it would bring back ones you removed).
update public.organizations o set builtins_imported = true
where o.slug = 'ftla' and not o.builtins_imported and exists (select 1 from public.events e where e.org_id = o.id);

-- Any team member's first visit to the admin copies the built-in events in. This marks it done.
create or replace function public.mark_builtins_imported(o uuid) returns void
language sql security definer set search_path = public as $$
  update public.organizations set builtins_imported = true where id = o and public.is_org_member(o);
$$;
grant execute on function public.mark_builtins_imported(uuid) to authenticated;

-- ---------- Recently deleted events ----------
-- Deleting an event moves it to "Recently deleted" (it can be restored). Only "Delete forever" removes it.
alter table public.events add column if not exists deleted_at timestamptz;
-- The public never sees a deleted event. Your team still does, so it can restore it.
drop policy if exists "read published or own" on public.events;
create policy "read published or own" on public.events for select
  using ((published and deleted_at is null) or public.is_org_member(org_id));

-- When an event is deleted forever, also clear what was stored under its id.
-- (Registrations and planning rows are removed by the database on their own.)
create or replace function public.cleanup_deleted_event() returns trigger
language plpgsql security definer set search_path = public as $$
begin
  delete from public.announcements where event_slug = old.id::text;
  delete from public.saved_sessions where event_slug = old.id::text;
  return old;
end $$;
drop trigger if exists cleanup_deleted_event on public.events;
create trigger cleanup_deleted_event after delete on public.events
  for each row execute function public.cleanup_deleted_event();

-- ---------- Social events ----------
-- Announcements, activity forms and connect cards are now features an event type can switch on.
-- Types made before this keep announcements and connect cards, so nothing disappears.
update public.event_types
  set features = features || '{announcements,connect_cards}'::text[]
  where not (features && '{announcements,activity_forms,connect_cards}'::text[]);
-- Every organization gets a light "Social" type for dinners and parties.
insert into public.event_types (org_id, name, features)
select o.id, 'Social', '{announcements,activity_forms,connect_cards}'::text[]
from public.organizations o
where not exists (
  select 1 from public.event_types et
  where et.org_id = o.id and (et.name = 'Social' or et.features @> '{activity_forms}'::text[])
);

-- ---------- Members: people who signed up through an organization ----------
-- org_members holds everyone who belongs to an organization. "member" is a regular community
-- member with no admin access. Owners, admins and organizers are the team.
alter table public.org_members drop constraint if exists org_members_role_check;
alter table public.org_members add constraint org_members_role_check
  check (role in ('owner', 'admin', 'organizer', 'member'));
alter table public.org_members add column if not exists joined_at timestamptz not null default now();

-- "Team" means owner, admin or organizer. Members don't count.
create or replace function public.is_org_member(o uuid) returns boolean
language sql stable security definer set search_path = public as $$
  select exists (select 1 from public.org_members m where m.org_id = o and m.user_id = auth.uid() and m.role <> 'member');
$$;

create or replace function public.manages_event(event_key text) returns boolean
language plpgsql stable security definer set search_path = public as $$
begin
  return exists (
    select 1 from public.events e join public.org_members m on m.org_id = e.org_id
    where e.id::text = event_key and m.user_id = auth.uid() and m.role <> 'member'
  );
exception when undefined_table then
  return false;
end $$;

create or replace function public.edits_chapter(o uuid, c uuid) returns boolean
language sql stable security definer set search_path = public as $$
  select exists (
    select 1 from public.org_members m
    where m.org_id = o and m.user_id = auth.uid() and m.role <> 'member' and (m.chapter_id is null or m.chapter_id = c)
  );
$$;

-- Signing up or in from an organization's page makes you one of its members.
create or replace function public.join_org(org_slug text) returns void
language plpgsql security definer set search_path = public as $$
declare o uuid;
begin
  if auth.uid() is null then return; end if;
  select id into o from public.organizations where slug = org_slug;
  if o is null then return; end if;
  insert into public.org_members (org_id, user_id, role) values (o, auth.uid(), 'member')
    on conflict (org_id, user_id) do nothing;
end $$;

-- Admins change a person's role: member, organizer or admin. The owner can't be changed.
create or replace function public.set_org_role(o uuid, target uuid, new_role text) returns void
language plpgsql security definer set search_path = public as $$
begin
  if not public.is_org_admin(o) then raise exception 'Only organization admins can change roles'; end if;
  if new_role not in ('member', 'organizer', 'admin') then raise exception 'Role must be member, organizer or admin'; end if;
  update public.org_members set role = new_role
    where org_id = o and user_id = target and role <> 'owner';
end $$;

-- Everyone in an organization, for its Members page. Only the team can see it.
drop function if exists public.org_people(uuid);
create or replace function public.org_people(o uuid)
returns table (user_id uuid, role text, display_name text, email text, joined_at timestamptz)
language sql stable security definer set search_path = public as $$
  select m.user_id, m.role, p.display_name, p.email, m.joined_at
  from public.org_members m left join public.profiles p on p.id = m.user_id
  where m.org_id = o and public.is_org_member(o)
  order by case m.role when 'owner' then 0 when 'admin' then 1 when 'organizer' then 2 else 3 end, p.display_name;
$$;

-- ---------- Sections switched on per event (December 2026) ----------
-- Each event picks its own sections (food, agenda, speakers...) on its settings page.
-- Empty (null) means "use the event type's sections", which is how older events keep working.
alter table public.events add column if not exists features text[];

-- Social events don't have food and drinks.
update public.event_types set features = array_remove(features, 'food') where name = 'Social';
update public.events e set features = array_remove(e.features, 'food')
  from public.event_types t where e.type_id = t.id and t.name = 'Social' and e.features is not null;

-- People at an event who chose to be in the member directory, for the hub's Participants tab.
-- "At the event" means registered with the same email, or saved a session to their schedule.
create or replace function public.event_participants(event_key text)
returns table (display_name text, avatar_url text, headline text, skills text[], interests text[], share_token text, linkedin_url text, website_url text)
language sql stable security definer set search_path = public as $$
  select
    case when p.share_name then p.display_name else 'Member' end,
    case when p.share_photo then p.avatar_url end,
    p.headline, p.skills, p.interests, p.share_token,
    case when p.share_linkedin then p.linkedin_url end,
    case when p.share_website then p.website_url end
  from public.profiles p
  where auth.uid() is not null and p.in_directory
    and (
      exists (select 1 from public.saved_sessions s where s.user_id = p.id and s.event_slug = event_key)
      or exists (
        select 1 from public.event_registrations r
        where r.event_id::text = event_key and lower(r.email) = lower(p.email) and r.status not in ('not_going', 'declined', 'cancelled', 'canceled')
      )
    )
  order by p.display_name
  limit 500;
$$;
grant execute on function public.event_participants(text) to authenticated;

-- ---------- Meal preferences per event ----------
-- Each person picks meal preferences for each event on its Food & Drinks tab.
create table if not exists public.event_meal_prefs (
  user_id uuid not null references auth.users (id) on delete cascade,
  event_key text not null,
  prefs text[] not null default '{}',
  updated_at timestamptz not null default now(),
  primary key (user_id, event_key)
);
alter table public.event_meal_prefs enable row level security;
drop policy if exists "own meal prefs" on public.event_meal_prefs;
create policy "own meal prefs" on public.event_meal_prefs for all using (user_id = auth.uid()) with check (user_id = auth.uid());
drop policy if exists "team reads meal prefs" on public.event_meal_prefs;
create policy "team reads meal prefs" on public.event_meal_prefs for select using (public.manages_event(event_key) or public.is_staff());

-- The event report counts each person's meal preferences for that event
-- (or their older profile-wide preferences if they haven't picked any for it).
create or replace function public.event_report(event_key text)
returns table (registered bigint, going bigint, checked_in bigint, hub_people bigint, meal_counts jsonb, session_counts jsonb)
language plpgsql stable security definer set search_path = public as $$
begin
  if not (public.manages_event(event_key) or public.is_staff()) then
    raise exception 'Not allowed';
  end if;
  return query
  with regs as (
    select r.* from public.event_registrations r where r.event_id::text = event_key
  ),
  hub as (
    select distinct s.user_id from public.saved_sessions s where s.event_slug = event_key
    union
    select m.user_id from public.event_meal_prefs m where m.event_key = event_report.event_key
  ),
  people as (
    select coalesce(m.prefs, p.meal_prefs) as meal_prefs
    from public.profiles p
    left join public.event_meal_prefs m on m.user_id = p.id and m.event_key = event_report.event_key
    where p.id in (select user_id from hub) or lower(p.email) in (select lower(email) from regs)
  )
  select
    (select count(*) from regs),
    (select count(*) from regs where status = 'going'),
    (select count(*) from regs where checked_in),
    (select count(*) from hub),
    coalesce((select jsonb_object_agg(mp, n) from (select unnest(meal_prefs) mp, count(*) n from people group by 1) t), '{}'::jsonb),
    coalesce((select jsonb_object_agg(session_id, n) from (select session_id, count(*) n from public.saved_sessions where event_slug = event_key group by 1) t), '{}'::jsonb);
end $$;

-- ---------- Profiles for people who signed up before this file was run ----------
insert into public.profiles (id, email, display_name, avatar_url, contact_email)
select u.id, u.email,
  coalesce(u.raw_user_meta_data ->> 'full_name', u.raw_user_meta_data ->> 'name', split_part(u.email, '@', 1)),
  u.raw_user_meta_data ->> 'avatar_url', u.email
from auth.users u
on conflict (id) do nothing;

-- ============================================================
-- EDIT HERE: your email, so your account is an admin.
-- Add more lines like this for other organizers.
-- ============================================================
insert into public.bootstrap_admins (email) values ('you@example.com') on conflict do nothing;

select set_config('app.allow_roles', 'on', false);
update public.profiles p set roles = array['attendee', 'organizer', 'admin']
from public.bootstrap_admins b where lower(p.email) = lower(b.email);
select set_config('app.allow_roles', 'off', false);

-- The admins above own FaithTech LA's organization.
insert into public.org_members (org_id, user_id, role)
select o.id, p.id, 'owner'
from public.organizations o, public.profiles p, public.bootstrap_admins b
where o.slug = 'ftla' and lower(p.email) = lower(b.email)
on conflict (org_id, user_id) do nothing;


-- ---------- December 2026: sign-up questions, contact card skills, post-event surveys ----------
-- ---------- Sign-up questions ----------
-- Everyone answers these once, the first time they sign in.
alter table public.profiles add column if not exists region text;
alter table public.profiles add column if not exists heard_from text;

-- The choices for those questions. Admins edit them in the admin under Settings > Sign-up questions.
-- { "regions": ["Inland Empire", ...], "sources": ["A friend", ...] }. Empty means the built-in lists.
alter table public.organizations add column if not exists signup_questions jsonb not null default '{}';

-- ---------- Contact cards show skills, interests and headline ----------
drop function if exists public.get_share_card(text);
create or replace function public.get_share_card(token text)
returns table (id uuid, display_name text, avatar_url text, contact_email text, phone text, linkedin_url text, website_url text, headline text, skills text[], interests text[], region text)
language sql stable security definer set search_path = public as $$
  select p.id,
    case when p.share_name then p.display_name end,
    case when p.share_photo then p.avatar_url end,
    case when p.share_email then p.contact_email end,
    case when p.share_phone then p.phone end,
    case when p.share_linkedin then p.linkedin_url end,
    case when p.share_website then p.website_url end,
    p.headline, p.skills, p.interests, p.region
  from public.profiles p where p.share_token = token;
$$;
grant execute on function public.get_share_card(text) to anon, authenticated;

-- ---------- Post-event surveys ----------
-- Each event's questions live in events.details.surveyQuestions. Answers are kept here,
-- one response per person per event. People see and change their own; the event's team sees all.
create table if not exists public.event_survey_responses (
  id uuid primary key default gen_random_uuid(),
  event_id uuid not null references public.events (id) on delete cascade,
  user_id uuid not null references auth.users (id) on delete cascade,
  -- { "<question id>": "answer" or ["several", "answers"] }
  answers jsonb not null default '{}',
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  unique (event_id, user_id)
);
alter table public.event_survey_responses enable row level security;
drop policy if exists "own survey response" on public.event_survey_responses;
create policy "own survey response" on public.event_survey_responses for all
  using (user_id = auth.uid()) with check (user_id = auth.uid());
drop policy if exists "team reads survey responses" on public.event_survey_responses;
create policy "team reads survey responses" on public.event_survey_responses for select
  using (public.manages_event(event_id::text));

-- ---------- Sign-up answers for an organization's Reporting page ----------
-- Counts of region and how-they-heard answers among the organization's members. Team only.
create or replace function public.org_signup_answers(o uuid)
returns table (question text, answer text, people bigint)
language sql stable security definer set search_path = public as $$
  select 'region', p.region, count(*) from public.org_members m join public.profiles p on p.id = m.user_id
    where m.org_id = o and p.region is not null and public.is_org_member(o) group by p.region
  union all
  select 'heard_from', p.heard_from, count(*) from public.org_members m join public.profiles p on p.id = m.user_id
    where m.org_id = o and p.heard_from is not null and public.is_org_member(o) group by p.heard_from;
$$;
grant execute on function public.org_signup_answers(uuid) to authenticated;

-- ---------- Members page: location and contact card link ----------
-- Everyone in an organization, for its Members page. Only the team can see it.
drop function if exists public.org_people(uuid);
create or replace function public.org_people(o uuid)
returns table (user_id uuid, role text, display_name text, email text, joined_at timestamptz, region text, share_token text)
language sql stable security definer set search_path = public as $$
  select m.user_id, m.role, p.display_name, p.email, m.joined_at, p.region, p.share_token
  from public.org_members m left join public.profiles p on p.id = m.user_id
  where m.org_id = o and public.is_org_member(o)
  order by case m.role when 'owner' then 0 when 'admin' then 1 when 'organizer' then 2 else 3 end, p.display_name;
$$;
grant execute on function public.org_people(uuid) to authenticated;

-- ---------- Community leaders: titles, shown first in the member directory ----------
-- An admin gives someone a leader title (like "City Director") on the Members page.
-- Anyone with a title counts as a community leader: they're listed in the directory first,
-- even if they haven't joined it themselves, and their card shows the title.
alter table public.org_members add column if not exists title text;

-- The leader title for a person: FaithTech LA's first, else any other organization's.
create or replace function public.leader_title(u uuid) returns text
language sql stable security definer set search_path = public as $$
  select m.title from public.org_members m join public.organizations o on o.id = m.org_id
  where m.user_id = u and coalesce(m.title, '') <> ''
  order by (o.slug = 'ftla') desc, m.joined_at
  limit 1;
$$;

drop function if exists public.directory_search(text);
create or replace function public.directory_search(q text default '')
returns table (display_name text, avatar_url text, headline text, skills text[], interests text[], share_token text, linkedin_url text, website_url text, title text, region text)
language sql stable security definer set search_path = public as $$
  select * from (
    select
      case when p.share_name then p.display_name else 'FaithTech member' end as display_name,
      case when p.share_photo then p.avatar_url end as avatar_url,
      p.headline, p.skills, p.interests, p.share_token,
      case when p.share_linkedin then p.linkedin_url end as linkedin_url,
      case when p.share_website then p.website_url end as website_url,
      public.leader_title(p.id) as title,
      p.region
    from public.profiles p
    where auth.uid() is not null
      and (p.in_directory or public.leader_title(p.id) is not null)
      and (coalesce(q, '') = ''
        or p.display_name ilike '%' || q || '%'
        or p.headline ilike '%' || q || '%'
        or p.region ilike '%' || q || '%'
        or public.leader_title(p.id) ilike '%' || q || '%'
        or exists (select 1 from unnest(p.skills || p.interests) t where t ilike '%' || q || '%'))
  ) d
  order by (d.title is null), d.display_name
  limit 300;
$$;
grant execute on function public.directory_search(text) to authenticated;

drop function if exists public.get_share_card(text);
create or replace function public.get_share_card(token text)
returns table (id uuid, display_name text, avatar_url text, contact_email text, phone text, linkedin_url text, website_url text, headline text, skills text[], interests text[], region text, title text)
language sql stable security definer set search_path = public as $$
  select p.id,
    case when p.share_name then p.display_name end,
    case when p.share_photo then p.avatar_url end,
    case when p.share_email then p.contact_email end,
    case when p.share_phone then p.phone end,
    case when p.share_linkedin then p.linkedin_url end,
    case when p.share_website then p.website_url end,
    p.headline, p.skills, p.interests, p.region, public.leader_title(p.id)
  from public.profiles p where p.share_token = token;
$$;
grant execute on function public.get_share_card(text) to anon, authenticated;

-- Members page: leaders (with a title) first, then the team, then everyone else.
drop function if exists public.org_people(uuid);
create or replace function public.org_people(o uuid)
returns table (user_id uuid, role text, display_name text, email text, joined_at timestamptz, region text, share_token text, title text)
language sql stable security definer set search_path = public as $$
  select m.user_id, m.role, p.display_name, p.email, m.joined_at, p.region, p.share_token, m.title
  from public.org_members m left join public.profiles p on p.id = m.user_id
  where m.org_id = o and public.is_org_member(o)
  order by (coalesce(m.title, '') = ''), case m.role when 'owner' then 0 when 'admin' then 1 when 'organizer' then 2 else 3 end, p.display_name;
$$;
grant execute on function public.org_people(uuid) to authenticated;

-- ---------- Admin and Organizer as separate checkboxes ----------
-- Someone can be an admin and an organizer at once. role still sets what they can do
-- (admin > organizer > member); organizer marks them as an event organizer either way.
alter table public.org_members add column if not exists organizer boolean not null default false;
update public.org_members set organizer = true where role = 'organizer' and not organizer;

-- Admins set both checkboxes for someone. The owner's row never changes.
create or replace function public.set_org_roles(o uuid, target uuid, make_admin boolean, make_organizer boolean) returns void
language plpgsql security definer set search_path = public as $$
begin
  if not public.is_org_admin(o) then raise exception 'Only organization admins can change roles'; end if;
  update public.org_members
    set role = case when make_admin then 'admin' when make_organizer then 'organizer' else 'member' end,
        organizer = make_organizer
    where org_id = o and user_id = target and role <> 'owner';
end $$;
grant execute on function public.set_org_roles(uuid, uuid, boolean, boolean) to authenticated;

-- Add someone to the team by email, with either or both checkboxes.
create or replace function public.add_team_member(o uuid, member_email text, make_admin boolean, make_organizer boolean) returns text
language plpgsql security definer set search_path = public as $$
declare uid uuid;
begin
  if not public.is_org_admin(o) then raise exception 'Only organization admins can add teammates'; end if;
  if not make_admin and not make_organizer then raise exception 'Tick Admin, Organizer or both'; end if;
  select id into uid from public.profiles where lower(email) = lower(member_email);
  if uid is null then return 'not_found'; end if;
  insert into public.org_members (org_id, user_id, role, organizer)
    values (o, uid, case when make_admin then 'admin' else 'organizer' end, make_organizer)
    on conflict (org_id, user_id) do update set role = excluded.role, organizer = excluded.organizer
    where public.org_members.role <> 'owner';
  return 'ok';
end $$;
grant execute on function public.add_team_member(uuid, text, boolean, boolean) to authenticated;

-- Members page, now with the organizer checkbox.
drop function if exists public.org_people(uuid);
create or replace function public.org_people(o uuid)
returns table (user_id uuid, role text, display_name text, email text, joined_at timestamptz, region text, share_token text, title text, organizer boolean)
language sql stable security definer set search_path = public as $$
  select m.user_id, m.role, p.display_name, p.email, m.joined_at, p.region, p.share_token, m.title, m.organizer
  from public.org_members m left join public.profiles p on p.id = m.user_id
  where m.org_id = o and public.is_org_member(o)
  order by (coalesce(m.title, '') = ''), case m.role when 'owner' then 0 when 'admin' then 1 when 'organizer' then 2 else 3 end, p.display_name;
$$;
grant execute on function public.org_people(uuid) to authenticated;


-- ---------- Ways I can help (supabase/updates/2026-12-ways-to-help.sql) ----------
alter table public.profiles add column if not exists serve text[] not null default '{}';
alter table public.profiles add column if not exists contact_to_volunteer boolean not null default false;

-- Members page, now with how each person would like to help.
drop function if exists public.org_people(uuid);
create or replace function public.org_people(o uuid)
returns table (user_id uuid, role text, display_name text, email text, joined_at timestamptz, region text, share_token text, title text, organizer boolean, serve text[], contact_to_volunteer boolean)
language sql stable security definer set search_path = public as $$
  select m.user_id, m.role, p.display_name, p.email, m.joined_at, p.region, p.share_token, m.title, m.organizer, p.serve, p.contact_to_volunteer
  from public.org_members m left join public.profiles p on p.id = m.user_id
  where m.org_id = o and public.is_org_member(o)
  order by (coalesce(m.title, '') = ''), case m.role when 'owner' then 0 when 'admin' then 1 when 'organizer' then 2 else 3 end, p.display_name;
$$;
grant execute on function public.org_people(uuid) to authenticated;


-- ---------- Owners are just admins (supabase/updates/2026-12-owner-is-admin.sql) ----------
update public.org_members set role = 'admin' where role = 'owner';

-- Whoever creates an organization becomes its admin.
create or replace function public.handle_new_org() returns trigger
language plpgsql security definer set search_path = public as $$
begin
  if auth.uid() is not null then
    insert into public.org_members (org_id, user_id, role) values (new.id, auth.uid(), 'admin') on conflict do nothing;
  end if;
  insert into public.org_secrets (org_id) values (new.id) on conflict do nothing;
  return new;
end $$;

-- Admins can delete their organization.
drop policy if exists "owners delete org" on public.organizations;
drop policy if exists "admins delete org" on public.organizations;
create policy "admins delete org" on public.organizations for delete using (public.is_org_admin(id));

-- Admins set the Admin and Organizer checkboxes for anyone, but never remove the last admin.
create or replace function public.set_org_roles(o uuid, target uuid, make_admin boolean, make_organizer boolean) returns void
language plpgsql security definer set search_path = public as $$
begin
  if not public.is_org_admin(o) then raise exception 'Only organization admins can change roles'; end if;
  if not make_admin
     and exists (select 1 from public.org_members where org_id = o and user_id = target and role in ('owner', 'admin'))
     and not exists (select 1 from public.org_members where org_id = o and user_id <> target and role in ('owner', 'admin')) then
    raise exception 'Every organization needs at least one admin. Make someone else an admin first.';
  end if;
  update public.org_members
    set role = case when make_admin then 'admin' when make_organizer then 'organizer' else 'member' end,
        organizer = make_organizer
    where org_id = o and user_id = target;
end $$;
grant execute on function public.set_org_roles(uuid, uuid, boolean, boolean) to authenticated;

-- Adding someone by email can now update anyone's checkboxes too.
create or replace function public.add_team_member(o uuid, member_email text, make_admin boolean, make_organizer boolean) returns text
language plpgsql security definer set search_path = public as $$
declare uid uuid;
begin
  if not public.is_org_admin(o) then raise exception 'Only organization admins can add teammates'; end if;
  if not make_admin and not make_organizer then raise exception 'Tick Admin, Organizer or both'; end if;
  select id into uid from public.profiles where lower(email) = lower(member_email);
  if uid is null then return 'not_found'; end if;
  insert into public.org_members (org_id, user_id, role, organizer)
    values (o, uid, case when make_admin then 'admin' else 'organizer' end, make_organizer)
    on conflict (org_id, user_id) do update set role = excluded.role, organizer = excluded.organizer
    where public.org_members.role not in ('owner', 'admin') or excluded.role = 'admin';
  return 'ok';
end $$;
grant execute on function public.add_team_member(uuid, text, boolean, boolean) to authenticated;


-- ---------- Member reporting (supabase/updates/2026-12-member-reporting.sql) ----------
alter table public.profiles add column if not exists work text[] not null default '{}';
alter table public.profiles add column if not exists serve text[] not null default '{}';
alter table public.profiles add column if not exists contact_to_volunteer boolean not null default false;

-- Everyone in an organization with their sign-up answers, for the Members and Reporting pages. Team only.
drop function if exists public.org_people(uuid);
create or replace function public.org_people(o uuid)
returns table (user_id uuid, role text, display_name text, email text, joined_at timestamptz, region text, share_token text, title text, organizer boolean,
               serve text[], contact_to_volunteer boolean, heard_from text, work text[])
language sql stable security definer set search_path = public as $$
  select m.user_id, m.role, p.display_name, p.email, m.joined_at, p.region, p.share_token, m.title, m.organizer,
         p.serve, p.contact_to_volunteer, p.heard_from, p.work
  from public.org_members m left join public.profiles p on p.id = m.user_id
  where m.org_id = o and public.is_org_member(o)
  order by (coalesce(m.title, '') = ''), case m.role when 'owner' then 0 when 'admin' then 1 when 'organizer' then 2 else 3 end, p.display_name;
$$;
grant execute on function public.org_people(uuid) to authenticated;

-- ---------- Admins see a member's whole contact card (supabase/updates/2026-12-admin-full-card.sql) ----------
-- Everyone else sees only what the member chose to share (get_share_card).
-- Returns a row only when the viewer is a site admin or an admin of an organization the member belongs to.
create or replace function public.get_full_card(token text)
returns table (id uuid, display_name text, avatar_url text, contact_email text, phone text, linkedin_url text, website_url text,
               headline text, skills text[], interests text[], region text, work text[], serve text[], contact_to_volunteer boolean)
language sql stable security definer set search_path = public as $$
  select p.id, p.display_name, p.avatar_url, coalesce(p.contact_email, p.email), p.phone, p.linkedin_url, p.website_url,
         p.headline, p.skills, p.interests, p.region, p.work, p.serve, p.contact_to_volunteer
  from public.profiles p
  where p.share_token = token
    and (public.has_role('admin') or exists (
      select 1 from public.org_members t
      join public.org_members a on a.org_id = t.org_id
      where t.user_id = p.id and a.user_id = auth.uid() and a.role in ('owner', 'admin')));
$$;
grant execute on function public.get_full_card(text) to authenticated;

-- The shared card also shows the ways a member can help.
drop function if exists public.get_share_card(text);
create or replace function public.get_share_card(token text)
returns table (id uuid, display_name text, avatar_url text, contact_email text, phone text, linkedin_url text, website_url text, headline text, skills text[], interests text[], region text,
               serve text[], contact_to_volunteer boolean)
language sql stable security definer set search_path = public as $$
  select p.id,
    case when p.share_name then p.display_name end,
    case when p.share_photo then p.avatar_url end,
    case when p.share_email then p.contact_email end,
    case when p.share_phone then p.phone end,
    case when p.share_linkedin then p.linkedin_url end,
    case when p.share_website then p.website_url end,
    p.headline, p.skills, p.interests, p.region, p.serve, p.contact_to_volunteer
  from public.profiles p where p.share_token = token;
$$;
grant execute on function public.get_share_card(text) to anon, authenticated;

-- ---------- Each organization's list of lead titles (supabase/updates/2026-12-lead-titles.sql) ----------
-- The choices in the title dropdown on the Leads page. Empty (null) means the built-in list.
alter table public.organizations add column if not exists lead_titles text[];

-- ---------- Male or female, for demographics (supabase/updates/2026-12-gender.sql) ----------
-- Asked at sign-up and on My Profile. Only the organization's team (admins and leads) sees it, on Demographics.
alter table public.profiles add column if not exists gender text;
alter table public.profiles drop constraint if exists profiles_gender_check;
update public.profiles set gender = null where gender is not null and gender not in ('Male', 'Female');
alter table public.profiles add constraint profiles_gender_check check (gender is null or gender in ('Male', 'Female'));

drop function if exists public.org_people(uuid);
create or replace function public.org_people(o uuid)
returns table (user_id uuid, role text, display_name text, email text, joined_at timestamptz, region text, share_token text, title text, organizer boolean,
               serve text[], contact_to_volunteer boolean, heard_from text, work text[], gender text)
language sql stable security definer set search_path = public as $$
  select m.user_id, m.role, p.display_name, p.email, m.joined_at, p.region, p.share_token, m.title, m.organizer,
         p.serve, p.contact_to_volunteer, p.heard_from, p.work,
         case when exists (select 1 from public.org_members me where me.org_id = o and me.user_id = auth.uid() and me.role <> 'member') then p.gender end
  from public.org_members m left join public.profiles p on p.id = m.user_id
  where m.org_id = o and public.is_org_member(o)
  order by (coalesce(m.title, '') = ''), case m.role when 'owner' then 0 when 'admin' then 1 when 'organizer' then 2 else 3 end, p.display_name;
$$;
grant execute on function public.org_people(uuid) to authenticated;

-- ---------- Push notifications (supabase/updates/2026-12-push-notifications.sql) ----------
-- One row per device that turned notifications on. People manage only their own devices.
create table if not exists public.push_subscriptions (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users (id) on delete cascade,
  endpoint text not null unique,
  p256dh text not null,
  auth text not null,
  user_agent text,
  created_at timestamptz not null default now()
);
alter table public.push_subscriptions enable row level security;
drop policy if exists "own push subscriptions" on public.push_subscriptions;
create policy "own push subscriptions" on public.push_subscriptions for all
  using (user_id = auth.uid()) with check (user_id = auth.uid());

-- The devices to notify about one event: everyone registered for it (matched by email) and its team.
-- Only the event's own team can ask. The keys are useless without the site's private push key.
create or replace function public.event_push_targets(event_key text)
returns table (id uuid, endpoint text, p256dh text, auth text)
language sql stable security definer set search_path = public as $$
  select distinct s.id, s.endpoint, s.p256dh, s.auth
  from public.push_subscriptions s
  join public.profiles p on p.id = s.user_id
  where public.manages_event(event_key)
    and (
      exists (select 1 from public.event_registrations r where r.event_id::text = event_key and lower(r.email) = lower(p.email))
      or exists (select 1 from public.events e join public.org_members m on m.org_id = e.org_id where e.id::text = event_key and m.user_id = s.user_id)
    );
$$;
grant execute on function public.event_push_targets(text) to authenticated;

-- Removing a device that the push service says is gone (any signed-in sender may clean up a dead endpoint).
create or replace function public.forget_push_endpoint(dead text) returns void
language sql security definer set search_path = public as $$
  delete from public.push_subscriptions where endpoint = dead;
$$;
grant execute on function public.forget_push_endpoint(text) to authenticated;

-- ---------- Sign-up questions built like a Google Form (supabase/updates/2026-12-custom-signup-questions.sql) ----------
-- Admins add their own questions under Community Settings > Sign-up questions (saved in organizations.signup_questions).
-- Each person's answers are saved on their profile, by question id. Only the organization's team (admins and leads)
-- sees them, on Demographics, the same as gender.
alter table public.profiles add column if not exists signup_answers jsonb not null default '{}'::jsonb;

drop function if exists public.org_people(uuid);
create or replace function public.org_people(o uuid)
returns table (user_id uuid, role text, display_name text, email text, joined_at timestamptz, region text, share_token text, title text, organizer boolean,
               serve text[], contact_to_volunteer boolean, heard_from text, work text[], gender text, signup_answers jsonb)
language sql stable security definer set search_path = public as $$
  with me as (
    select exists (select 1 from public.org_members x where x.org_id = o and x.user_id = auth.uid() and x.role <> 'member') as team
  )
  select m.user_id, m.role, p.display_name, p.email, m.joined_at, p.region, p.share_token, m.title, m.organizer,
         p.serve, p.contact_to_volunteer, p.heard_from, p.work,
         case when me.team then p.gender end,
         case when me.team then p.signup_answers end
  from public.org_members m left join public.profiles p on p.id = m.user_id cross join me
  where m.org_id = o and public.is_org_member(o)
  order by (coalesce(m.title, '') = ''), case m.role when 'owner' then 0 when 'admin' then 1 when 'organizer' then 2 else 3 end, p.display_name;
$$;
grant execute on function public.org_people(uuid) to authenticated;

-- ---------- Prayer bank (supabase/updates/2026-12-prayer-bank.sql) ----------
create table if not exists public.prayer_requests (
  id uuid primary key default gen_random_uuid(),
  org_id uuid not null references public.organizations (id) on delete cascade,
  user_id uuid not null references auth.users (id) on delete cascade,
  body text not null check (char_length(body) between 1 and 2000),
  show_name boolean not null default true,
  answered_at timestamptz,
  created_at timestamptz not null default now()
);
create index if not exists prayer_requests_org_idx on public.prayer_requests (org_id, created_at desc);
create index if not exists prayer_requests_user_idx on public.prayer_requests (user_id);

create table if not exists public.prayers (
  id uuid primary key default gen_random_uuid(),
  request_id uuid not null references public.prayer_requests (id) on delete cascade,
  user_id uuid not null references auth.users (id) on delete cascade,
  message text check (message is null or char_length(message) <= 1000),
  thanks text check (thanks is null or char_length(thanks) <= 1000),
  thanks_named boolean not null default true,
  thanked_at timestamptz,
  created_at timestamptz not null default now(),
  unique (request_id, user_id)
);
create index if not exists prayers_user_idx on public.prayers (user_id);

alter table public.prayer_requests enable row level security;
alter table public.prayers enable row level security;
-- No policies on purpose: only the functions below read and write these tables.

-- Any member of a community, whatever their role (the team helper is_org_member leaves members out).
create or replace function public.belongs_to_org(o uuid) returns boolean
language sql stable security definer set search_path = public as $$
  select exists (select 1 from public.org_members m where m.org_id = o and m.user_id = auth.uid());
$$;

-- ---------- Reading ----------

-- Every request in the communities I belong to, newest first, with who prayed.
-- For my own requests, each prayer's words and my thank-you are included.
-- For requests I prayed for, my own prayer and any thank-you to me are included.
create or replace function public.prayer_bank()
returns table (
  id uuid, org_slug text, org_name text, body text, created_at timestamptz, answered_at timestamptz,
  is_mine boolean, show_name boolean, author_name text, author_avatar text,
  prayed_by jsonb, i_prayed boolean, my_message text, my_thanks text, thanks_from text,
  prayers jsonb
)
language sql stable security definer set search_path = public as $$
  select
    r.id, o.slug, o.name, r.body, r.created_at, r.answered_at,
    r.user_id = auth.uid(),
    r.show_name,
    case when r.show_name or r.user_id = auth.uid() then coalesce(ap.display_name, 'A member') end,
    case when r.show_name or r.user_id = auth.uid() then ap.avatar_url end,
    -- Who prayed: names only, never the words.
    coalesce((
      select jsonb_agg(jsonb_build_object('name', coalesce(pp.display_name, 'A member'), 'avatar', pp.avatar_url) order by p.created_at)
      from public.prayers p left join public.profiles pp on pp.id = p.user_id
      where p.request_id = r.id
    ), '[]'::jsonb),
    mine.id is not null,
    mine.message,
    mine.thanks,
    case when mine.thanks is not null then
      case when mine.thanks_named then coalesce(ap.display_name, 'A member') end
    end,
    -- The full prayers, only on my own requests.
    case when r.user_id = auth.uid() then coalesce((
      select jsonb_agg(jsonb_build_object(
        'id', p.id, 'name', coalesce(pp.display_name, 'A member'), 'avatar', pp.avatar_url,
        'message', p.message, 'created_at', p.created_at,
        'thanks', p.thanks, 'thanks_named', p.thanks_named
      ) order by p.created_at)
      from public.prayers p left join public.profiles pp on pp.id = p.user_id
      where p.request_id = r.id
    ), '[]'::jsonb) end
  from public.prayer_requests r
  join public.organizations o on o.id = r.org_id
  left join public.profiles ap on ap.id = r.user_id
  left join public.prayers mine on mine.request_id = r.id and mine.user_id = auth.uid()
  where public.belongs_to_org(r.org_id)
  order by r.created_at desc
  limit 300;
$$;
grant execute on function public.prayer_bank() to authenticated;

-- ---------- Writing ----------

create or replace function public.add_prayer_request(org_slug text, request_body text, show_my_name boolean)
returns uuid
language plpgsql security definer set search_path = public as $$
declare o uuid; new_id uuid;
begin
  select id into o from public.organizations where slug = org_slug;
  if o is null or not public.belongs_to_org(o) then raise exception 'Join this community to share a prayer request'; end if;
  insert into public.prayer_requests (org_id, user_id, body, show_name)
    values (o, auth.uid(), left(trim(request_body), 2000), coalesce(show_my_name, true))
    returning id into new_id;
  return new_id;
end $$;
grant execute on function public.add_prayer_request(text, text, boolean) to authenticated;

-- The requester removes their request; the community's team can too, to keep the bank kind and safe.
create or replace function public.delete_prayer_request(request uuid) returns void
language plpgsql security definer set search_path = public as $$
begin
  delete from public.prayer_requests r
  where r.id = request and (r.user_id = auth.uid() or public.is_org_member(r.org_id));
end $$;
grant execute on function public.delete_prayer_request(uuid) to authenticated;

-- The requester marks a prayer answered (or not yet).
create or replace function public.set_prayer_answered(request uuid, answered boolean) returns void
language plpgsql security definer set search_path = public as $$
begin
  update public.prayer_requests
    set answered_at = case when answered then coalesce(answered_at, now()) end
  where id = request and user_id = auth.uid();
end $$;
grant execute on function public.set_prayer_answered(uuid, boolean) to authenticated;

-- "Prayed for you": records that I prayed, with my optional prayer. Calling it again updates the words.
create or replace function public.pray_for(request uuid, prayer_message text) returns void
language plpgsql security definer set search_path = public as $$
declare r public.prayer_requests;
begin
  select * into r from public.prayer_requests where id = request;
  if r.id is null or not public.belongs_to_org(r.org_id) then raise exception 'Prayer request not found'; end if;
  if r.user_id = auth.uid() then raise exception 'This is your own request'; end if;
  insert into public.prayers (request_id, user_id, message)
    values (request, auth.uid(), nullif(left(trim(coalesce(prayer_message, '')), 1000), ''))
    on conflict (request_id, user_id) do update set message = excluded.message;
end $$;
grant execute on function public.pray_for(uuid, text) to authenticated;

-- Taking back "Prayed for you" removes my prayer.
create or replace function public.unpray(request uuid) returns void
language sql security definer set search_path = public as $$
  delete from public.prayers where request_id = request and user_id = auth.uid();
$$;
grant execute on function public.unpray(uuid) to authenticated;

-- The requester thanks someone who prayed, with or without their name.
create or replace function public.thank_prayer(prayer uuid, thanks_message text, show_my_name boolean) returns void
language plpgsql security definer set search_path = public as $$
begin
  update public.prayers p
    set thanks = nullif(left(trim(coalesce(thanks_message, '')), 1000), ''),
        thanks_named = coalesce(show_my_name, true),
        thanked_at = now()
  from public.prayer_requests r
  where p.id = prayer and r.id = p.request_id and r.user_id = auth.uid();
end $$;
grant execute on function public.thank_prayer(uuid, text, boolean) to authenticated;

-- ---------- Notifications ----------

-- The requester's devices, so someone who just prayed can let them know.
-- Only someone who has prayed for the request can ask.
create or replace function public.prayer_push_targets(request uuid)
returns table (id uuid, endpoint text, p256dh text, auth text)
language sql stable security definer set search_path = public as $$
  select s.id, s.endpoint, s.p256dh, s.auth
  from public.prayer_requests r
  join public.push_subscriptions s on s.user_id = r.user_id
  where r.id = request
    and exists (select 1 from public.prayers p where p.request_id = r.id and p.user_id = auth.uid());
$$;
grant execute on function public.prayer_push_targets(uuid) to authenticated;

-- The devices of someone who prayed, so the requester can send a thank-you.
-- Only the requester can ask.
create or replace function public.thanks_push_targets(prayer uuid)
returns table (id uuid, endpoint text, p256dh text, auth text)
language sql stable security definer set search_path = public as $$
  select s.id, s.endpoint, s.p256dh, s.auth
  from public.prayers p
  join public.prayer_requests r on r.id = p.request_id
  join public.push_subscriptions s on s.user_id = p.user_id
  where p.id = prayer and r.user_id = auth.uid();
$$;
grant execute on function public.thanks_push_targets(uuid) to authenticated;

-- ---------- Leaders from members, leaders email domain, deleting users (supabase/updates/2026-12-leaders-and-users.sql) ----------
alter table public.organizations add column if not exists leader_email_domain text;

-- The leads shown on a community's homepage: name, title and photo only (never emails).
-- Anyone can see them, signed in or not, like the rest of the homepage.
-- With a leaders' email domain set, only leads with that kind of email show.
create or replace function public.org_leaders(org_slug text)
returns table (name text, title text, avatar text)
language sql stable security definer set search_path = public as $$
  select coalesce(p.display_name, 'A leader'), nullif(m.title, ''), p.avatar_url
  from public.organizations o
  join public.org_members m on m.org_id = o.id and m.organizer
  join public.profiles p on p.id = m.user_id
  where o.slug = org_slug
    and (coalesce(o.leader_email_domain, '') = '' or lower(p.email) like '%@' || lower(o.leader_email_domain))
  order by (coalesce(m.title, '') = ''), p.display_name;
$$;
grant execute on function public.org_leaders(text) to anon, authenticated;

-- ---------- Site admins: every user ----------

-- Find users by name or email, with the communities they belong to. Site admins only.
create or replace function public.site_users(q text)
returns table (id uuid, email text, display_name text, created_at timestamptz, communities text)
language sql stable security definer set search_path = public as $$
  select u.id, u.email::text, p.display_name, u.created_at,
    (select string_agg(o.name, ', ' order by o.name) from public.org_members m join public.organizations o on o.id = m.org_id where m.user_id = u.id)
  from auth.users u
  left join public.profiles p on p.id = u.id
  where public.has_role('admin')
    and (coalesce(q, '') = '' or u.email ilike '%' || q || '%' or p.display_name ilike '%' || q || '%')
  order by u.created_at desc
  limit 200;
$$;
grant execute on function public.site_users(text) to authenticated;

-- Deletes a user's account for good: their sign-in, profile, memberships, prayer requests,
-- saved contacts and devices. Site admins only. You can't delete yourself, or the last
-- admin of a community (make someone else its admin first).
create or replace function public.delete_user_account(target uuid) returns text
language plpgsql security definer set search_path = public as $$
declare stuck text;
begin
  if not public.has_role('admin') then raise exception 'Only site admins can delete users'; end if;
  if target = auth.uid() then raise exception 'You can''t delete your own account here'; end if;
  select string_agg(o.name, ', ') into stuck
  from public.org_members m join public.organizations o on o.id = m.org_id
  where m.user_id = target and m.role in ('owner', 'admin')
    and not exists (
      select 1 from public.org_members x
      where x.org_id = m.org_id and x.user_id <> target and x.role in ('owner', 'admin')
    );
  if stuck is not null then
    raise exception 'They are the only admin of %. Make someone else an admin there first.', stuck;
  end if;
  delete from auth.users where id = target;
  return 'deleted';
end $$;
grant execute on function public.delete_user_account(uuid) to authenticated;

-- ---------- Platform admin (supabase/updates/2026-12-platform-admin.sql) ----------
-- ---------- Community access: only a community's own team ----------

-- A community's team: its admins and leads ("organizer"). Plain members don't count.
create or replace function public.is_org_member(o uuid) returns boolean
language sql stable security definer set search_path = public as $$
  select exists (select 1 from public.org_members m where m.org_id = o and m.user_id = auth.uid() and m.role <> 'member');
$$;

-- A community's admins.
create or replace function public.is_org_admin(o uuid) returns boolean
language sql stable security definer set search_path = public as $$
  select exists (select 1 from public.org_members m where m.org_id = o and m.user_id = auth.uid() and m.role in ('owner', 'admin'));
$$;

-- An event's team.
create or replace function public.manages_event(event_key text) returns boolean
language plpgsql stable security definer set search_path = public as $$
begin
  return exists (
    select 1 from public.events e join public.org_members m on m.org_id = e.org_id
    where e.id::text = event_key and m.user_id = auth.uid() and m.role <> 'member'
  );
exception when undefined_table then
  return false;
end $$;

-- Whoever starts a community (a community admin, at /start) becomes its admin.
create or replace function public.handle_new_org() returns trigger
language plpgsql security definer set search_path = public as $$
begin
  if auth.uid() is not null then
    insert into public.org_members (org_id, user_id, role) values (new.id, auth.uid(), 'admin') on conflict do nothing;
  end if;
  insert into public.org_secrets (org_id) values (new.id) on conflict do nothing;
  return new;
end $$;

-- ---------- Site admins ----------

-- Every community, with how many people, admins and leads it has. Counts only, no names.
create or replace function public.site_communities()
returns table (id uuid, slug text, name text, created_at timestamptz, people int, admins int, leads int)
language sql stable security definer set search_path = public as $$
  select o.id, o.slug, o.name, o.created_at,
    (select count(*) from public.org_members m where m.org_id = o.id)::int,
    (select count(*) from public.org_members m where m.org_id = o.id and m.role in ('owner', 'admin'))::int,
    (select count(*) from public.org_members m where m.org_id = o.id and m.organizer)::int
  from public.organizations o
  where public.has_role('admin')
  order by o.name;
$$;
grant execute on function public.site_communities() to authenticated;

-- Deletes a community for good, with its events, members, prayer requests and everything else.
-- Site admins only. People's accounts stay.
create or replace function public.delete_community(o uuid) returns void
language plpgsql security definer set search_path = public as $$
begin
  if not public.has_role('admin') then raise exception 'Only site admins can delete a community'; end if;
  delete from public.organizations where id = o;
end $$;
grant execute on function public.delete_community(uuid) to authenticated;

-- Makes someone a community's admin by their email (they must have signed in once).
-- Site admins only: to hand a new community to its leader, or when a community has no admin left.
create or replace function public.site_set_community_admin(o uuid, admin_email text) returns text
language plpgsql security definer set search_path = public as $$
declare target uuid;
begin
  if not public.has_role('admin') then raise exception 'Only site admins can do this'; end if;
  select id into target from public.profiles where lower(email) = lower(trim(admin_email)) limit 1;
  if target is null then return 'not_found'; end if;
  insert into public.org_members (org_id, user_id, role) values (o, target, 'admin')
    on conflict (org_id, user_id) do update set role = 'admin';
  return 'ok';
end $$;
grant execute on function public.site_set_community_admin(uuid, text) to authenticated;


-- ---------- Notifications and answered prayers (supabase/updates/2026-12-notifications.sql) ----------
create table if not exists public.notifications (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users (id) on delete cascade,
  kind text not null,
  title text not null,
  body text,
  link text,
  read_at timestamptz,
  created_at timestamptz not null default now()
);
create index if not exists notifications_user_idx on public.notifications (user_id, created_at desc);

alter table public.notifications enable row level security;
-- People read, mark read and clear only their own. New ones are only made by the functions below.
drop policy if exists "own notifications read" on public.notifications;
create policy "own notifications read" on public.notifications for select using (user_id = auth.uid());
drop policy if exists "own notifications update" on public.notifications;
create policy "own notifications update" on public.notifications for update using (user_id = auth.uid()) with check (user_id = auth.uid());
drop policy if exists "own notifications delete" on public.notifications;
create policy "own notifications delete" on public.notifications for delete using (user_id = auth.uid());

-- Marks all of my notifications read.
create or replace function public.read_all_notifications() returns void
language sql security definer set search_path = public as $$
  update public.notifications set read_at = now() where user_id = auth.uid() and read_at is null;
$$;
grant execute on function public.read_all_notifications() to authenticated;

-- ---------- Community Prayers, now with notifications ----------

-- "Prayed for you": records that I prayed, with my optional prayer, and lets the requester know.
create or replace function public.pray_for(request uuid, prayer_message text) returns void
language plpgsql security definer set search_path = public as $$
declare r public.prayer_requests; me_name text; words text; was_there boolean;
begin
  select * into r from public.prayer_requests where id = request;
  if r.id is null or not public.belongs_to_org(r.org_id) then raise exception 'Prayer request not found'; end if;
  if r.user_id = auth.uid() then raise exception 'This is your own request'; end if;
  words := nullif(left(trim(coalesce(prayer_message, '')), 1000), '');
  select exists (select 1 from public.prayers where request_id = request and user_id = auth.uid()) into was_there;
  insert into public.prayers (request_id, user_id, message)
    values (request, auth.uid(), words)
    on conflict (request_id, user_id) do update set message = excluded.message;
  select coalesce(nullif(trim(display_name), ''), 'Someone') into me_name from public.profiles where id = auth.uid();
  if not was_there then
    insert into public.notifications (user_id, kind, title, body, link)
      values (r.user_id, 'prayed', coalesce(me_name, 'Someone') || ' prayed for you', 'Someone in your community is praying for you.', '/hub/prayer');
  end if;
  if words is not null then
    insert into public.notifications (user_id, kind, title, body, link)
      values (r.user_id, 'prayer_words', coalesce(me_name, 'Someone') || ' wrote a prayer for you', 'Open My Requests to read it. Only you can see it.', '/hub/prayer');
  end if;
end $$;
grant execute on function public.pray_for(uuid, text) to authenticated;

-- The requester marks a prayer answered (or not yet). Marking it answered lets everyone who prayed know.
create or replace function public.set_prayer_answered(request uuid, answered boolean) returns void
language plpgsql security definer set search_path = public as $$
declare r public.prayer_requests; org_name text; who text;
begin
  select * into r from public.prayer_requests where id = request and user_id = auth.uid();
  if r.id is null then return; end if;
  update public.prayer_requests
    set answered_at = case when answered then coalesce(answered_at, now()) end
  where id = request;
  -- Only the first time it's marked answered.
  if answered and r.answered_at is null then
    select name into org_name from public.organizations where id = r.org_id;
    select nullif(trim(display_name), '') into who from public.profiles where id = r.user_id;
    insert into public.notifications (user_id, kind, title, body, link)
      select p.user_id, 'answered', 'Answered prayer',
        case when r.show_name and who is not null
          then 'Your prayers for a ' || org_name || ' member: ' || who || ' has been marked as answered.'
          else 'Your prayers for a ' || org_name || ' member have been marked as answered.'
        end,
        '/hub/prayer/requests'
      from public.prayers p where p.request_id = request;
  end if;
end $$;
grant execute on function public.set_prayer_answered(uuid, boolean) to authenticated;

-- The requester thanks someone who prayed, with or without their name, and it lands in their notifications.
create or replace function public.thank_prayer(prayer uuid, thanks_message text, show_my_name boolean) returns void
language plpgsql security definer set search_path = public as $$
declare target uuid; from_name text; note text;
begin
  note := nullif(left(trim(coalesce(thanks_message, '')), 1000), '');
  update public.prayers p
    set thanks = note,
        thanks_named = coalesce(show_my_name, true),
        thanked_at = now()
  from public.prayer_requests r
  where p.id = prayer and r.id = p.request_id and r.user_id = auth.uid()
  returning p.user_id into target;
  if target is null or note is null then return; end if;
  if coalesce(show_my_name, true) then
    select nullif(trim(display_name), '') into from_name from public.profiles where id = auth.uid();
  end if;
  insert into public.notifications (user_id, kind, title, body, link)
    values (target, 'thanks', coalesce(from_name, 'The person you prayed for') || ' said thank you', note, '/hub/prayer/requests');
end $$;
grant execute on function public.thank_prayer(uuid, text, boolean) to authenticated;

-- The devices of everyone who prayed for my request, to tell them it was answered. Only the requester can ask.
create or replace function public.answered_push_targets(request uuid)
returns table (id uuid, endpoint text, p256dh text, auth text)
language sql stable security definer set search_path = public as $$
  select distinct s.id, s.endpoint, s.p256dh, s.auth
  from public.prayer_requests r
  join public.prayers p on p.request_id = r.id
  join public.push_subscriptions s on s.user_id = p.user_id
  where r.id = request and r.user_id = auth.uid();
$$;
grant execute on function public.answered_push_targets(uuid) to authenticated;
-- ============================================================
-- December 2026: an event's Participants tab shows who is actually there.
-- Before the event starts: people going (registered, not cancelled) or who saved sessions.
-- Once it starts: only people who checked in (from Luma, a Luma CSV, or the Check in button).
-- Also lets the site admin see and switch on each community's add-ons from /ch-admin.
-- Run once in the Supabase SQL Editor. Safe to run again.
-- ============================================================

drop function if exists public.event_participants(text);
drop function if exists public.event_participants(text, boolean);
create function public.event_participants(event_key text, here_only boolean default false)
returns table (display_name text, avatar_url text, headline text, skills text[], interests text[], share_token text, linkedin_url text, website_url text)
language sql stable security definer set search_path = public as $$
  select case when p.share_name then p.display_name else 'Member' end, case when p.share_photo then p.avatar_url end,
    p.headline, p.skills, p.interests, p.share_token,
    case when p.share_linkedin then p.linkedin_url end, case when p.share_website then p.website_url end
  from public.profiles p
  where auth.uid() is not null and p.in_directory
    and case when here_only then
      exists (select 1 from public.event_registrations r where r.event_id::text = event_key and lower(r.email) = lower(p.email) and r.checked_in)
    else (
      exists (select 1 from public.saved_sessions s where s.user_id = p.id and s.event_slug = event_key)
      or exists (select 1 from public.event_registrations r where r.event_id::text = event_key and lower(r.email) = lower(p.email) and r.status not in ('not_going','declined','cancelled','canceled'))
    ) end
  order by p.display_name limit 500;
$$;
grant execute on function public.event_participants(text, boolean) to authenticated;

-- How many people are checked in, listed or not, so the tab can say "12 people are here".
create or replace function public.event_here_count(event_key text) returns int
language sql stable security definer set search_path = public as $$
  select count(*)::int from public.event_registrations r
  where auth.uid() is not null and r.event_id::text = event_key and r.checked_in;
$$;
grant execute on function public.event_here_count(text) to authenticated;

-- Site admin: communities with their add-ons, so they can be switched on from /ch-admin.
drop function if exists public.site_communities();
create function public.site_communities()
returns table (id uuid, slug text, name text, created_at timestamptz, people int, admins int, leads int, addons text[])
language sql stable security definer set search_path = public as $$
  select o.id, o.slug, o.name, o.created_at,
    (select count(*) from public.org_members m where m.org_id = o.id)::int,
    (select count(*) from public.org_members m where m.org_id = o.id and m.role in ('owner', 'admin'))::int,
    (select count(*) from public.org_members m where m.org_id = o.id and m.organizer)::int,
    coalesce(o.addons, '{}')
  from public.organizations o
  where public.has_role('admin')
  order by o.name;
$$;
grant execute on function public.site_communities() to authenticated;
-- ============================================================
-- December 2026: people say "I'm going" and "I'm here" from the hub themselves,
-- so an event's Participants tab fills in without Luma or the Attendees page.
-- Run once in the Supabase SQL Editor, after 2026-12-participants-checkin.sql. Safe to run again.
-- ============================================================

-- Marks the signed-in person as going to an event, or (here = true) checked in.
-- Checking in only works on the day of the event (Los Angeles time).
create or replace function public.hub_attend(event_key text, here boolean default false) returns text
language plpgsql security definer set search_path = public as $$
declare
  ev public.events%rowtype;
  me public.profiles%rowtype;
begin
  if auth.uid() is null then raise exception 'Sign in first'; end if;
  select * into ev from public.events e where e.id::text = event_key and e.deleted_at is null;
  if not found then raise exception 'Event not found'; end if;
  select * into me from public.profiles p where p.id = auth.uid();
  if me.email is null then raise exception 'Your account has no email'; end if;
  if here and ev.starts_on <> (now() at time zone 'America/Los_Angeles')::date then
    return 'Check-in opens on the day of the event.';
  end if;
  insert into public.event_registrations (event_id, name, email, status, checked_in, source, registered_at)
  values (ev.id, me.display_name, lower(me.email), 'going', here, 'hub', now())
  on conflict (event_id, email) do update
    set status = 'going',
        checked_in = public.event_registrations.checked_in or excluded.checked_in,
        name = coalesce(public.event_registrations.name, excluded.name);
  return 'ok';
end $$;
grant execute on function public.hub_attend(text, boolean) to authenticated;

-- Takes back "I'm going" (and a check-in) for the signed-in person.
create or replace function public.hub_unattend(event_key text) returns void
language plpgsql security definer set search_path = public as $$
begin
  update public.event_registrations r set status = 'not_going', checked_in = false
  from public.profiles p
  where p.id = auth.uid() and r.event_id::text = event_key and lower(r.email) = lower(p.email);
end $$;
grant execute on function public.hub_unattend(text) to authenticated;

-- The signed-in person's own registration for an event: going? checked in?
create or replace function public.my_attendance(event_key text)
returns table (status text, checked_in boolean)
language sql stable security definer set search_path = public as $$
  select r.status, r.checked_in from public.event_registrations r join public.profiles p on lower(p.email) = lower(r.email)
  where p.id = auth.uid() and r.event_id::text = event_key
  limit 1;
$$;
grant execute on function public.my_attendance(text) to authenticated;

-- ---------- 2026-12-leader-cards.sql ----------
-- Meet our leaders: also return each lead's share token, so the homepage Team cards
-- open that person's profile card (/c/<token>). The card shows only what they chose to share.
-- Run in the Supabase SQL Editor after 2026-12-leaders-and-users.sql.

drop function if exists public.org_leaders(text);
create or replace function public.org_leaders(org_slug text)
returns table (name text, title text, avatar text, share_token text)
language sql stable security definer set search_path = public as $$
  select coalesce(p.display_name, 'A leader'), nullif(m.title, ''), p.avatar_url, p.share_token
  from public.organizations o
  join public.org_members m on m.org_id = o.id and m.organizer
  join public.profiles p on p.id = m.user_id
  where o.slug = org_slug
    and (coalesce(o.leader_email_domain, '') = '' or lower(p.email) like '%@' || lower(o.leader_email_domain))
  order by (coalesce(m.title, '') = ''), p.display_name;
$$;
grant execute on function public.org_leaders(text) to anon, authenticated;

-- 1. Profile photos: let each member upload, replace and see the files in their own folder of
--    the avatars bucket. Fixes "Photo didn't upload: new row violates row-level security policy".
--    Each photo gets a new file name, so the app no longer replaces a file; the policies cover both.
insert into storage.buckets (id, name, public) values ('avatars', 'avatars', true)
  on conflict (id) do update set public = true;
drop policy if exists "upload own avatar" on storage.objects;
create policy "upload own avatar" on storage.objects for insert to authenticated
  with check (bucket_id = 'avatars' and (storage.foldername(name))[1] = auth.uid()::text);
drop policy if exists "replace own avatar" on storage.objects;
create policy "replace own avatar" on storage.objects for update to authenticated
  using (bucket_id = 'avatars' and (storage.foldername(name))[1] = auth.uid()::text)
  with check (bucket_id = 'avatars' and (storage.foldername(name))[1] = auth.uid()::text);
drop policy if exists "see own avatar" on storage.objects;
create policy "see own avatar" on storage.objects for select to authenticated
  using (bucket_id = 'avatars' and (storage.foldername(name))[1] = auth.uid()::text);

-- 2. Event page people cards: photo, title and profile card for the team, speakers, mentors and
--    judges named on a published event, when they are members of the event's community.
--    Only people already named on the public page are returned; the profile card shows only what
--    each person chose to share.
create or replace function public.event_people_cards(event_id uuid)
returns table (name text, title text, avatar text, share_token text)
language sql stable security definer set search_path = public as $$
  with e as (
    select ev.id, ev.org_id, ev.details from public.events ev
    where ev.id = event_id and ev.published and ev.deleted_at is null
  ),
  host_ids as (
    select (x->>'id') as uid, x->>'name' as nm from e,
      jsonb_array_elements(case when jsonb_typeof(e.details->'hosts') = 'array' then e.details->'hosts' else '[]'::jsonb end) x
  ),
  named as (
    select lower(trim(x->>'name')) as n from e,
      jsonb_array_elements(case when jsonb_typeof(e.details->'speakers') = 'array' then e.details->'speakers' else '[]'::jsonb end) x
    union
    select lower(trim(x->>'name')) from e,
      jsonb_array_elements(case when jsonb_typeof(e.details->'page'->'people'->'list') = 'array' then e.details->'page'->'people'->'list' else '[]'::jsonb end) x
  )
  -- The team, by member id, under the name shown on the page.
  select coalesce(h.nm, p.display_name), nullif(m.title, ''), p.avatar_url, p.share_token
  from e
  join host_ids h on true
  join public.org_members m on m.org_id = e.org_id and m.user_id::text = h.uid
  join public.profiles p on p.id = m.user_id
  union
  -- Speakers, mentors and judges, by name.
  select p.display_name, nullif(m.title, ''), p.avatar_url, p.share_token
  from e
  join public.org_members m on m.org_id = e.org_id
  join public.profiles p on p.id = m.user_id
  where lower(trim(p.display_name)) in (select n from named where n <> '');
$$;
grant execute on function public.event_people_cards(uuid) to anon, authenticated;

-- Member directory: only current members of the community.
-- Before, it listed every profile with "Show me in the directory" on, from any community, so a
-- person removed from a community still showed there. Now it lists members of the community the
-- hub is showing (o), or, without one, members of any community the viewer belongs to.
-- Titles come from that community. Run in the Supabase SQL Editor.
drop function if exists public.directory_search(text);
drop function if exists public.directory_search(text, uuid);
create or replace function public.directory_search(q text default '', o uuid default null)
returns table (display_name text, avatar_url text, headline text, skills text[], interests text[], share_token text, linkedin_url text, website_url text, title text, region text)
language sql stable security definer set search_path = public as $$
  select * from (
    select distinct on (p.id)
      case when p.share_name then p.display_name else 'Community member' end as display_name,
      case when p.share_photo then p.avatar_url end as avatar_url,
      p.headline, p.skills, p.interests, p.share_token,
      case when p.share_linkedin then p.linkedin_url end as linkedin_url,
      case when p.share_website then p.website_url end as website_url,
      nullif(m.title, '') as title,
      p.region
    from public.profiles p
    join public.org_members m on m.user_id = p.id
    where auth.uid() is not null
      and (case when o is not null then m.org_id = o
                else m.org_id in (select mine.org_id from public.org_members mine where mine.user_id = auth.uid()) end)
      and (p.in_directory or coalesce(m.title, '') <> '')
      and (coalesce(q, '') = ''
        or p.display_name ilike '%' || q || '%'
        or p.headline ilike '%' || q || '%'
        or p.region ilike '%' || q || '%'
        or m.title ilike '%' || q || '%'
        or exists (select 1 from unnest(p.skills || p.interests) t where t ilike '%' || q || '%'))
    order by p.id, (coalesce(m.title, '') = '')
  ) d
  order by (d.title is null), d.display_name
  limit 300;
$$;
grant execute on function public.directory_search(text, uuid) to authenticated;

-- Hub Guide: a community chooses whether the Video guides tab shows. Off until the videos are ready.
-- Run in the Supabase SQL Editor.
alter table public.organizations add column if not exists show_guide_videos boolean not null default false;
