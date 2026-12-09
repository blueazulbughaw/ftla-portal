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
