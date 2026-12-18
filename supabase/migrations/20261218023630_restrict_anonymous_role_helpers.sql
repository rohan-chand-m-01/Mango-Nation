-- Hosted Supabase can grant anon execution explicitly through default privileges.
revoke execute on function public.is_admin(), public.is_seller(uuid) from public, anon;
