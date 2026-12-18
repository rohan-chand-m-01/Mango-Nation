import test from 'node:test';
import assert from 'node:assert/strict';
import { developmentProducts as products } from '../src/lib/catalog/seed.ts';
import { defaultFilter, filterCatalog, firstVariant, money, recommend } from '../src/lib/catalog/query.ts';

test('catalog references unique variants and prices every pack in integer paise', () => {
  const variants = products.flatMap((p) => p.variants);
  assert.equal(products.length,8);
  assert.equal(new Set(variants.map((v) => v.id)).size,variants.length);
  for (const v of variants) assert.ok(Number.isInteger(v.pricePaise) && v.pricePaise>0);
  assert.equal(money(85000),'₹850');
});
test('search recognises local names and terms from different product fields', () => {
  assert.deepEqual(filterCatalog(products,{...defaultFilter,q:'HAPUS ratnagiri'}).map((p) => p.slug),['alphonso']);
  assert.equal(filterCatalog(products,{...defaultFilter,q:'missing variety'}).length,0);
  assert.equal(filterCatalog(products,{...defaultFilter,variety:'kesar'})[0].name,'Kesar');
});
test('all price, weight and stock conditions must match the same pack', () => {
  const [product] = products;
  const mixed = {...product, variants:[{...product.variants[0],stock:8},{...product.variants[1],stock:0}]};
  assert.equal(filterCatalog([mixed],{...defaultFilter,weight:'3000',available:true}).length,0);
  assert.equal(filterCatalog([mixed],{...defaultFilter,weight:'3000',maxPrice:'1000'}).length,0);
  assert.equal(filterCatalog([mixed],{...defaultFilter,weight:'1000',available:true,maxPrice:'900'}).length,1);
});
test('price sort and default variant are deterministic and retain original data', () => {
  const sorted = filterCatalog(products,{...defaultFilter,sort:'price-asc'});
  assert.equal(sorted[0].slug,'totapuri');
  assert.equal(products[0].slug,'alphonso');
  const p = products[0];
  assert.equal(firstVariant({...p, variants:[{...p.variants[0],stock:0},p.variants[1]]})?.id,p.variants[1].id);
});
test('taste finder compares all five attributes and excludes unavailable varieties', () => {
  const preferences = { sweetness:2,tanginess:5,fiber:'Light fibre',texture:'Firm',use:'Pickles' } as const;
  assert.equal(recommend(products,preferences)[0].slug,'totapuri');
  const noTotapuri = products.map((p) => p.slug==='totapuri' ? {...p,variants:p.variants.map((v) => ({...v,stock:0}))} : p);
  assert.ok(recommend(noTotapuri,preferences).every((p) => p.slug !== 'totapuri'));
});
