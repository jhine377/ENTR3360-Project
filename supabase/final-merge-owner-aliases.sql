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
 -- Human confirmation establishes project identity; owner and root checks remain enforced.
 update public.discovery_candidate_reviews set merged_into_review_id=target_id where user_id=auth.uid() and merged_into_review_id=source_id;
 update public.discovery_candidate_reviews set merged_into_review_id=target_id where id=source_id and user_id=auth.uid();
 return target_id;
end;
$$;
revoke all on function public.merge_discovery_reviews(uuid,uuid) from public, anon;
grant execute on function public.merge_discovery_reviews(uuid,uuid) to authenticated;
