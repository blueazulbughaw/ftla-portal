-- ============================================================
-- Owners are now just admins.
-- Every "owner" becomes an "admin", new organizations make their creator an admin,
-- admins can do everything owners could (including deleting the organization),
-- and an organization always keeps at least one admin.
--
-- How to run it: in Supabase, open SQL Editor, click "New query", paste this file, click Run.
-- Safe to run again.
-- ============================================================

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
