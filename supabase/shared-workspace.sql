begin;
-- A member is assigned by the database administrator to an existing workspace owner.
-- Unassigned accounts continue to have their own isolated workspace.
create table if not exists public.workspace_members (
 member_id uuid primary key references auth.users(id) on delete cascade,
 owner_id uuid not null references auth.users(id) on delete cascade,
 check(member_id <> owner_id)
);
alter table public.workspace_members enable row level security;
revoke all on public.workspace_members from anon, authenticated;
create or replace function public.workspace_owner_id() returns uuid
language sql stable security definer set search_path = public, pg_temp
as $$ select coalesce((select owner_id from public.workspace_members where member_id=auth.uid()),auth.uid()); $$;
revoke all on function public.workspace_owner_id() from public, anon;
grant execute on function public.workspace_owner_id() to authenticated;
-- Explicitly replace existing policies for private workspace records.
do $$
declare t text; p record;
begin
 foreach t in array array['saved_opportunities','discovery_candidate_reviews','user_contact_links'] loop
   execute format('alter table public.%I enable row level security',t);
   for p in select policyname from pg_policies where schemaname='public' and tablename=t loop
     execute format('drop policy %I on public.%I',p.policyname,t);
   end loop;
   execute format('create policy workspace_read on public.%I for select to authenticated using (user_id = (select public.workspace_owner_id()))',t);
   execute format('create policy workspace_insert on public.%I for insert to authenticated with check (user_id = (select public.workspace_owner_id()))',t);
   execute format('create policy workspace_update on public.%I for update to authenticated using (user_id = (select public.workspace_owner_id())) with check (user_id = (select public.workspace_owner_id()))',t);
   if t <> 'discovery_candidate_reviews' then
      execute format('create policy workspace_delete on public.%I for delete to authenticated using (user_id = (select public.workspace_owner_id()))',t);
   end if;
 end loop;
end $$;
create or replace function public.merge_discovery_reviews(source_id uuid, target_id uuid)
returns uuid language plpgsql security invoker set search_path = public as $$
declare s public.discovery_candidate_reviews%rowtype; t public.discovery_candidate_reviews%rowtype;
begin
 if auth.uid() is null or source_id = target_id then raise exception 'Invalid merge'; end if;
 -- Lock both records in a stable order to prevent conflicting merges.
 perform id from public.discovery_candidate_reviews where id in (source_id,target_id) and user_id=public.workspace_owner_id() order by id for update;
 select * into s from public.discovery_candidate_reviews where id=source_id and user_id=public.workspace_owner_id() and decision='Approved';
 if not found then raise exception 'Source opportunity not found'; end if;
 select * into t from public.discovery_candidate_reviews where id=target_id and user_id=public.workspace_owner_id() and decision='Approved';
 if not found then raise exception 'Target opportunity not found'; end if;
 if s.matched_project_id is not null or t.matched_project_id is not null or s.merged_into_review_id is not null or t.merged_into_review_id is not null then raise exception 'Select two standalone approved opportunities'; end if;
 -- Human confirmation establishes project identity; owner and root checks remain enforced.
 update public.discovery_candidate_reviews set merged_into_review_id=target_id where user_id=public.workspace_owner_id() and merged_into_review_id=source_id;
 update public.discovery_candidate_reviews set merged_into_review_id=target_id where id=source_id and user_id=public.workspace_owner_id();
 return target_id;
end;
$$;
revoke all on function public.merge_discovery_reviews(uuid,uuid) from public, anon;
grant execute on function public.merge_discovery_reviews(uuid,uuid) to authenticated;

commit;
-- Membership is a separate administrator operation after the intended member's identity is checked.
-- No existing project, pursuit, review or contact record is moved or deleted by this migration.
