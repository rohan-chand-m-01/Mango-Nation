import test from 'node:test'
import assert from 'node:assert/strict'
import {canAccess,isAdminOnly} from '../src/lib/operations/access'
import {linesSchema,pinSchema,addressSchema} from '../src/lib/commerce/validation'
import {totals,defaultDelivery,canDeliver} from '../src/lib/commerce/pricing'
const item={variantId:'e0000000-0000-4000-8000-000000000001',productSlug:'alphonso',name:'Alphonso',price:650,quantity:2,available:3,image:'/images/alphonso.webp',weight:'1 kg'}
test('totals use paise and apply shipping after discount',()=>{assert.deepEqual(totals([item],defaultDelivery,'standard',10),{subtotalPaise:130000,discountPaise:13000,shippingPaise:8000,totalPaise:125000});assert.throws(()=>totals([{...item,quantity:4}],defaultDelivery,'standard',0))})
test('invalid and duplicate cart lines are rejected',()=>{assert.equal(linesSchema.safeParse([item,item]).success,false);assert.equal(linesSchema.safeParse([{...item,quantity:0}]).success,false)})
test('delivery validates Indian PIN and configured coverage',()=>{assert.equal(pinSchema.safeParse('012345').success,false);assert.equal(canDeliver('400001',{...defaultDelivery,pinPrefixes:['40']}),true);assert.equal(canDeliver('560001',{...defaultDelivery,pinPrefixes:['40']}),false);assert.equal(addressSchema.safeParse({}).success,false)})
test('anonymous users and customer accounts cannot open operational dashboards',()=>{assert.equal(canAccess('admin',null),false);assert.equal(canAccess('admin',['customer']),false);assert.equal(canAccess('seller',['customer']),false);assert.equal(canAccess('seller',['seller']),true)})

test('admin-only sessions are restricted to the admin workspace', () => {
  assert.equal(isAdminOnly(['admin']), true);
  assert.equal(canAccess('admin', ['admin']), true);
  assert.equal(canAccess('account', ['admin']), false);
  assert.equal(canAccess('seller', ['admin']), false);
  assert.equal(isAdminOnly(null), false);
  assert.equal(isAdminOnly(['customer']), false);
  assert.equal(isAdminOnly(['admin', 'customer']), false);
  assert.equal(canAccess('account', ['admin', 'customer']), true);
});
