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
