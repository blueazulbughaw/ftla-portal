-- ============================================================
-- Leaders from members, a leaders' email domain, and deleting users.
--
--   * "Meet our leaders" on a community's homepage now lists the members
--     ticked as Lead, with their titles and photos. No typing names by hand.
--   * A community can set its leaders' email domain (like faithtech.com).
--     Then only members signed in with that kind of email can be leads.
--   * Site admins can find any user and delete their account for good.
--
-- How to run it: in Supabase, open SQL Editor, click "New query", paste this file, click Run.
-- Safe to run again.
-- ============================================================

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

-- Deleting users needs the site admin role on your account. If the Users page says you don't
-- have it, put your email in place of you@example.com and run these two lines:
-- select set_config('app.allow_roles', 'on', false);
-- update public.profiles set roles = array(select distinct unnest(roles || '{admin}')) where email = 'you@example.com';
