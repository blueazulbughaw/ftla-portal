-- ============================================================
-- Members for each organization (December 2026).
-- Paste this whole file into Supabase > SQL Editor > New query, then click Run.
-- It is safe to run more than once. supabase/schema.sql has the same lines for new setups.
-- ============================================================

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
