-- Hub Guide: a community chooses whether the Video guides tab shows. Off until the videos are ready.
-- Run in the Supabase SQL Editor.
alter table public.organizations add column if not exists show_guide_videos boolean not null default false;
