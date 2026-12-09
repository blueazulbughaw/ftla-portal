-- ---------- Male or female, for demographics (supabase/updates/2026-12-gender.sql) ----------
-- Required: asked at sign-up and on My Profile; members who joined before are asked once at their next visit. Only the organization's team (admins and leads) sees it, on Demographics.
alter table public.profiles add column if not exists gender text;
alter table public.profiles drop constraint if exists profiles_gender_check;
update public.profiles set gender = null where gender is not null and gender not in ('Male', 'Female');
alter table public.profiles add constraint profiles_gender_check check (gender is null or gender in ('Male', 'Female'));

drop function if exists public.org_people(uuid);
create or replace function public.org_people(o uuid)
returns table (user_id uuid, role text, display_name text, email text, joined_at timestamptz, region text, share_token text, title text, organizer boolean,
               serve text[], contact_to_volunteer boolean, heard_from text, work text[], gender text)
language sql stable security definer set search_path = public as $$
  select m.user_id, m.role, p.display_name, p.email, m.joined_at, p.region, p.share_token, m.title, m.organizer,
         p.serve, p.contact_to_volunteer, p.heard_from, p.work,
         case when exists (select 1 from public.org_members me where me.org_id = o and me.user_id = auth.uid() and me.role <> 'member') then p.gender end
  from public.org_members m left join public.profiles p on p.id = m.user_id
  where m.org_id = o and public.is_org_member(o)
  order by (coalesce(m.title, '') = ''), case m.role when 'owner' then 0 when 'admin' then 1 when 'organizer' then 2 else 3 end, p.display_name;
$$;
grant execute on function public.org_people(uuid) to authenticated;
