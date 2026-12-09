-- ============================================================
-- Prayer bank: members share prayer requests with their community
-- and pray for one another.
--
-- Who sees what:
--   * A request: every member of its community. The requester's name only
--     when they chose to show it.
--   * Who prayed: every member of the community (people who pray are never anonymous).
--   * The words of a prayer: only the person who wrote it and the requester.
--   * A thank-you: only the person who prayed. The requester's name only
--     when they chose to show it.
-- The tables allow no direct reads or writes; everything goes through the
-- functions below, which apply these rules.
--
-- How to run it: in Supabase, open SQL Editor, click "New query", paste this file, click Run.
-- Safe to run again.
-- ============================================================

create table if not exists public.prayer_requests (
  id uuid primary key default gen_random_uuid(),
  org_id uuid not null references public.organizations (id) on delete cascade,
  user_id uuid not null references auth.users (id) on delete cascade,
  body text not null check (char_length(body) between 1 and 2000),
  show_name boolean not null default true,
  answered_at timestamptz,
  created_at timestamptz not null default now()
);
create index if not exists prayer_requests_org_idx on public.prayer_requests (org_id, created_at desc);
create index if not exists prayer_requests_user_idx on public.prayer_requests (user_id);

create table if not exists public.prayers (
  id uuid primary key default gen_random_uuid(),
  request_id uuid not null references public.prayer_requests (id) on delete cascade,
  user_id uuid not null references auth.users (id) on delete cascade,
  message text check (message is null or char_length(message) <= 1000),
  thanks text check (thanks is null or char_length(thanks) <= 1000),
  thanks_named boolean not null default true,
  thanked_at timestamptz,
  created_at timestamptz not null default now(),
  unique (request_id, user_id)
);
create index if not exists prayers_user_idx on public.prayers (user_id);

alter table public.prayer_requests enable row level security;
alter table public.prayers enable row level security;
-- No policies on purpose: only the functions below read and write these tables.

-- Any member of a community, whatever their role (the team helper is_org_member leaves members out).
create or replace function public.belongs_to_org(o uuid) returns boolean
language sql stable security definer set search_path = public as $$
  select exists (select 1 from public.org_members m where m.org_id = o and m.user_id = auth.uid());
$$;

-- ---------- Reading ----------

-- Every request in the communities I belong to, newest first, with who prayed.
-- For my own requests, each prayer's words and my thank-you are included.
-- For requests I prayed for, my own prayer and any thank-you to me are included.
create or replace function public.prayer_bank()
returns table (
  id uuid, org_slug text, org_name text, body text, created_at timestamptz, answered_at timestamptz,
  is_mine boolean, show_name boolean, author_name text, author_avatar text,
  prayed_by jsonb, i_prayed boolean, my_message text, my_thanks text, thanks_from text,
  prayers jsonb
)
language sql stable security definer set search_path = public as $$
  select
    r.id, o.slug, o.name, r.body, r.created_at, r.answered_at,
    r.user_id = auth.uid(),
    r.show_name,
    case when r.show_name or r.user_id = auth.uid() then coalesce(ap.display_name, 'A member') end,
    case when r.show_name or r.user_id = auth.uid() then ap.avatar_url end,
    -- Who prayed: names only, never the words.
    coalesce((
      select jsonb_agg(jsonb_build_object('name', coalesce(pp.display_name, 'A member'), 'avatar', pp.avatar_url) order by p.created_at)
      from public.prayers p left join public.profiles pp on pp.id = p.user_id
      where p.request_id = r.id
    ), '[]'::jsonb),
    mine.id is not null,
    mine.message,
    mine.thanks,
    case when mine.thanks is not null then
      case when mine.thanks_named then coalesce(ap.display_name, 'A member') end
    end,
    -- The full prayers, only on my own requests.
    case when r.user_id = auth.uid() then coalesce((
      select jsonb_agg(jsonb_build_object(
        'id', p.id, 'name', coalesce(pp.display_name, 'A member'), 'avatar', pp.avatar_url,
        'message', p.message, 'created_at', p.created_at,
        'thanks', p.thanks, 'thanks_named', p.thanks_named
      ) order by p.created_at)
      from public.prayers p left join public.profiles pp on pp.id = p.user_id
      where p.request_id = r.id
    ), '[]'::jsonb) end
  from public.prayer_requests r
  join public.organizations o on o.id = r.org_id
  left join public.profiles ap on ap.id = r.user_id
  left join public.prayers mine on mine.request_id = r.id and mine.user_id = auth.uid()
  where public.belongs_to_org(r.org_id)
  order by r.created_at desc
  limit 300;
$$;
grant execute on function public.prayer_bank() to authenticated;

-- ---------- Writing ----------

create or replace function public.add_prayer_request(org_slug text, request_body text, show_my_name boolean)
returns uuid
language plpgsql security definer set search_path = public as $$
declare o uuid; new_id uuid;
begin
  select id into o from public.organizations where slug = org_slug;
  if o is null or not public.belongs_to_org(o) then raise exception 'Join this community to share a prayer request'; end if;
  insert into public.prayer_requests (org_id, user_id, body, show_name)
    values (o, auth.uid(), left(trim(request_body), 2000), coalesce(show_my_name, true))
    returning id into new_id;
  return new_id;
end $$;
grant execute on function public.add_prayer_request(text, text, boolean) to authenticated;

-- The requester removes their request; the community's team can too, to keep the bank kind and safe.
create or replace function public.delete_prayer_request(request uuid) returns void
language plpgsql security definer set search_path = public as $$
begin
  delete from public.prayer_requests r
  where r.id = request and (r.user_id = auth.uid() or public.is_org_member(r.org_id));
end $$;
grant execute on function public.delete_prayer_request(uuid) to authenticated;

-- The requester marks a prayer answered (or not yet).
create or replace function public.set_prayer_answered(request uuid, answered boolean) returns void
language plpgsql security definer set search_path = public as $$
begin
  update public.prayer_requests
    set answered_at = case when answered then coalesce(answered_at, now()) end
  where id = request and user_id = auth.uid();
end $$;
grant execute on function public.set_prayer_answered(uuid, boolean) to authenticated;

-- "Prayed for you": records that I prayed, with my optional prayer. Calling it again updates the words.
create or replace function public.pray_for(request uuid, prayer_message text) returns void
language plpgsql security definer set search_path = public as $$
declare r public.prayer_requests;
begin
  select * into r from public.prayer_requests where id = request;
  if r.id is null or not public.belongs_to_org(r.org_id) then raise exception 'Prayer request not found'; end if;
  if r.user_id = auth.uid() then raise exception 'This is your own request'; end if;
  insert into public.prayers (request_id, user_id, message)
    values (request, auth.uid(), nullif(left(trim(coalesce(prayer_message, '')), 1000), ''))
    on conflict (request_id, user_id) do update set message = excluded.message;
end $$;
grant execute on function public.pray_for(uuid, text) to authenticated;

-- Taking back "Prayed for you" removes my prayer.
create or replace function public.unpray(request uuid) returns void
language sql security definer set search_path = public as $$
  delete from public.prayers where request_id = request and user_id = auth.uid();
$$;
grant execute on function public.unpray(uuid) to authenticated;

-- The requester thanks someone who prayed, with or without their name.
create or replace function public.thank_prayer(prayer uuid, thanks_message text, show_my_name boolean) returns void
language plpgsql security definer set search_path = public as $$
begin
  update public.prayers p
    set thanks = nullif(left(trim(coalesce(thanks_message, '')), 1000), ''),
        thanks_named = coalesce(show_my_name, true),
        thanked_at = now()
  from public.prayer_requests r
  where p.id = prayer and r.id = p.request_id and r.user_id = auth.uid();
end $$;
grant execute on function public.thank_prayer(uuid, text, boolean) to authenticated;

-- ---------- Notifications ----------

-- The requester's devices, so someone who just prayed can let them know.
-- Only someone who has prayed for the request can ask.
create or replace function public.prayer_push_targets(request uuid)
returns table (id uuid, endpoint text, p256dh text, auth text)
language sql stable security definer set search_path = public as $$
  select s.id, s.endpoint, s.p256dh, s.auth
  from public.prayer_requests r
  join public.push_subscriptions s on s.user_id = r.user_id
  where r.id = request
    and exists (select 1 from public.prayers p where p.request_id = r.id and p.user_id = auth.uid());
$$;
grant execute on function public.prayer_push_targets(uuid) to authenticated;

-- The devices of someone who prayed, so the requester can send a thank-you.
-- Only the requester can ask.
create or replace function public.thanks_push_targets(prayer uuid)
returns table (id uuid, endpoint text, p256dh text, auth text)
language sql stable security definer set search_path = public as $$
  select s.id, s.endpoint, s.p256dh, s.auth
  from public.prayers p
  join public.prayer_requests r on r.id = p.request_id
  join public.push_subscriptions s on s.user_id = p.user_id
  where p.id = prayer and r.user_id = auth.uid();
$$;
grant execute on function public.thanks_push_targets(uuid) to authenticated;
