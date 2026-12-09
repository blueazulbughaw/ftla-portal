-- ============================================================
-- Notifications (the bell) and answered-prayer notices.
--
--   * Each person has a list of notifications, shown under the bell at the top.
--     Only they can see their own.
--   * Community Prayers adds to it:
--       - someone prayed for you (or wrote you a prayer)        -> the requester
--       - a prayer you prayed for was marked answered           -> everyone who prayed
--       - the requester sent you a thank-you                     -> the person who prayed
--
-- Run supabase/updates/2026-12-prayer-bank.sql first.
-- How to run it: in Supabase, open SQL Editor, click "New query", paste this file, click Run.
-- Safe to run again.
-- ============================================================

create table if not exists public.notifications (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users (id) on delete cascade,
  kind text not null,
  title text not null,
  body text,
  link text,
  read_at timestamptz,
  created_at timestamptz not null default now()
);
create index if not exists notifications_user_idx on public.notifications (user_id, created_at desc);

alter table public.notifications enable row level security;
-- People read, mark read and clear only their own. New ones are only made by the functions below.
drop policy if exists "own notifications read" on public.notifications;
create policy "own notifications read" on public.notifications for select using (user_id = auth.uid());
drop policy if exists "own notifications update" on public.notifications;
create policy "own notifications update" on public.notifications for update using (user_id = auth.uid()) with check (user_id = auth.uid());
drop policy if exists "own notifications delete" on public.notifications;
create policy "own notifications delete" on public.notifications for delete using (user_id = auth.uid());

-- Marks all of my notifications read.
create or replace function public.read_all_notifications() returns void
language sql security definer set search_path = public as $$
  update public.notifications set read_at = now() where user_id = auth.uid() and read_at is null;
$$;
grant execute on function public.read_all_notifications() to authenticated;

-- ---------- Community Prayers, now with notifications ----------

-- "Prayed for you": records that I prayed, with my optional prayer, and lets the requester know.
create or replace function public.pray_for(request uuid, prayer_message text) returns void
language plpgsql security definer set search_path = public as $$
declare r public.prayer_requests; me_name text; words text; was_there boolean;
begin
  select * into r from public.prayer_requests where id = request;
  if r.id is null or not public.belongs_to_org(r.org_id) then raise exception 'Prayer request not found'; end if;
  if r.user_id = auth.uid() then raise exception 'This is your own request'; end if;
  words := nullif(left(trim(coalesce(prayer_message, '')), 1000), '');
  select exists (select 1 from public.prayers where request_id = request and user_id = auth.uid()) into was_there;
  insert into public.prayers (request_id, user_id, message)
    values (request, auth.uid(), words)
    on conflict (request_id, user_id) do update set message = excluded.message;
  select coalesce(nullif(trim(display_name), ''), 'Someone') into me_name from public.profiles where id = auth.uid();
  if not was_there then
    insert into public.notifications (user_id, kind, title, body, link)
      values (r.user_id, 'prayed', '🙏 ' || coalesce(me_name, 'Someone') || ' prayed for you', 'Someone in your community is praying for you.', '/hub/prayer');
  end if;
  if words is not null then
    insert into public.notifications (user_id, kind, title, body, link)
      values (r.user_id, 'prayer_words', '🙏 ' || coalesce(me_name, 'Someone') || ' wrote a prayer for you', 'Open My Requests to read it. Only you can see it.', '/hub/prayer');
  end if;
end $$;
grant execute on function public.pray_for(uuid, text) to authenticated;

-- The requester marks a prayer answered (or not yet). Marking it answered lets everyone who prayed know.
create or replace function public.set_prayer_answered(request uuid, answered boolean) returns void
language plpgsql security definer set search_path = public as $$
declare r public.prayer_requests; org_name text; who text;
begin
  select * into r from public.prayer_requests where id = request and user_id = auth.uid();
  if r.id is null then return; end if;
  update public.prayer_requests
    set answered_at = case when answered then coalesce(answered_at, now()) end
  where id = request;
  -- Only the first time it's marked answered.
  if answered and r.answered_at is null then
    select name into org_name from public.organizations where id = r.org_id;
    select nullif(trim(display_name), '') into who from public.profiles where id = r.user_id;
    insert into public.notifications (user_id, kind, title, body, link)
      select p.user_id, 'answered', '🙌 Answered prayer',
        case when r.show_name and who is not null
          then 'Your prayers for a ' || org_name || ' member: ' || who || ' has been marked as answered.'
          else 'Your prayers for a ' || org_name || ' member have been marked as answered.'
        end,
        '/hub/prayer/requests'
      from public.prayers p where p.request_id = request;
  end if;
end $$;
grant execute on function public.set_prayer_answered(uuid, boolean) to authenticated;

-- The requester thanks someone who prayed, with or without their name, and it lands in their notifications.
create or replace function public.thank_prayer(prayer uuid, thanks_message text, show_my_name boolean) returns void
language plpgsql security definer set search_path = public as $$
declare target uuid; from_name text; note text;
begin
  note := nullif(left(trim(coalesce(thanks_message, '')), 1000), '');
  update public.prayers p
    set thanks = note,
        thanks_named = coalesce(show_my_name, true),
        thanked_at = now()
  from public.prayer_requests r
  where p.id = prayer and r.id = p.request_id and r.user_id = auth.uid()
  returning p.user_id into target;
  if target is null or note is null then return; end if;
  if coalesce(show_my_name, true) then
    select nullif(trim(display_name), '') into from_name from public.profiles where id = auth.uid();
  end if;
  insert into public.notifications (user_id, kind, title, body, link)
    values (target, 'thanks', '💛 ' || coalesce(from_name, 'The person you prayed for') || ' said thank you', note, '/hub/prayer/requests');
end $$;
grant execute on function public.thank_prayer(uuid, text, boolean) to authenticated;

-- The devices of everyone who prayed for my request, to tell them it was answered. Only the requester can ask.
create or replace function public.answered_push_targets(request uuid)
returns table (id uuid, endpoint text, p256dh text, auth text)
language sql stable security definer set search_path = public as $$
  select distinct s.id, s.endpoint, s.p256dh, s.auth
  from public.prayer_requests r
  join public.prayers p on p.request_id = r.id
  join public.push_subscriptions s on s.user_id = p.user_id
  where r.id = request and r.user_id = auth.uid();
$$;
grant execute on function public.answered_push_targets(uuid) to authenticated;
