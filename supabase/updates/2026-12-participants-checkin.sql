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
