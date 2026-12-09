-- ============================================================
-- The platform admin: one account that runs the whole Community Hub from /ch-admin
-- without being a member of any community.
--
--   * Site admins (accounts with the admin role) can open and manage every
--     community's admin: settings, homepage, events, members and leads.
--   * Prayer requests stay private to each community's members: site admins
--     don't see them unless they are members.
--   * A site admin who starts a community doesn't become its member. Add the
--     community's leader on its Members page.
--
-- BEFORE running: everyone with the admin role becomes a site admin of every community.
-- See who has it by running this line on its own first, and take the role off anyone who shouldn't:
--   select email, roles from public.profiles where 'admin' = any (roles);
--
-- How to run it: in Supabase, open SQL Editor, click "New query", paste this file, click Run.
-- Safe to run again.
-- ============================================================

-- A community's team: its owners, admins and leads, and site admins.
create or replace function public.is_org_member(o uuid) returns boolean
language sql stable security definer set search_path = public as $$
  select public.has_role('admin')
    or exists (select 1 from public.org_members m where m.org_id = o and m.user_id = auth.uid() and m.role <> 'member');
$$;

-- A community's admins, and site admins.
create or replace function public.is_org_admin(o uuid) returns boolean
language sql stable security definer set search_path = public as $$
  select public.has_role('admin')
    or exists (select 1 from public.org_members m where m.org_id = o and m.user_id = auth.uid() and m.role in ('owner', 'admin'));
$$;

-- An event's team, and site admins.
create or replace function public.manages_event(event_key text) returns boolean
language plpgsql stable security definer set search_path = public as $$
begin
  return public.has_role('admin') or exists (
    select 1 from public.events e join public.org_members m on m.org_id = e.org_id
    where e.id::text = event_key and m.user_id = auth.uid() and m.role <> 'member'
  );
exception when undefined_table then
  return false;
end $$;

-- Whoever starts a community becomes its admin, except site admins, who manage it from /ch-admin.
create or replace function public.handle_new_org() returns trigger
language plpgsql security definer set search_path = public as $$
begin
  if auth.uid() is not null and not public.has_role('admin') then
    insert into public.org_members (org_id, user_id, role) values (new.id, auth.uid(), 'admin') on conflict do nothing;
  end if;
  insert into public.org_secrets (org_id) values (new.id) on conflict do nothing;
  return new;
end $$;

-- Your platform account needs the admin role. Put its email in place of you@example.com and run:
-- select set_config('app.allow_roles', 'on', false);
-- update public.profiles set roles = array(select distinct unnest(roles || '{admin}')) where email = 'you@example.com';
