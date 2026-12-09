-- ============================================================
-- 云深不知处 · CloudBase PostgreSQL 初始化脚本（控制台 SQL 编辑器一次性执行）
-- 内容：4 张表 + 索引 + 授权(GRANT) + 行级安全(RLS) + 初始邀请码 HELLO1
-- 若编辑器不接受显式事务，删掉 BEGIN/COMMIT 两行再跑
-- ============================================================
BEGIN;

-- ========== 1. 表 ==========
CREATE TABLE IF NOT EXISTS public.users (
  uid        varchar(64) PRIMARY KEY
             DEFAULT (current_setting('request.jwt.claims', true)::json->>'sub'),
  email      text,
  nickname   text,
  role       text NOT NULL DEFAULT 'member',
  created_at bigint NOT NULL DEFAULT ((EXTRACT(EPOCH FROM now()) * 1000)::bigint)
);

CREATE TABLE IF NOT EXISTS public.invite_codes (
  id         bigserial PRIMARY KEY,
  code       text NOT NULL UNIQUE,
  used_by    varchar(64) NOT NULL DEFAULT '',
  used_at    bigint,
  created_at bigint NOT NULL DEFAULT ((EXTRACT(EPOCH FROM now()) * 1000)::bigint)
);

CREATE TABLE IF NOT EXISTS public.pages (
  id          bigserial PRIMARY KEY,
  category    text NOT NULL DEFAULT '',
  sub         text NOT NULL DEFAULT '',
  title       text NOT NULL,
  description text NOT NULL DEFAULT '',
  path        text NOT NULL DEFAULT '',
  visibility  jsonb NOT NULL DEFAULT '{"mode":"all"}'::jsonb,
  sort_order  integer NOT NULL DEFAULT 0
);

CREATE TABLE IF NOT EXISTS public.learning_data (
  id         bigserial PRIMARY KEY,
  owner_id   varchar(64) NOT NULL
             DEFAULT (current_setting('request.jwt.claims', true)::json->>'sub'),
  app        text NOT NULL,
  data       jsonb NOT NULL DEFAULT '{}'::jsonb,
  updated_at bigint NOT NULL DEFAULT ((EXTRACT(EPOCH FROM now()) * 1000)::bigint),
  CONSTRAINT learning_data_owner_app_uq UNIQUE (owner_id, app)
);

-- ========== 2. 索引 ==========
CREATE INDEX IF NOT EXISTS users_created_at_idx    ON public.users (created_at);
CREATE INDEX IF NOT EXISTS pages_sort_order_idx    ON public.pages (sort_order);
CREATE INDEX IF NOT EXISTS learning_data_owner_idx ON public.learning_data (owner_id, app);

-- ========== 3. 授权（GRANT 与 SEQUENCE 缺一不可） ==========
GRANT SELECT, INSERT, UPDATE ON public.users TO authenticated;

GRANT SELECT ON public.invite_codes TO anon, authenticated;
GRANT INSERT, UPDATE, DELETE ON public.invite_codes TO authenticated;
GRANT USAGE, SELECT ON SEQUENCE public.invite_codes_id_seq TO authenticated;

GRANT SELECT ON public.pages TO anon, authenticated;
GRANT INSERT, UPDATE, DELETE ON public.pages TO authenticated;
GRANT USAGE, SELECT ON SEQUENCE public.pages_id_seq TO authenticated;

GRANT SELECT, INSERT, UPDATE, DELETE ON public.learning_data TO authenticated;
GRANT USAGE, SELECT ON SEQUENCE public.learning_data_id_seq TO authenticated;

-- ========== 4. 启用 RLS（启用后默认全拒，必须配 Policy） ==========
ALTER TABLE public.users         ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.invite_codes  ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.pages         ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.learning_data ENABLE ROW LEVEL SECURITY;

-- ========== 5. 管理员判定函数 ==========
CREATE OR REPLACE FUNCTION public.is_admin()
RETURNS boolean
LANGUAGE sql STABLE SECURITY DEFINER
SET search_path = public
AS $$
  SELECT EXISTS (
    SELECT 1 FROM public.users u
    WHERE u.uid = current_setting('request.jwt.claims', true)::json->>'sub'
      AND u.role = 'admin'
  );
$$;

-- ========== 6. 权限策略（Policy） ==========
-- users：登录用户可读全部；仅本人可写自己行（改 role 走控制台，service_role 绕过 RLS）
CREATE POLICY users_select_all   ON public.users
  FOR SELECT TO authenticated USING (true);
CREATE POLICY users_insert_self  ON public.users
  FOR INSERT TO authenticated
  WITH CHECK (uid = current_setting('request.jwt.claims', true)::json->>'sub');
CREATE POLICY users_update_self  ON public.users
  FOR UPDATE TO authenticated
  USING      (uid = current_setting('request.jwt.claims', true)::json->>'sub')
  WITH CHECK (uid = current_setting('request.jwt.claims', true)::json->>'sub');

-- invite_codes：匿名+登录可读；登录可增改（注册流要标记 usedBy）；作废仅管理员
CREATE POLICY invite_codes_select_all   ON public.invite_codes
  FOR SELECT TO anon, authenticated USING (true);
CREATE POLICY invite_codes_insert_auth  ON public.invite_codes
  FOR INSERT TO authenticated WITH CHECK (true);
CREATE POLICY invite_codes_update_auth  ON public.invite_codes
  FOR UPDATE TO authenticated USING (true) WITH CHECK (true);
CREATE POLICY invite_codes_delete_admin ON public.invite_codes
  FOR DELETE TO authenticated USING (public.is_admin());

-- pages：匿名+登录可读；写仅管理员（动态判定，无需粘 UID）
CREATE POLICY pages_select_all   ON public.pages
  FOR SELECT TO anon, authenticated USING (true);
CREATE POLICY pages_insert_admin ON public.pages
  FOR INSERT TO authenticated WITH CHECK (public.is_admin());
CREATE POLICY pages_update_admin ON public.pages
  FOR UPDATE TO authenticated
  USING (public.is_admin()) WITH CHECK (public.is_admin());
CREATE POLICY pages_delete_admin ON public.pages
  FOR DELETE TO authenticated USING (public.is_admin());

-- learning_data：仅本人增删改查
CREATE POLICY learning_data_owner ON public.learning_data
  FOR ALL TO authenticated
  USING      (owner_id = current_setting('request.jwt.claims', true)::json->>'sub')
  WITH CHECK (owner_id = current_setting('request.jwt.claims', true)::json->>'sub');
-- 管理员可读全部学习数据（管理台进度面板用）；写仍限本人
CREATE POLICY learning_data_admin_read ON public.learning_data
  FOR SELECT TO authenticated USING (public.is_admin());

-- ========== 7. 初始邀请码 ==========
INSERT INTO public.invite_codes (code, used_by, created_at)
VALUES ('HELLO1', '', 1)
ON CONFLICT (code) DO NOTHING;

-- File upload and profile privilege restrictions (2026-12-09)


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

-- 执行后自检（可选）：
-- SELECT count(*) FROM public.invite_codes;                  -- 应为 1
-- SELECT tablename, policyname FROM pg_policies ORDER BY 1,2; -- 我们的是 12 条（pg_* 开头是平台系统策略，忽略）
