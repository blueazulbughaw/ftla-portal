-- ============================================================
-- The platform admin: one account that runs the Community Hub from /ch-admin
-- without being a member of any community.
--
--   * Site admins (accounts with the admin role) see the list of communities,
--     can delete a community, and can give a community its admin.
--   * They can't open or manage a community's own admin, and can't see its
--     members' pages or prayer requests. Only a community's own admins and
--     leads manage it.
--
-- This file also puts back the original community access rules, in case an
-- earlier draft of it (which let site admins into every community) was run.
--
-- How to run it: in Supabase, open SQL Editor, click "New query", paste this file, click Run.
-- Safe to run again.
-- ============================================================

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

-- Whoever starts a community becomes its admin. (When a site admin starts one, the site
-- hands it to the leader's account right away and takes the site admin off it.)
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

-- Your platform account needs the admin role. Put its email in place of you@example.com and run:
-- select set_config('app.allow_roles', 'on', false);
-- update public.profiles set roles = array(select distinct unnest(roles || '{admin}')) where email = 'you@example.com';
