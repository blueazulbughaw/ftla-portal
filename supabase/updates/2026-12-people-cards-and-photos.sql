-- 1. Profile photos: let each member upload, replace and see the files in their own folder of
--    the avatars bucket. Fixes "Photo didn't upload: new row violates row-level security policy".
--    Each photo gets a new file name, so the app no longer replaces a file; the policies cover both.
insert into storage.buckets (id, name, public) values ('avatars', 'avatars', true)
  on conflict (id) do update set public = true;
drop policy if exists "upload own avatar" on storage.objects;
create policy "upload own avatar" on storage.objects for insert to authenticated
  with check (bucket_id = 'avatars' and (storage.foldername(name))[1] = auth.uid()::text);
drop policy if exists "replace own avatar" on storage.objects;
create policy "replace own avatar" on storage.objects for update to authenticated
  using (bucket_id = 'avatars' and (storage.foldername(name))[1] = auth.uid()::text)
  with check (bucket_id = 'avatars' and (storage.foldername(name))[1] = auth.uid()::text);
drop policy if exists "see own avatar" on storage.objects;
create policy "see own avatar" on storage.objects for select to authenticated
  using (bucket_id = 'avatars' and (storage.foldername(name))[1] = auth.uid()::text);

-- 2. Event page people cards: photo, title and profile card for the team, speakers, mentors and
--    judges named on a published event, when they are members of the event's community.
--    Only people already named on the public page are returned; the profile card shows only what
--    each person chose to share.
create or replace function public.event_people_cards(event_id uuid)
returns table (name text, title text, avatar text, share_token text)
language sql stable security definer set search_path = public as $$
  with e as (
    select ev.id, ev.org_id, ev.details from public.events ev
    where ev.id = event_id and ev.published and ev.deleted_at is null
  ),
  host_ids as (
    select (x->>'id') as uid, x->>'name' as nm from e,
      jsonb_array_elements(case when jsonb_typeof(e.details->'hosts') = 'array' then e.details->'hosts' else '[]'::jsonb end) x
  ),
  named as (
    select lower(trim(x->>'name')) as n from e,
      jsonb_array_elements(case when jsonb_typeof(e.details->'speakers') = 'array' then e.details->'speakers' else '[]'::jsonb end) x
    union
    select lower(trim(x->>'name')) from e,
      jsonb_array_elements(case when jsonb_typeof(e.details->'page'->'people'->'list') = 'array' then e.details->'page'->'people'->'list' else '[]'::jsonb end) x
  )
  -- The team, by member id, under the name shown on the page.
  select coalesce(h.nm, p.display_name), nullif(m.title, ''), p.avatar_url, p.share_token
  from e
  join host_ids h on true
  join public.org_members m on m.org_id = e.org_id and m.user_id::text = h.uid
  join public.profiles p on p.id = m.user_id
  union
  -- Speakers, mentors and judges, by name.
  select p.display_name, nullif(m.title, ''), p.avatar_url, p.share_token
  from e
  join public.org_members m on m.org_id = e.org_id
  join public.profiles p on p.id = m.user_id
  where lower(trim(p.display_name)) in (select n from named where n <> '');
$$;
grant execute on function public.event_people_cards(uuid) to anon, authenticated;
