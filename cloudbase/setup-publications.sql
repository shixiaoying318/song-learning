-- 独立的公开歌曲资源桶；仅学习站管理员可上传或替换。
-- 不修改已有业务表、账号、其他桶的可见性。
BEGIN;
INSERT INTO storage.buckets (id,name,public,file_size_limit,allowed_mime_types)
VALUES ('song-publications','song-publications',true,31457280,
 ARRAY['audio/mpeg','audio/mp4','audio/wav','application/json'])
ON CONFLICT (id) DO NOTHING;

DROP POLICY IF EXISTS song_pub_bucket_read ON storage.buckets;
CREATE POLICY song_pub_bucket_read ON storage.buckets FOR SELECT TO anon,authenticated
 USING (id='song-publications');

DROP POLICY IF EXISTS song_pub_read ON storage.objects;
CREATE POLICY song_pub_read ON storage.objects FOR SELECT TO anon,authenticated
 USING (bucket_id='song-publications' AND name LIKE 'near/%');
DROP POLICY IF EXISTS song_pub_admin_insert ON storage.objects;
CREATE POLICY song_pub_admin_insert ON storage.objects FOR INSERT TO authenticated
 WITH CHECK (bucket_id='song-publications' AND name LIKE 'near/%' AND public.is_admin());
DROP POLICY IF EXISTS song_pub_admin_update ON storage.objects;
CREATE POLICY song_pub_admin_update ON storage.objects FOR UPDATE TO authenticated
 USING (bucket_id='song-publications' AND name LIKE 'near/%' AND public.is_admin())
 WITH CHECK (bucket_id='song-publications' AND name LIKE 'near/%' AND public.is_admin());

-- Guard this bucket even if another, broader permissive policy is added later.
DROP POLICY IF EXISTS song_pub_insert_guard ON storage.objects;
CREATE POLICY song_pub_insert_guard ON storage.objects AS RESTRICTIVE FOR INSERT TO anon,authenticated
 WITH CHECK (bucket_id<>'song-publications' OR public.is_admin());
DROP POLICY IF EXISTS song_pub_update_guard ON storage.objects;
CREATE POLICY song_pub_update_guard ON storage.objects AS RESTRICTIVE FOR UPDATE TO anon,authenticated
 USING (bucket_id<>'song-publications' OR public.is_admin())
 WITH CHECK (bucket_id<>'song-publications' OR public.is_admin());
DROP POLICY IF EXISTS song_pub_delete_guard ON storage.objects;
CREATE POLICY song_pub_delete_guard ON storage.objects AS RESTRICTIVE FOR DELETE TO anon,authenticated
 USING (bucket_id<>'song-publications' OR public.is_admin());
COMMIT;

SELECT id,name,public,file_size_limit,allowed_mime_types FROM storage.buckets WHERE id='song-publications';
SELECT policyname,cmd,permissive FROM pg_policies WHERE schemaname='storage' AND policyname LIKE 'song_pub_%' ORDER BY policyname;
