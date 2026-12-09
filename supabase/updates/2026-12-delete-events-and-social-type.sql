-- ============================================================
-- Recently deleted events, and the "Social" event type (December 2026).
-- Paste this whole file into Supabase > SQL Editor > New query, then click Run.
-- It is safe to run more than once. supabase/schema.sql has the same lines for new setups.
-- ============================================================

-- ---------- Recently deleted events ----------
-- Deleting an event moves it to "Recently deleted" (it can be restored). Only "Delete forever" removes it.
alter table public.events add column if not exists deleted_at timestamptz;
-- The public never sees a deleted event. Your team still does, so it can restore it.
drop policy if exists "read published or own" on public.events;
create policy "read published or own" on public.events for select
  using ((published and deleted_at is null) or public.is_org_member(org_id));

-- When an event is deleted forever, also clear what was stored under its id.
-- (Registrations and planning rows are removed by the database on their own.)
create or replace function public.cleanup_deleted_event() returns trigger
language plpgsql security definer set search_path = public as $$
begin
  delete from public.announcements where event_slug = old.id::text;
  delete from public.saved_sessions where event_slug = old.id::text;
  return old;
end $$;
drop trigger if exists cleanup_deleted_event on public.events;
create trigger cleanup_deleted_event after delete on public.events
  for each row execute function public.cleanup_deleted_event();

-- ---------- Social events ----------
-- Announcements, activity forms and connect cards are now features an event type can switch on.
-- Types made before this keep announcements and connect cards, so nothing disappears.
update public.event_types
  set features = features || '{announcements,connect_cards}'::text[]
  where not (features && '{announcements,activity_forms,connect_cards}'::text[]);
-- Every organization gets a light "Social" type for dinners and parties.
insert into public.event_types (org_id, name, features)
select o.id, 'Social', '{announcements,activity_forms,connect_cards}'::text[]
from public.organizations o
where not exists (
  select 1 from public.event_types et
  where et.org_id = o.id and (et.name = 'Social' or et.features @> '{activity_forms}'::text[])
);
