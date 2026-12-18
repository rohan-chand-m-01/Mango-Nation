// Run against a disposable PGlite installation. Supabase supplies these roles and schemas in production.
import {createRequire} from 'node:module'
import {readdirSync,readFileSync} from 'node:fs'
import assert from 'node:assert/strict'
const require=createRequire(import.meta.url)
const lib=process.env.PGLITE_DIST
if(!lib)throw Error('Set PGLITE_DIST to the dist directory of a PGlite installation.')
const {PGlite}=require(lib+'/index.cjs')
const {pgcrypto}=require(lib+'/contrib/pgcrypto.cjs')
const db=new PGlite({extensions:{pgcrypto}})
try {
 await db.exec(`create role anon; create role authenticated; create role service_role bypassrls; create schema auth; create schema storage;
 create table storage.buckets(id text primary key,name text, public boolean, file_size_limit bigint, allowed_mime_types text[]);
 create table auth.users(id uuid primary key,email text,email_confirmed_at timestamptz,raw_user_meta_data jsonb default '{}');
 create function auth.uid() returns uuid language sql stable as $$select nullif(current_setting('request.jwt.claim.sub',true),'')::uuid$$;
 grant usage on schema auth to authenticated,anon,service_role;
 alter default privileges in schema public grant execute on functions to anon;`)
 for(const file of readdirSync('supabase/migrations').sort()){
  await db.exec(readFileSync('supabase/migrations/'+file,'utf8'))
  console.log('Applied '+file)
 }
 await db.exec(readFileSync('supabase/seed/catalog.sql','utf8'))
 assert.equal((await db.query('select count(*)::int as count from products')).rows[0].count,8)
 const {rows:[roleHelperAccess]}=await db.query(`select
   has_function_privilege('anon','public.is_admin()','EXECUTE') as anonymous_admin_check,
   has_function_privilege('anon','public.is_seller(uuid)','EXECUTE') as anonymous_seller_check,
   has_function_privilege('authenticated','public.is_admin()','EXECUTE') as signed_in_admin_check,
   has_function_privilege('authenticated','public.is_seller(uuid)','EXECUTE') as signed_in_seller_check`)
 assert.deepEqual(roleHelperAccess,{
  anonymous_admin_check:false,
  anonymous_seller_check:false,
  signed_in_admin_check:true,
  signed_in_seller_check:true,
 })
 const ids=['00000000-0000-4000-8000-000000000001','00000000-0000-4000-8000-000000000002']
 for(const id of ids){
  const email=id+'@example.com'
  await db.query('insert into auth.users(id,email,email_confirmed_at) values($1,$2,now())',[id,email])
  await db.query("insert into seller_applications(id,user_id,name,email,phone,location,varieties,capacity,season) values($1,$1,'Farm',$2,'9000000000','India','Kesar','50 kg','May')",[id,email])
  await db.query("insert into sellers(id,user_id,application_id,name,location) values($1,$1,$1,'Farm','India')",[id])
  await db.query("insert into roles values($1,'seller') on conflict do nothing",[id])
 }
 await db.exec("grant select on all tables in schema public to authenticated; set role authenticated")
 await db.query("select set_config('request.jwt.claim.sub',$1,false)",[ids[0]])
 assert.deepEqual((await db.query('select user_id from sellers')).rows,[{user_id:ids[0]}])
 assert.deepEqual((await db.query('select id from profiles')).rows,[{id:ids[0]}])
 assert.equal((await db.query('select is_admin() as admin')).rows[0].admin,false)
 await assert.rejects(db.query('select operations_overview()'))
 console.log('Development seed, seller isolation and administrator restriction passed.')

 await db.exec('reset role')
 await db.query("insert into public.roles values($1,'admin')",[ids[0]])
 await db.exec('set role authenticated')
 const productId='a1000000-0000-4000-8000-000000000001'
 await db.query('select public.create_variant_with_stock($1,$2,$3,$4,$5)',[productId,'Sale test pack',550,45000,50000])
 const {rows:[salePack]}=await db.query(`select v.id, v.price_paise, v.regular_price_paise, i.stock
  from public.product_variants v join public.inventory i on i.variant_id=v.id
  where v.product_id=$1 and v.label='Sale test pack'`,[productId])
 assert.equal(salePack.price_paise,45000)
 assert.equal(salePack.regular_price_paise,50000)
 assert.equal(salePack.stock,0)
 await assert.rejects(db.query('update public.product_variants set regular_price_paise=45000 where id=$1',[salePack.id]),/product_variants_regular_price_above_sale/)
 await db.query('update public.product_variants set regular_price_paise=null where id=$1',[salePack.id])
 console.log('Sale pricing, stock creation and the database price constraint passed.')

 await db.exec('reset role')
 const adminId='00000000-0000-4000-8000-000000000003'
 await db.query('insert into auth.users(id,email) values($1,$2)',[adminId,'staff@example.com'])
 assert.deepEqual((await db.query('select role from public.roles where user_id=$1',[adminId])).rows,[{role:'customer'}])
 await db.query("update public.roles set role='admin' where user_id=$1",[adminId])
 await db.query('update auth.users set email_confirmed_at=now() where id=$1',[adminId])
 assert.deepEqual((await db.query('select role from public.roles where user_id=$1',[adminId])).rows,[{role:'admin'}])
 console.log('Auth profile updates preserve the assigned admin-only role.')
} catch(e){console.error(e.message);process.exitCode=1} finally{await db.close()}
