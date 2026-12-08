-- Required for upsert on (user_id, project_id); already applied to the live database.
CREATE UNIQUE INDEX IF NOT EXISTS saved_opportunities_user_project_unique ON public.saved_opportunities (user_id, project_id);
