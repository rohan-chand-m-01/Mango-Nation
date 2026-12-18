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
 await db.exec("set role authenticated")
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

 const checkoutPack='a3000000-0000-4000-8000-000000000002'
 const reservationArgs=[
  '00000000-0000-4000-8000-000000000010','access hash','checkout fingerprint',
  JSON.stringify({email:'shopper@example.com',pin:'600001'}),
  JSON.stringify([{variantId:checkoutPack,quantity:1}]),
 ]
 const reserve=()=>db.query(`select public.reserve_commerce_order(
  $1,$2,$3,null,$4,$5,'standard','razorpay','',76000) as order_id`,reservationArgs)
 await assert.rejects(reserve(),/pin_unavailable/)
 await db.exec("set role anon")
 await assert.rejects(db.query('select * from public.delivery_coverage'),/permission denied/)
 await db.exec('reset role; set role authenticated')
 await db.query("select set_config('request.jwt.claim.sub',$1,false)",[ids[1]])
 assert.equal((await db.query('select * from public.delivery_coverage')).rows.length,0)
 await assert.rejects(db.query("insert into public.delivery_coverage(pin,delivery,min_days,max_days) values('600001','standard',2,4)"),/row-level security/)
 await db.query("select set_config('request.jwt.claim.sub',$1,false)",[adminId])
 await assert.rejects(db.query("insert into public.delivery_coverage(pin,delivery,min_days,max_days) values('600001','standard',4,2)"),/delivery_coverage_window/)
 await db.query("insert into public.delivery_coverage(pin,delivery,min_days,max_days) values('600001','standard',2,4)")
 await db.exec('reset role')
 const {rows:[reservation]}=await reserve()
 const windowFor=async id=>(await db.query('select delivery_min_days,delivery_max_days from public.orders where id=$1',[id])).rows[0]
 assert.deepEqual(await windowFor(reservation.order_id),{delivery_min_days:2,delivery_max_days:4})
 await db.query("update public.orders set provider_order_id='order_test' where id=$1",[reservation.order_id])
 const event=(id,type,payment,amount,refund=null,status=null)=>db.query(
  "select public.apply_razorpay_webhook($1,$2,'order_test',$3,$4,$5,$6) as applied",
  [id,type,payment,amount,refund,status],
 )
 const orderStatus=async()=>(await db.query('select status from public.orders where id=$1',[reservation.order_id])).rows[0].status
 await event('event_failed','payment.failed','pay_declined',76000)
 assert.equal(await orderStatus(),'awaiting_payment')
 assert.deepEqual((await reserve()).rows,[reservation])
 await event('event_captured','payment.captured','pay_paid',76000)
 assert.equal((await event('event_captured','payment.captured','pay_paid',76000)).rows[0].applied,false)
 await event('event_paid','order.paid','pay_paid',76000)
 assert.equal(await orderStatus(),'confirmed')
 assert.equal((await db.query('select count(*)::int as count from public.payments where order_id=$1',[reservation.order_id])).rows[0].count,1)

 await event('event_partial','refund.processed','pay_paid',10000,'rfnd_partial','processed')
 await event('event_partial_created','refund.created','pay_paid',10000,'rfnd_partial','pending')
 assert.equal((await db.query("select status from public.refunds where provider_refund_id='rfnd_partial'")).rows[0].status,'processed')
 await assert.rejects(event('event_excess','refund.processed','pay_paid',67000,'rfnd_excess','processed'),/refund_amount_mismatch/)
 assert.equal((await db.query("select count(*)::int as count from public.razorpay_webhook_events where event_id='event_excess'")).rows[0].count,0)
 await event('event_balance','refund.processed','pay_paid',66000,'rfnd_balance','processed')
 assert.equal(await orderStatus(),'cancelled')
 assert.equal((await db.query("select status from public.payments where provider_payment_id='pay_paid'")).rows[0].status,'refunded')
 console.log('Decline, retry, webhook deduplication and out-of-order refund handling passed.')

 const {rows:[shipmentOrder]}=await db.query(`select public.reserve_commerce_order(
   '00000000-0000-4000-8000-000000000011','shipping key','fingerprint',$1,$2,$3,'standard','razorpay','',76000) as id`,
 [ids[1],reservationArgs[3],reservationArgs[4]])
 await db.query("update public.delivery_coverage set max_days=5 where pin='600001'")
 assert.deepEqual(await windowFor(shipmentOrder.id),{delivery_min_days:2,delivery_max_days:4})
 await db.query("update public.orders set provider_order_id='order_shipment' where id=$1",[shipmentOrder.id])
 await db.exec('set role authenticated')
 const mark=(status,carrier='',tracking='')=>db.query('select public.update_fulfilment($1,$2,$3,$4)',[shipmentOrder.id,status,carrier,tracking])
 await assert.rejects(mark('packed'),/Unsupported transition/)
 await db.exec("reset role; select public.capture_commerce_payment('order_shipment','pay_shipment',76000); set role authenticated")
 await mark('packed')
 await assert.rejects(mark('shipped','Courier','  '),/tracking_required/)
 await mark('shipped','Courier','TEST-0001')
 await assert.rejects(mark('shipped','Courier','TEST-0001'),/Unsupported transition/)
 await mark('delivered')
 await db.query("select set_config('request.jwt.claim.sub',$1,false)",[ids[1]])
 const timeline=()=>db.query("select status, carrier, tracking_number from public.shipments where order_id=$1 order by created_at",[shipmentOrder.id])
 assert.deepEqual((await timeline()).rows,[
  {status:'packed',carrier:null,tracking_number:null},
  {status:'shipped',carrier:'Courier',tracking_number:'TEST-0001'},
  {status:'delivered',carrier:null,tracking_number:null},
 ])
 await db.exec('reset role')
 const outsiderId='00000000-0000-4000-8000-000000000004'
 await db.query("insert into auth.users(id,email) values($1,'outsider@example.com')",[outsiderId])
 await db.exec('set role authenticated')
 await db.query("select set_config('request.jwt.claim.sub',$1,false)",[outsiderId])
 assert.equal((await timeline()).rows.length,0)
 await assert.rejects(mark('delivered'),/Forbidden/)
 console.log('Exact PIN enforcement, delivery window snapshot, and role-scoped shipment tracking passed.')

 const report=(from,to)=>db.query("select public.website_analytics($1::date,$2::date) as report",[from,to]).then(r=>r.rows[0].report)
 await assert.rejects(report('2026-01-01','2026-01-01'),/permission denied/)
 await assert.rejects(db.query('select * from public.website_events'),/permission denied/)
 await db.exec('reset role; set role service_role')
 const {rows:[{today}]}=await db.query("select (now() at time zone 'Asia/Kolkata')::date::text as today")
 const visit='00000000-0000-4000-8000-000000000021'
 const otherVisit='00000000-0000-4000-8000-000000000022'
 const record=(number,kind,visitor=visit)=>db.query('select public.record_website_event($1,$2,$3)',[
  '00000000-0000-4000-8000-0000000000'+number,visitor,kind,
 ])
 await record(31,'page_view')
 await record(31,'page_view')
 await record(32,'product_view')
 await record(33,'cart_add')
 await record(34,'checkout_start')
 await record(35,'checkout_start')
 await record(36,'page_view',otherVisit)
 const measured=(visitor)=>db.query(`select public.reserve_measured_order(
  '00000000-0000-4000-8000-000000000023','measured key','measured fingerprint',null,$1,$2,'standard','razorpay','',76000,$3) as id`,
 [reservationArgs[3],reservationArgs[4],visitor]).then(r=>r.rows[0])
 const measuredOrder=await measured(visit)
 assert.deepEqual(await measured(otherVisit),measuredOrder)
 assert.equal((await db.query('select analytics_visit_id from public.orders where id=$1',[measuredOrder.id])).rows[0].analytics_visit_id,visit)
 const pendingReport=await report(today,today)
 assert.deepEqual(pendingReport,{
  pageViews:3,visits:2,productViews:1,cartAdds:1,checkoutStarts:1,paidOrders:2,convertedVisits:0,
  days:[{day:today,pageViews:3,visits:2,paidOrders:2}],
 })
 await db.query("update public.orders set provider_order_id='order_measured' where id=$1",[measuredOrder.id])
 await db.query("select public.capture_commerce_payment('order_measured','pay_analytics',76000)")
 const captured=await report(today,today)
 assert.equal(captured.paidOrders,3)
 assert.equal(captured.convertedVisits,1)
 assert.deepEqual(captured.days,[{day:today,pageViews:3,visits:2,paidOrders:3}])
 await db.exec('reset role')
 await db.query("update public.website_events set created_at='2026-11-21T18:30:00Z' where visit_id=$1",[otherVisit])
 assert.equal((await report('2026-11-21','2026-11-21')).visits,0)
 assert.equal((await report('2026-11-22','2026-11-22')).visits,1)
 await assert.rejects(report('2026-01-01','2026-05-01'),/Invalid analytics range/)
 console.log('Analytics access, event deduplication, India date boundaries and capture-based conversion passed.')
} catch(e){console.error(e.message);process.exitCode=1} finally{await db.close()}
