-- Keep admin authorization at AAL2 even when callers bypass the application API.
create or replace function public.is_admin()
returns boolean
language sql stable security definer set search_path = '' as $$
  select (select auth.jwt() ->> 'aal') = 'aal2'
    and exists (
      select 1 from public.roles
      where user_id = (select auth.uid()) and role = 'admin'
    )
$$;

-- A multi-role administrator cannot use a seller RPC to bypass the AAL2 gate.
create or replace function public.is_seller(p_id uuid)
returns boolean
language sql stable security definer set search_path = '' as $$
  select exists (
    select 1
    from public.sellers s
    join public.roles r on r.user_id = s.user_id and r.role = 'seller'
    where s.id = p_id
      and s.user_id = (select auth.uid())
      and (
        not exists (
          select 1 from public.roles admin_role
          where admin_role.user_id = (select auth.uid()) and admin_role.role = 'admin'
        )
        or (select auth.jwt() ->> 'aal') = 'aal2'
      )
  )
$$;
