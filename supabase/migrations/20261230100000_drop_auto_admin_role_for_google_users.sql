-- admin はメールアドレスとパスワードのアカウントだけにするので、
-- Google ログインのユーザーに admin ロールを自動で付ける仕組みを外す
-- （20260427100000_auto_admin_role_for_google_workspace_users.sql で追加したもの）
drop trigger if exists on_auth_user_created_set_admin_role on auth.users;
drop function if exists public.handle_google_workspace_admin_role();
drop function if exists public.apply_admin_role_if_eligible(uuid);
