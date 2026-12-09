-- ---------- Each organization's list of lead titles (supabase/updates/2026-12-lead-titles.sql) ----------
-- The choices in the title dropdown on the Leads page. Empty (null) means the built-in list.
alter table public.organizations add column if not exists lead_titles text[];
