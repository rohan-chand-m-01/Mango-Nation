begin;

create table public.profiles (
 id uuid primary key references auth.users(id) on delete cascade,
 name text not null default '', email text not null default '', phone text not null default '',
 created_at timestamptz not null default now(), updated_at timestamptz not null default now()
);
create table public.roles (
 user_id uuid not null references auth.users(id) on delete cascade,
 role text not null check(role in ('customer','seller','admin')), primary key(user_id,role)
);
create function public.is_admin() returns boolean language sql stable security definer set search_path='' as $$
 select exists(select 1 from public.roles where user_id=(select auth.uid()) and role='admin')
$$;
revoke all on function public.is_admin() from public;
grant execute on function public.is_admin() to authenticated;
create table public.addresses (
 id uuid primary key default gen_random_uuid(),user_id uuid not null references public.profiles(id) on delete cascade,
 name text not null, phone text not null, line1 text not null,line2 text not null default '',
 city text not null,state text not null,pin_code text not null check(pin_code~'^[1-9][0-9]{5}$'),
 created_at timestamptz not null default now()
);
create index addresses_user on public.addresses(user_id);
create table public.seller_applications (
 id uuid primary key default gen_random_uuid(), user_id uuid references public.profiles(id) on delete set null,
 name text not null, email text not null, phone text not null, location text not null, varieties text not null,
 capacity text not null, season text not null, about text not null default '', document_path text,
 status text not null default 'submitted' check(status in ('submitted','under_review','approved','rejected')),
 created_at timestamptz not null default now()
);
create index seller_apps_email on public.seller_applications(lower(email));
create table public.sellers (
 id uuid primary key default gen_random_uuid(), user_id uuid unique not null references public.profiles(id) on delete cascade,
 application_id uuid unique not null references public.seller_applications(id),
 name text not null, location text not null, about text not null default '', created_at timestamptz not null default now()
);
alter table public.products add constraint products_seller_fk foreign key(seller_id) references public.sellers(id) on delete restrict;
create function public.is_seller(p_id uuid) returns boolean language sql stable security definer set search_path='' as $$
 select exists(select 1 from public.sellers s join public.roles r on r.user_id=s.user_id and r.role='seller' where s.id=p_id and s.user_id=(select auth.uid()))
$$;
revoke all on function public.is_seller(uuid) from public;
grant execute on function public.is_seller(uuid) to authenticated;
create table public.seller_listing_submissions (
 id uuid primary key default gen_random_uuid(),seller_id uuid not null references public.sellers(id),
 payload jsonb not null, status text not null default 'pending' check(status in ('pending','approved','rejected')),
 product_id uuid references public.products(id) on delete set null,created_at timestamptz not null default now()
);
create index seller_listings_owner on public.seller_listing_submissions(seller_id,created_at desc);
create table public.bulk_enquiries (
 id uuid primary key default gen_random_uuid(),name text not null,email text not null,phone text not null,
 company text not null,location text not null,purpose text not null,quantity text not null,message text not null default '',
 status text not null default 'new' check(status in ('new','in_progress','closed')),created_at timestamptz not null default now()
);
create table public.newsletter_subscriptions (
 id uuid primary key default gen_random_uuid(),email text unique not null check(email=lower(trim(email))),
 consent boolean not null check(consent),created_at timestamptz not null default now()
);
create table public.support_requests (
 id uuid primary key default gen_random_uuid(), user_id uuid references public.profiles(id) on delete set null,
 name text not null,email text not null,subject text not null,message text not null,order_id uuid,
 kind text not null default 'support' check(kind in ('support','cancellation')),
 status text not null default 'open' check(status in ('open','in_progress','closed')),
 created_at timestamptz not null default now()
);
create unique index one_open_cancel on public.support_requests(order_id) where kind='cancellation' and status!='closed';
create index support_owner on public.support_requests(user_id,created_at desc);
create table public.reviews (
 id uuid primary key default gen_random_uuid(),product_id uuid not null references public.products(id) on delete cascade,
 user_id uuid not null references public.profiles(id) on delete cascade,rating smallint not null check(rating between 1 and 5),
 body text not null check(length(body) between 1 and 3000), approved boolean not null default false,
 created_at timestamptz not null default now(),unique(product_id,user_id)
);
create index reviews_product on public.reviews(product_id,approved);
create table public.site_settings (key text primary key,value jsonb not null,updated_at timestamptz not null default now());
insert into public.site_settings(key,value) values ('storefront','{}'),('delivery','{"standardPaise":8000,"expressPaise":15000,"freeAbovePaise":150000,"codEnabled":false,"expressEnabled":false,"pinPrefixes":[]}');
create table public.request_limits (key text primary key,hits int not null,expires_at timestamptz not null);
create index request_limits_expiry on public.request_limits(expires_at);
create function public.take_request_slot(p_key text,p_limit int,p_seconds int) returns boolean language plpgsql security definer set search_path='' as $$
declare n int;
begin
 delete from public.request_limits where expires_at<now();
 insert into public.request_limits as l(key,hits,expires_at) values(p_key,1,now()+make_interval(secs=>p_seconds))
 on conflict(key) do update set hits=l.hits+1 where l.hits<p_limit returning hits into n;
 return n is not null;
end $$;
revoke all on function public.take_request_slot(text,int,int) from public,anon,authenticated;
grant execute on function public.take_request_slot(text,int,int) to service_role;

create function public.link_approved_seller(p_user uuid,p_email text) returns void language plpgsql security definer set search_path='' as $$
declare a public.seller_applications;
begin
 select * into a from public.seller_applications where lower(email)=lower(p_email) and status='approved' order by created_at desc limit 1;
 if a.id is not null then
   insert into public.sellers(user_id,application_id,name,location,about) values(p_user,a.id,a.name,a.location,a.about) on conflict(user_id) do nothing;
   insert into public.roles values(p_user,'seller') on conflict do nothing;
   update public.seller_applications set user_id=p_user where id=a.id;
 end if;
end $$;
revoke all on function public.link_approved_seller(uuid,text) from public,anon,authenticated;
create function public.sync_new_account() returns trigger language plpgsql security definer set search_path='' as $$
begin
 insert into public.profiles(id,email) values(new.id,coalesce(new.email,'')) on conflict(id) do update set email=excluded.email;
 insert into public.roles values(new.id,'customer') on conflict do nothing;
 if new.email_confirmed_at is not null then perform public.link_approved_seller(new.id,new.email); end if;
 return new;
end $$;
revoke all on function public.sync_new_account() from public,anon,authenticated;
create trigger mango_auth_profile after insert or update of email,email_confirmed_at on auth.users for each row execute function public.sync_new_account();
insert into public.profiles(id,email) select id,coalesce(email,'') from auth.users on conflict do nothing;
insert into public.roles select id,'customer' from auth.users on conflict do nothing;

create function public.review_seller_application(p_id uuid,p_status text) returns void language plpgsql security definer set search_path='' as $$
declare a public.seller_applications; u uuid;
begin
 if not public.is_admin() then raise exception 'Forbidden'; end if;
 select * into strict a from public.seller_applications where id=p_id for update;
 if a.status='approved' then raise exception 'This application has already been approved'; end if;
 if p_status not in ('under_review','approved','rejected') then raise exception 'Invalid status'; end if;
 update public.seller_applications set status=p_status where id=p_id;
 if p_status='approved' then
   select id into u from auth.users where lower(email)=lower(a.email) and email_confirmed_at is not null;
   if u is not null then perform public.link_approved_seller(u,a.email); end if;
 end if;
end $$;
revoke all on function public.review_seller_application(uuid,text) from public,anon;
grant execute on function public.review_seller_application(uuid,text) to authenticated;

create function public.review_listing(p_id uuid,p_approve boolean) returns void language plpgsql security definer set search_path='' as $$
declare sub public.seller_listing_submissions; d jsonb; p uuid:=gen_random_uuid(); v uuid:=gen_random_uuid();
begin
 if not public.is_admin() then raise exception 'Forbidden'; end if;
 select * into strict sub from public.seller_listing_submissions where id=p_id and status='pending' for update;
 if not p_approve then update public.seller_listing_submissions set status='rejected' where id=p_id;return;end if;
 d:=sub.payload;
 insert into public.products(id,slug,name,seller_id,status,variety_id,origin,region,flavor,description,sweetness,tanginess,fiber,texture,uses,season_months,storage,ripening)
 values(p,lower(trim(both '-' from regexp_replace(lower(d->>'name'),'[^a-z0-9]+','-','g')))||'-'||left(p::text,8),d->>'name',sub.seller_id,'published',(d->>'variety_id')::uuid,
 d->>'origin',d->>'region',d->>'flavor',d->>'description',(d->>'sweetness')::int,(d->>'tanginess')::int,d->>'fiber',d->>'texture',array(select jsonb_array_elements_text(d->'uses')),array(select jsonb_array_elements_text(d->'season_months')::int),d->>'storage',d->>'ripening');
 insert into public.product_variants(id,product_id,weight_grams,label,price_paise) values(v,p,(d->>'weight_grams')::int,(d->>'weight_grams')||' g',(d->>'price_paise')::int);
 insert into public.inventory(variant_id,stock) values(v,(d->>'stock')::int);
 insert into public.product_images(product_id,url,alt,sort_order) values(p,d->>'image_url',d->>'name',0);
 update public.seller_listing_submissions set product_id=p,status='approved' where id=p_id;
end $$;
revoke all on function public.review_listing(uuid,boolean) from public,anon;
grant execute on function public.review_listing(uuid,boolean) to authenticated;

do $$ declare t text;begin
 foreach t in array array['profiles','roles','addresses','sellers','seller_applications','seller_listing_submissions','reviews','bulk_enquiries','newsletter_subscriptions','support_requests','site_settings','request_limits'] loop
 execute format('alter table public.%I enable row level security',t);
 execute format('revoke all on public.%I from public,anon,authenticated',t);
 end loop;
 foreach t in array array['profiles','addresses','sellers','bulk_enquiries','newsletter_subscriptions','support_requests','site_settings','reviews','mango_varieties','products','product_variants','product_images','inventory'] loop
 execute format('create policy admin_manage on public.%I for all to authenticated using ((select public.is_admin())) with check ((select public.is_admin()))',t);
 end loop;
end $$;
grant select on public.profiles,public.roles,public.addresses,public.sellers,public.seller_applications,public.seller_listing_submissions,public.bulk_enquiries,public.newsletter_subscriptions,public.support_requests,public.reviews,public.site_settings to authenticated;
grant insert,update,delete on public.addresses,public.bulk_enquiries,public.newsletter_subscriptions,public.support_requests,public.reviews,public.site_settings,public.mango_varieties,public.products,public.product_variants,public.inventory,public.product_images to authenticated;
grant update(name,phone,updated_at) on public.profiles to authenticated;
grant update(name,about,location) on public.sellers to authenticated;
create policy own_profile on public.profiles for select to authenticated using(id=(select auth.uid()));
create policy own_profile_edit on public.profiles for update to authenticated using(id=(select auth.uid())) with check(id=(select auth.uid()));
create policy own_roles on public.roles for select to authenticated using(user_id=(select auth.uid()) or (select public.is_admin()));
create policy own_address on public.addresses for all to authenticated using(user_id=(select auth.uid())) with check(user_id=(select auth.uid()));
create policy seller_self on public.sellers for select to authenticated using(user_id=(select auth.uid()));
create policy seller_edit on public.sellers for update to authenticated using(public.is_seller(id)) with check(public.is_seller(id));
create policy seller_app_read on public.seller_applications for select to authenticated using(user_id=(select auth.uid()) or (select public.is_admin()));
create policy seller_listing_read on public.seller_listing_submissions for select to authenticated using(public.is_seller(seller_id) or (select public.is_admin()));
create policy own_support on public.support_requests for select to authenticated using(user_id=(select auth.uid()));
grant select(id,product_id,rating,body,approved,created_at) on public.reviews to anon;
create policy approved_reviews on public.reviews for select to anon,authenticated using(approved);
grant select on public.site_settings to anon;
create policy public_settings on public.site_settings for select to anon,authenticated using(key in ('storefront','delivery'));
insert into storage.buckets(id,name,public,file_size_limit,allowed_mime_types) values('seller-documents','seller-documents',false,2097152,array['application/pdf']) on conflict(id) do nothing;

commit;
