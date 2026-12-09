-- ============================================================
-- Sign-up questions (LA region, how you heard about us), skills on contact cards,
-- and post-event surveys (December 2026).
-- Paste this whole file into Supabase > SQL Editor > New query, then click Run.
-- It is safe to run more than once. supabase/schema.sql has the same lines for new setups.
-- ============================================================

-- ---------- Sign-up questions ----------
-- Everyone answers these once, the first time they sign in.
alter table public.profiles add column if not exists region text;
alter table public.profiles add column if not exists heard_from text;

-- The choices for those questions. Admins edit them in the admin under Settings > Sign-up questions.
-- { "regions": ["Inland Empire", ...], "sources": ["A friend", ...] }. Empty means the built-in lists.
alter table public.organizations add column if not exists signup_questions jsonb not null default '{}';

-- ---------- Contact cards show skills, interests and headline ----------
drop function if exists public.get_share_card(text);
create or replace function public.get_share_card(token text)
returns table (id uuid, display_name text, avatar_url text, contact_email text, phone text, linkedin_url text, website_url text, headline text, skills text[], interests text[], region text)
language sql stable security definer set search_path = public as $$
  select p.id,
    case when p.share_name then p.display_name end,
    case when p.share_photo then p.avatar_url end,
    case when p.share_email then p.contact_email end,
    case when p.share_phone then p.phone end,
    case when p.share_linkedin then p.linkedin_url end,
    case when p.share_website then p.website_url end,
    p.headline, p.skills, p.interests, p.region
  from public.profiles p where p.share_token = token;
$$;
grant execute on function public.get_share_card(text) to anon, authenticated;

-- ---------- Post-event surveys ----------
-- Each event's questions live in events.details.surveyQuestions. Answers are kept here,
-- one response per person per event. People see and change their own; the event's team sees all.
create table if not exists public.event_survey_responses (
  id uuid primary key default gen_random_uuid(),
  event_id uuid not null references public.events (id) on delete cascade,
  user_id uuid not null references auth.users (id) on delete cascade,
  -- { "<question id>": "answer" or ["several", "answers"] }
  answers jsonb not null default '{}',
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  unique (event_id, user_id)
);
alter table public.event_survey_responses enable row level security;
drop policy if exists "own survey response" on public.event_survey_responses;
create policy "own survey response" on public.event_survey_responses for all
  using (user_id = auth.uid()) with check (user_id = auth.uid());
drop policy if exists "team reads survey responses" on public.event_survey_responses;
create policy "team reads survey responses" on public.event_survey_responses for select
  using (public.manages_event(event_id::text));

-- ---------- Sign-up answers for an organization's Reporting page ----------
-- Counts of region and how-they-heard answers among the organization's members. Team only.
create or replace function public.org_signup_answers(o uuid)
returns table (question text, answer text, people bigint)
language sql stable security definer set search_path = public as $$
  select 'region', p.region, count(*) from public.org_members m join public.profiles p on p.id = m.user_id
    where m.org_id = o and p.region is not null and public.is_org_member(o) group by p.region
  union all
  select 'heard_from', p.heard_from, count(*) from public.org_members m join public.profiles p on p.id = m.user_id
    where m.org_id = o and p.heard_from is not null and public.is_org_member(o) group by p.heard_from;
$$;
grant execute on function public.org_signup_answers(uuid) to authenticated;

-- ---------- Members page: location and contact card link ----------
-- Everyone in an organization, for its Members page. Only the team can see it.
drop function if exists public.org_people(uuid);
create or replace function public.org_people(o uuid)
returns table (user_id uuid, role text, display_name text, email text, joined_at timestamptz, region text, share_token text)
language sql stable security definer set search_path = public as $$
  select m.user_id, m.role, p.display_name, p.email, m.joined_at, p.region, p.share_token
  from public.org_members m left join public.profiles p on p.id = m.user_id
  where m.org_id = o and public.is_org_member(o)
  order by case m.role when 'owner' then 0 when 'admin' then 1 when 'organizer' then 2 else 3 end, p.display_name;
$$;
grant execute on function public.org_people(uuid) to authenticated;

-- ---------- Community leaders: titles, shown first in the member directory ----------
-- An admin gives someone a leader title (like "City Director") on the Members page.
-- Anyone with a title counts as a community leader: they're listed in the directory first,
-- even if they haven't joined it themselves, and their card shows the title.
alter table public.org_members add column if not exists title text;

-- The leader title for a person: FaithTech LA's first, else any other organization's.
create or replace function public.leader_title(u uuid) returns text
language sql stable security definer set search_path = public as $$
  select m.title from public.org_members m join public.organizations o on o.id = m.org_id
  where m.user_id = u and coalesce(m.title, '') <> ''
  order by (o.slug = 'ftla') desc, m.joined_at
  limit 1;
$$;

drop function if exists public.directory_search(text);
create or replace function public.directory_search(q text default '')
returns table (display_name text, avatar_url text, headline text, skills text[], interests text[], share_token text, linkedin_url text, website_url text, title text, region text)
language sql stable security definer set search_path = public as $$
  select * from (
    select
      case when p.share_name then p.display_name else 'FaithTech member' end as display_name,
      case when p.share_photo then p.avatar_url end as avatar_url,
      p.headline, p.skills, p.interests, p.share_token,
      case when p.share_linkedin then p.linkedin_url end as linkedin_url,
      case when p.share_website then p.website_url end as website_url,
      public.leader_title(p.id) as title,
      p.region
    from public.profiles p
    where auth.uid() is not null
      and (p.in_directory or public.leader_title(p.id) is not null)
      and (coalesce(q, '') = ''
        or p.display_name ilike '%' || q || '%'
        or p.headline ilike '%' || q || '%'
        or p.region ilike '%' || q || '%'
        or public.leader_title(p.id) ilike '%' || q || '%'
        or exists (select 1 from unnest(p.skills || p.interests) t where t ilike '%' || q || '%'))
  ) d
  order by (d.title is null), d.display_name
  limit 300;
$$;
grant execute on function public.directory_search(text) to authenticated;

drop function if exists public.get_share_card(text);
create or replace function public.get_share_card(token text)
returns table (id uuid, display_name text, avatar_url text, contact_email text, phone text, linkedin_url text, website_url text, headline text, skills text[], interests text[], region text, title text)
language sql stable security definer set search_path = public as $$
  select p.id,
    case when p.share_name then p.display_name end,
    case when p.share_photo then p.avatar_url end,
    case when p.share_email then p.contact_email end,
    case when p.share_phone then p.phone end,
    case when p.share_linkedin then p.linkedin_url end,
    case when p.share_website then p.website_url end,
    p.headline, p.skills, p.interests, p.region, public.leader_title(p.id)
  from public.profiles p where p.share_token = token;
$$;
grant execute on function public.get_share_card(text) to anon, authenticated;

-- Members page: leaders (with a title) first, then the team, then everyone else.
drop function if exists public.org_people(uuid);
create or replace function public.org_people(o uuid)
returns table (user_id uuid, role text, display_name text, email text, joined_at timestamptz, region text, share_token text, title text)
language sql stable security definer set search_path = public as $$
  select m.user_id, m.role, p.display_name, p.email, m.joined_at, p.region, p.share_token, m.title
  from public.org_members m left join public.profiles p on p.id = m.user_id
  where m.org_id = o and public.is_org_member(o)
  order by (coalesce(m.title, '') = ''), case m.role when 'owner' then 0 when 'admin' then 1 when 'organizer' then 2 else 3 end, p.display_name;
$$;
grant execute on function public.org_people(uuid) to authenticated;

-- ---------- Admin and Organizer as separate checkboxes ----------
-- Someone can be an admin and an organizer at once. role still sets what they can do
-- (admin > organizer > member); organizer marks them as an event organizer either way.
alter table public.org_members add column if not exists organizer boolean not null default false;
update public.org_members set organizer = true where role = 'organizer' and not organizer;

-- Admins set both checkboxes for someone. The owner's row never changes.
create or replace function public.set_org_roles(o uuid, target uuid, make_admin boolean, make_organizer boolean) returns void
language plpgsql security definer set search_path = public as $$
begin
  if not public.is_org_admin(o) then raise exception 'Only organization admins can change roles'; end if;
  update public.org_members
    set role = case when make_admin then 'admin' when make_organizer then 'organizer' else 'member' end,
        organizer = make_organizer
    where org_id = o and user_id = target and role <> 'owner';
end $$;
grant execute on function public.set_org_roles(uuid, uuid, boolean, boolean) to authenticated;

-- Add someone to the team by email, with either or both checkboxes.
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
    where public.org_members.role <> 'owner';
  return 'ok';
end $$;
grant execute on function public.add_team_member(uuid, text, boolean, boolean) to authenticated;

-- Members page, now with the organizer checkbox.
drop function if exists public.org_people(uuid);
create or replace function public.org_people(o uuid)
returns table (user_id uuid, role text, display_name text, email text, joined_at timestamptz, region text, share_token text, title text, organizer boolean)
language sql stable security definer set search_path = public as $$
  select m.user_id, m.role, p.display_name, p.email, m.joined_at, p.region, p.share_token, m.title, m.organizer
  from public.org_members m left join public.profiles p on p.id = m.user_id
  where m.org_id = o and public.is_org_member(o)
  order by (coalesce(m.title, '') = ''), case m.role when 'owner' then 0 when 'admin' then 1 when 'organizer' then 2 else 3 end, p.display_name;
$$;
grant execute on function public.org_people(uuid) to authenticated;
