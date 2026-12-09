-- ---------- Push notifications (supabase/updates/2026-12-push-notifications.sql) ----------
-- One row per device that turned notifications on. People manage only their own devices.
create table if not exists public.push_subscriptions (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users (id) on delete cascade,
  endpoint text not null unique,
  p256dh text not null,
  auth text not null,
  user_agent text,
  created_at timestamptz not null default now()
);
alter table public.push_subscriptions enable row level security;
drop policy if exists "own push subscriptions" on public.push_subscriptions;
create policy "own push subscriptions" on public.push_subscriptions for all
  using (user_id = auth.uid()) with check (user_id = auth.uid());

-- The devices to notify about one event: everyone registered for it (matched by email) and its team.
-- Only the event's own team can ask. The keys are useless without the site's private push key.
create or replace function public.event_push_targets(event_key text)
returns table (id uuid, endpoint text, p256dh text, auth text)
language sql stable security definer set search_path = public as $$
  select distinct s.id, s.endpoint, s.p256dh, s.auth
  from public.push_subscriptions s
  join public.profiles p on p.id = s.user_id
  where public.manages_event(event_key)
    and (
      exists (select 1 from public.event_registrations r where r.event_id::text = event_key and lower(r.email) = lower(p.email))
      or exists (select 1 from public.events e join public.org_members m on m.org_id = e.org_id where e.id::text = event_key and m.user_id = s.user_id)
    );
$$;
grant execute on function public.event_push_targets(text) to authenticated;

-- Removing a device that the push service says is gone (any signed-in sender may clean up a dead endpoint).
create or replace function public.forget_push_endpoint(dead text) returns void
language sql security definer set search_path = public as $$
  delete from public.push_subscriptions where endpoint = dead;
$$;
grant execute on function public.forget_push_endpoint(text) to authenticated;
