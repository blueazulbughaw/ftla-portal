-- ============================================================
-- December 2026: people say "I'm going" and "I'm here" from the hub themselves,
-- so an event's Participants tab fills in without Luma or the Attendees page.
-- Run once in the Supabase SQL Editor, after 2026-12-participants-checkin.sql. Safe to run again.
-- ============================================================

-- Marks the signed-in person as going to an event, or (here = true) checked in.
-- Checking in only works on the day of the event (Los Angeles time).
create or replace function public.hub_attend(event_key text, here boolean default false) returns text
language plpgsql security definer set search_path = public as $$
declare
  ev public.events%rowtype;
  me public.profiles%rowtype;
begin
  if auth.uid() is null then raise exception 'Sign in first'; end if;
  select * into ev from public.events e where e.id::text = event_key and e.deleted_at is null;
  if not found then raise exception 'Event not found'; end if;
  select * into me from public.profiles p where p.id = auth.uid();
  if me.email is null then raise exception 'Your account has no email'; end if;
  if here and ev.starts_on <> (now() at time zone 'America/Los_Angeles')::date then
    return 'Check-in opens on the day of the event.';
  end if;
  insert into public.event_registrations (event_id, name, email, status, checked_in, source, registered_at)
  values (ev.id, me.display_name, lower(me.email), 'going', here, 'hub', now())
  on conflict (event_id, email) do update
    set status = 'going',
        checked_in = public.event_registrations.checked_in or excluded.checked_in,
        name = coalesce(public.event_registrations.name, excluded.name);
  return 'ok';
end $$;
grant execute on function public.hub_attend(text, boolean) to authenticated;

-- Takes back "I'm going" (and a check-in) for the signed-in person.
create or replace function public.hub_unattend(event_key text) returns void
language plpgsql security definer set search_path = public as $$
begin
  update public.event_registrations r set status = 'not_going', checked_in = false
  from public.profiles p
  where p.id = auth.uid() and r.event_id::text = event_key and lower(r.email) = lower(p.email);
end $$;
grant execute on function public.hub_unattend(text) to authenticated;

-- The signed-in person's own registration for an event: going? checked in?
create or replace function public.my_attendance(event_key text)
returns table (status text, checked_in boolean)
language sql stable security definer set search_path = public as $$
  select r.status, r.checked_in from public.event_registrations r join public.profiles p on lower(p.email) = lower(r.email)
  where p.id = auth.uid() and r.event_id::text = event_key
  limit 1;
$$;
grant execute on function public.my_attendance(text) to authenticated;
