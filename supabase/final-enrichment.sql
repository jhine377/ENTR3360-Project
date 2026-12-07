-- Preserve the existing project data; approved evidence remains private to its owner.
alter table public.discovery_candidate_reviews add column if not exists matched_project_id uuid references public.projects(id) on delete set null;
create index if not exists discovery_reviews_matched_project_idx on public.discovery_candidate_reviews(user_id,matched_project_id);
