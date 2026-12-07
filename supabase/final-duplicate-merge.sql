-- Preserve both review rows, but show only the retained root as an opportunity.
alter table public.discovery_candidate_reviews add column if not exists merged_into_review_id uuid references public.discovery_candidate_reviews(id) on delete set null;
create index if not exists discovery_reviews_merge_idx on public.discovery_candidate_reviews(user_id,merged_into_review_id);
alter table public.discovery_candidate_reviews drop constraint if exists discovery_review_no_self_merge;
alter table public.discovery_candidate_reviews add constraint discovery_review_no_self_merge check (merged_into_review_id is null or merged_into_review_id <> id);
-- Invoker rights and explicit ownership checks: RLS remains in force.
create or replace function public.merge_discovery_reviews(source_id uuid, target_id uuid)
returns uuid language plpgsql security invoker set search_path = public as $$
declare s public.discovery_candidate_reviews%rowtype; t public.discovery_candidate_reviews%rowtype;
begin
 if auth.uid() is null or source_id = target_id then raise exception 'Invalid merge'; end if;
 -- Lock both records in a stable order to prevent conflicting merges.
 perform id from public.discovery_candidate_reviews where id in (source_id,target_id) and user_id=auth.uid() order by id for update;
 select * into s from public.discovery_candidate_reviews where id=source_id and user_id=auth.uid() and decision='Approved';
 if not found then raise exception 'Source opportunity not found'; end if;
 select * into t from public.discovery_candidate_reviews where id=target_id and user_id=auth.uid() and decision='Approved';
 if not found then raise exception 'Target opportunity not found'; end if;
 if s.matched_project_id is not null or t.matched_project_id is not null or s.merged_into_review_id is not null or t.merged_into_review_id is not null then raise exception 'Select two standalone approved opportunities'; end if;
 if lower(trim(s.company_name)) <> lower(trim(t.company_name)) then raise exception 'Company names must match'; end if;
 update public.discovery_candidate_reviews set merged_into_review_id=target_id where user_id=auth.uid() and merged_into_review_id=source_id;
 update public.discovery_candidate_reviews set merged_into_review_id=target_id where id=source_id and user_id=auth.uid();
 return target_id;
end;
$$;
revoke all on function public.merge_discovery_reviews(uuid,uuid) from public, anon;
grant execute on function public.merge_discovery_reviews(uuid,uuid) to authenticated;
