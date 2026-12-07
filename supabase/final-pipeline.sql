-- Apply in Supabase SQL Editor before deploying the final branch.
alter table public.discovery_candidate_reviews add column if not exists pursuit_status text not null default 'Saved';
alter table public.discovery_candidate_reviews drop constraint if exists discovery_reviews_pursuit_status_check;
alter table public.discovery_candidate_reviews add constraint discovery_reviews_pursuit_status_check check (pursuit_status in ('Saved','Monitoring','Researching','Outreach','Active Pursuit'));
-- Existing owner-only policies continue to apply.
alter table public.discovery_candidate_reviews enable row level security;
