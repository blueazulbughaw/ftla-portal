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
