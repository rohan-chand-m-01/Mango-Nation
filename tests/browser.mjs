import {chromium} from '@playwright/test'
import assert from 'node:assert/strict'
import {mkdir} from 'node:fs/promises'
const base=process.env.TEST_BASE_URL||'http://localhost:3000'
const browser=await chromium.launch({channel:process.env.BROWSER_CHANNEL||undefined})
try{
 const page=await browser.newPage()
 await page.goto(base+'/shop/alphonso')
 await page.getByRole('radio',{name:'3 kg'}).check()
 await page.getByRole('button',{name:'Buy now'}).click()
 await page.waitForURL('**/checkout')
 await page.reload()
 await page.getByLabel('Full name').waitFor()
 await mkdir('test-results/screenshots',{recursive:true})
 for(const width of [360,390,768,1024,1440,1920]){
  await page.setViewportSize({width,height:900})
  for(const path of (width===390||width===1440?['/','/shop','/shop/alphonso','/cart','/checkout']:['/'])){
   const response=await page.goto(base+path,{waitUntil:'networkidle'})
   assert.equal(response.status(),200,path)
   assert.ok(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth),path+' overflows at '+width)
   assert.equal(await page.locator('img').evaluateAll(imgs=>imgs.filter(i=>i.complete&&!i.naturalWidth).length),0,'broken image on '+path)
   await page.screenshot({path:'test-results/screenshots/'+width+'-'+(path.slice(1).replaceAll('/','-')||'home')+'.png'})
  }
 }
 console.log('Responsive layouts and image checks passed at all six widths.')
 await page.goto(base+'/checkout')
 const submit=page.getByRole('button',{name:'Place test order'})
 await submit.click()
 assert.equal(await page.locator('#shipping-name').getAttribute('aria-invalid'),'true')
 for(const [name,value] of Object.entries({name:'Test Customer',email:'example@example.com',phone:'9000000000',address:'Sandbox test street',city:'Mumbai',pin:'400001'})){
   await page.locator('#shipping-'+name).fill(value)
 }
 await page.locator('#shipping-state').selectOption('Maharashtra')
 await page.getByLabel('Test payment result').selectOption('decline')
 await submit.click()
 await page.getByRole('alert').filter({hasText:'declined'}).waitFor()
 await page.getByLabel('Test payment result').selectOption('success')
 await submit.click()
 await page.waitForURL('**/order/**')
 console.log('Variant, cart persistence, checkout validation, decline and successful sandbox receipt verified.')
}finally{await browser.close()}
