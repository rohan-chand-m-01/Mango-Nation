import test from 'node:test'
import assert from 'node:assert/strict'
import {mkdtempSync} from 'node:fs'
import {tmpdir} from 'node:os'
import {join} from 'node:path'
import {randomUUID} from 'node:crypto'
import {createDemo,demoReceipt,sandboxSold} from '../src/lib/commerce/sandbox'
import {defaultDelivery} from '../src/lib/commerce/pricing'
import type {OrderRequest} from '../src/lib/commerce/validation'
test('sandbox orders are atomic, idempotent and private',()=>{
 process.env.SANDBOX_DATA_DIR=mkdtempSync(join(tmpdir(),'mango-order-'))
 const variantId=randomUUID(),item={variantId,productSlug:'kesar',name:'Kesar',weight:'1 kg',price:450,image:'/images/kesar.webp',quantity:1,available:1}
 const request:OrderRequest={requestId:randomUUID(),accessKey:randomUUID(),lines:[{variantId,quantity:1}],coupon:'',delivery:'standard',method:'sandbox',expectedTotal:53000,address:{name:'Test buyer',email:'test@example.com',phone:'9000000000',address:'Example street',city:'Mumbai',locality:'',state:'Maharashtra',pin:'400001'}}
 const quote={lines:[item],settings:defaultDelivery,mode:'sandbox' as const,subtotalPaise:45000,shippingPaise:8000,discountPaise:0,totalPaise:53000}
 const stock=new Map([[variantId,1]])
 assert.throws(()=>createDemo({...request,simulateDecline:true},null,quote,stock))
 assert.equal(sandboxSold(variantId),0)
 const receipt=createDemo(request,null,quote,stock)
 assert.equal(createDemo(request,null,quote,stock).id,receipt.id)
 assert.equal(sandboxSold(variantId),1)
 assert.equal(demoReceipt(receipt.id,'wrong-key',null),null)
 assert.equal(demoReceipt(receipt.id,request.accessKey,null)?.total_paise,53000)
 assert.throws(()=>createDemo({...request,requestId:randomUUID()},null,quote,stock))
})
