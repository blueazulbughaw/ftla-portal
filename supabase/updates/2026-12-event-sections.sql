-- ============================================================
-- Sections per event, the hub's Participants tab, and meal preferences per event (December 2026).
-- Paste this whole file into Supabase > SQL Editor > New query, then click Run.
-- It is safe to run more than once. supabase/schema.sql has the same lines for new setups.
-- ============================================================

-- ---------- Sections switched on per event (December 2026) ----------
-- Each event picks its own sections (food, agenda, speakers...) on its settings page.
-- Empty (null) means "use the event type's sections", which is how older events keep working.
alter table public.events add column if not exists features text[];

-- Social events don't have food and drinks.
update public.event_types set features = array_remove(features, 'food') where name = 'Social';
update public.events e set features = array_remove(e.features, 'food')
  from public.event_types t where e.type_id = t.id and t.name = 'Social' and e.features is not null;

-- People at an event who chose to be in the member directory, for the hub's Participants tab.
-- "At the event" means registered with the same email, or saved a session to their schedule.
create or replace function public.event_participants(event_key text)
returns table (display_name text, avatar_url text, headline text, skills text[], interests text[], share_token text, linkedin_url text, website_url text)
language sql stable security definer set search_path = public as $$
  select
    case when p.share_name then p.display_name else 'Member' end,
    case when p.share_photo then p.avatar_url end,
    p.headline, p.skills, p.interests, p.share_token,
    case when p.share_linkedin then p.linkedin_url end,
    case when p.share_website then p.website_url end
  from public.profiles p
  where auth.uid() is not null and p.in_directory
    and (
      exists (select 1 from public.saved_sessions s where s.user_id = p.id and s.event_slug = event_key)
      or exists (
        select 1 from public.event_registrations r
        where r.event_id::text = event_key and lower(r.email) = lower(p.email) and r.status not in ('not_going', 'declined', 'cancelled', 'canceled')
      )
    )
  order by p.display_name
  limit 500;
$$;
grant execute on function public.event_participants(text) to authenticated;

-- ---------- Meal preferences per event ----------
-- Each person picks meal preferences for each event on its Food & Drinks tab.
create table if not exists public.event_meal_prefs (
  user_id uuid not null references auth.users (id) on delete cascade,
  event_key text not null,
  prefs text[] not null default '{}',
  updated_at timestamptz not null default now(),
  primary key (user_id, event_key)
);
alter table public.event_meal_prefs enable row level security;
drop policy if exists "own meal prefs" on public.event_meal_prefs;
create policy "own meal prefs" on public.event_meal_prefs for all using (user_id = auth.uid()) with check (user_id = auth.uid());
drop policy if exists "team reads meal prefs" on public.event_meal_prefs;
create policy "team reads meal prefs" on public.event_meal_prefs for select using (public.manages_event(event_key) or public.is_staff());

-- The event report counts each person's meal preferences for that event
-- (or their older profile-wide preferences if they haven't picked any for it).
create or replace function public.event_report(event_key text)
returns table (registered bigint, going bigint, checked_in bigint, hub_people bigint, meal_counts jsonb, session_counts jsonb)
language plpgsql stable security definer set search_path = public as $$
begin
  if not (public.manages_event(event_key) or public.is_staff()) then
    raise exception 'Not allowed';
  end if;
  return query
  with regs as (
    select r.* from public.event_registrations r where r.event_id::text = event_key
  ),
  hub as (
    select distinct s.user_id from public.saved_sessions s where s.event_slug = event_key
    union
    select m.user_id from public.event_meal_prefs m where m.event_key = event_report.event_key
  ),
  people as (
    select coalesce(m.prefs, p.meal_prefs) as meal_prefs
    from public.profiles p
    left join public.event_meal_prefs m on m.user_id = p.id and m.event_key = event_report.event_key
    where p.id in (select user_id from hub) or lower(p.email) in (select lower(email) from regs)
  )
  select
    (select count(*) from regs),
    (select count(*) from regs where status = 'going'),
    (select count(*) from regs where checked_in),
    (select count(*) from hub),
    coalesce((select jsonb_object_agg(mp, n) from (select unnest(meal_prefs) mp, count(*) n from people group by 1) t), '{}'::jsonb),
    coalesce((select jsonb_object_agg(session_id, n) from (select session_id, count(*) n from public.saved_sessions where event_slug = event_key group by 1) t), '{}'::jsonb);
end $$;
