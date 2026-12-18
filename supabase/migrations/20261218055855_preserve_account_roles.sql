create or replace function public.sync_new_account()
returns trigger language plpgsql security definer set search_path = '' as $$
begin
  insert into public.profiles (id, email)
  values (new.id, coalesce(new.email, ''))
  on conflict (id) do update set email = excluded.email;

  -- Default new accounts to customer. Preserve explicit role assignments during auth updates.
  insert into public.roles (user_id, role)
  select new.id, 'customer'
  where not exists (select 1 from public.roles where user_id = new.id)
  on conflict do nothing;

  if new.email_confirmed_at is not null then
    perform public.link_approved_seller(new.id, new.email);
  end if;
  return new;
end;
$$;
