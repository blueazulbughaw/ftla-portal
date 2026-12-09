-- ============================================================
-- Member reporting: "What do you do?", "Ways I can help", and the Members > Reporting page.
-- Includes the ways-to-help columns, so it works whether or not 2026-12-ways-to-help.sql was run.
--
-- How to run it: in Supabase, open SQL Editor, click "New query", paste this file, click Run.
-- Safe to run again.
-- ============================================================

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
