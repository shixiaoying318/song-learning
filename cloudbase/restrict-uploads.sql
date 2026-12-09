-- Restrict file writes globally and prevent browser clients from granting themselves admin.
-- Existing accounts, files and learning records are not rewritten.
BEGIN;

CREATE OR REPLACE FUNCTION public.site_guard_profile_privileges()
RETURNS trigger LANGUAGE plpgsql SET search_path = pg_catalog, public AS $$
DECLARE caller_uid text;
BEGIN
  caller_uid := nullif(current_setting('request.jwt.claims', true),'')::jsonb ->> 'sub';
  IF current_user IN ('anon','authenticated') OR caller_uid IS NOT NULL THEN
    IF TG_OP='INSERT' AND (NEW.role IS DISTINCT FROM 'member' OR NEW.uid IS DISTINCT FROM caller_uid) THEN
      RAISE EXCEPTION 'Client profile creation must use its own member identity' USING ERRCODE='42501';
    END IF;
    IF TG_OP='UPDATE' AND (NEW.role IS DISTINCT FROM OLD.role OR NEW.uid IS DISTINCT FROM OLD.uid) THEN
      RAISE EXCEPTION 'Client cannot change profile identity or role' USING ERRCODE='42501';
    END IF;
  END IF;
  RETURN NEW;
END;
$$;
DROP TRIGGER IF EXISTS site_guard_profile_privileges ON public.users;
CREATE TRIGGER site_guard_profile_privileges BEFORE INSERT OR UPDATE ON public.users
FOR EACH ROW EXECUTE FUNCTION public.site_guard_profile_privileges();

REVOKE UPDATE ON public.users FROM anon, authenticated, PUBLIC;
REVOKE UPDATE (uid,email,nickname,role,created_at) ON public.users FROM anon, authenticated, PUBLIC;
GRANT UPDATE (email,nickname) ON public.users TO authenticated;

DROP POLICY IF EXISTS site_profile_read_guard ON public.users;
CREATE POLICY site_profile_read_guard ON public.users AS RESTRICTIVE FOR SELECT TO anon,authenticated
USING (uid=current_setting('request.jwt.claims',true)::json->>'sub' OR public.is_admin());
DROP POLICY IF EXISTS site_profile_member_insert_guard ON public.users;
CREATE POLICY site_profile_member_insert_guard ON public.users AS RESTRICTIVE FOR INSERT TO anon,authenticated
WITH CHECK (uid=current_setting('request.jwt.claims',true)::json->>'sub' AND role='member');

DROP POLICY IF EXISTS site_upload_insert_guard ON storage.objects;
CREATE POLICY site_upload_insert_guard ON storage.objects AS RESTRICTIVE FOR INSERT TO anon,authenticated
WITH CHECK (public.is_admin());
DROP POLICY IF EXISTS site_upload_update_guard ON storage.objects;
CREATE POLICY site_upload_update_guard ON storage.objects AS RESTRICTIVE FOR UPDATE TO anon,authenticated
USING (public.is_admin()) WITH CHECK (public.is_admin());
DROP POLICY IF EXISTS site_upload_delete_guard ON storage.objects;
CREATE POLICY site_upload_delete_guard ON storage.objects AS RESTRICTIVE FOR DELETE TO anon,authenticated
USING (public.is_admin());
DROP POLICY IF EXISTS site_bucket_insert_guard ON storage.buckets;
CREATE POLICY site_bucket_insert_guard ON storage.buckets AS RESTRICTIVE FOR INSERT TO anon,authenticated
WITH CHECK (public.is_admin());
DROP POLICY IF EXISTS site_bucket_update_guard ON storage.buckets;
CREATE POLICY site_bucket_update_guard ON storage.buckets AS RESTRICTIVE FOR UPDATE TO anon,authenticated
USING (public.is_admin()) WITH CHECK (public.is_admin());
DROP POLICY IF EXISTS site_bucket_delete_guard ON storage.buckets;
CREATE POLICY site_bucket_delete_guard ON storage.buckets AS RESTRICTIVE FOR DELETE TO anon,authenticated
USING (public.is_admin());
COMMIT;

SELECT has_column_privilege('authenticated','public.users','role','UPDATE') AS client_can_change_role,
 EXISTS(SELECT 1 FROM pg_trigger WHERE tgrelid='public.users'::regclass AND tgname='site_guard_profile_privileges') AS profile_guard,
 (SELECT count(*) FROM pg_policies WHERE schemaname='storage' AND policyname LIKE 'site_%_guard') AS storage_write_guards;
