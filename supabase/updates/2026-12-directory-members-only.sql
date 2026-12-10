-- Member directory: only current members of the community.
-- Before, it listed every profile with "Show me in the directory" on, from any community, so a
-- person removed from a community still showed there. Now it lists members of the community the
-- hub is showing (o), or, without one, members of any community the viewer belongs to.
-- Titles come from that community. Run in the Supabase SQL Editor.
drop function if exists public.directory_search(text);
drop function if exists public.directory_search(text, uuid);
create or replace function public.directory_search(q text default '', o uuid default null)
returns table (display_name text, avatar_url text, headline text, skills text[], interests text[], share_token text, linkedin_url text, website_url text, title text, region text)
language sql stable security definer set search_path = public as $$
  select * from (
    select distinct on (p.id)
      case when p.share_name then p.display_name else 'Community member' end as display_name,
      case when p.share_photo then p.avatar_url end as avatar_url,
      p.headline, p.skills, p.interests, p.share_token,
      case when p.share_linkedin then p.linkedin_url end as linkedin_url,
      case when p.share_website then p.website_url end as website_url,
      nullif(m.title, '') as title,
      p.region
    from public.profiles p
    join public.org_members m on m.user_id = p.id
    where auth.uid() is not null
      and (case when o is not null then m.org_id = o
                else m.org_id in (select mine.org_id from public.org_members mine where mine.user_id = auth.uid()) end)
      and (p.in_directory or coalesce(m.title, '') <> '')
      and (coalesce(q, '') = ''
        or p.display_name ilike '%' || q || '%'
        or p.headline ilike '%' || q || '%'
        or p.region ilike '%' || q || '%'
        or m.title ilike '%' || q || '%'
        or exists (select 1 from unnest(p.skills || p.interests) t where t ilike '%' || q || '%'))
    order by p.id, (coalesce(m.title, '') = '')
  ) d
  order by (d.title is null), d.display_name
  limit 300;
$$;
grant execute on function public.directory_search(text, uuid) to authenticated;
