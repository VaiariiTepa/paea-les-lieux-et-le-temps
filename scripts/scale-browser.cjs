/* Browser recipe for an isolated synthetic rehearsal. Never point this at a public site. */
'use strict';
const assert=require('node:assert/strict');
const fs=require('node:fs');
const base=new URL(process.env.PAEA_SCALE_URL||'http://127.0.0.1:4353/paea-les-lieux-et-le-temps/');
assert.ok(['127.0.0.1','localhost','[::1]'].includes(base.hostname),'Synthetic browser recipe is loopback only');
let playwright;
try {playwright=require('playwright')} catch {playwright=require('/opt/codex/cua_node/lib/node_modules/playwright')}
const chromium=process.env.CHROMIUM||(fs.existsSync('/tmp/chromium')?'/tmp/chromium':undefined);
const load=(page,route)=>page.goto(new URL(route,base).href,{waitUntil:'domcontentloaded'});
const visible=(loc)=>loc.filter({visible:true});
const settle=async page=>{await page.waitForFunction(()=>document.querySelector('#search-results')?.getAttribute('aria-busy')==='false')};
(async()=>{
 const browser=await playwright.chromium.launch(chromium?{executablePath:chromium}:{});
 const failures=[]; const out={};
 try{
 const ctx=await browser.newContext({viewport:{width:320,height:568},isMobile:true,hasTouch:true,reducedMotion:'reduce'});
 const p=await ctx.newPage();p.on('pageerror',e=>failures.push(e.message));
 const client=await ctx.newCDPSession(p);
 if(process.env.PAEA_LATENCY_MS){
  await client.send('Network.enable');
  await client.send('Network.emulateNetworkConditions',{offline:false,latency:Number(process.env.PAEA_LATENCY_MS),downloadThroughput:187500,uploadThroughput:93750});
  await client.send('Emulation.setCPUThrottlingRate',{rate:4});
 }
 let t=performance.now();await load(p,'explorer/');
 await p.getByRole('button',{name:'Liste',exact:true}).waitFor();
 let links=visible(p.locator('#paea-zone-list [data-picker]'));
 const firstDistrict=links.first();await firstDistrict.waitFor();
 const district=await firstDistrict.getAttribute('data-picker');
 await firstDistrict.click();
 const region=p.locator('[data-district="'+district+'"]');
 const all=await region.locator('[data-story-card]').count();
 const cards=visible(region.locator('[data-story-card]'));
 assert.ok(all>12,'Benchmark district must exceed one page');
 assert.equal(await cards.count(),12);
 out.quartier={firstVisible:12,available:all,ms:Math.round(performance.now()-t)};
 await region.locator('[data-window-more]').click();
 assert.equal(await cards.count(),24);
 assert.equal(await p.evaluate(()=>document.activeElement.id),await cards.nth(12).locator('h3 a').getAttribute('id'));
 const exact=await cards.nth(13).locator('h3 a').evaluate(a=>a.href);
 await cards.nth(13).locator('h3 a').click();
 await p.waitForURL(exact);
 await p.locator('#back-atlas').click();
 await p.waitForURL(/explorer/);
 await p.waitForFunction(h=>document.activeElement?.href===h,exact);
 assert.equal(await cards.count(),24,'return restores expanded count');
 out.quartier.backRestored=24;
 await load(p,'recherche/');
 assert.equal(await p.locator('#search-results [data-id]').count(),400,'wrong workload');
 const testSearch=async(term)=>{
  const field=p.locator('#q');await field.fill(term);
  t=performance.now();await field.press('Enter');await settle(p);
  return {term,ms:Math.round(performance.now()-t),hits:await visible(p.locator('#search-results [data-id]')).count()};
 };
 out.cold=await testSearch('quatramanuverre');
 assert.equal(out.cold.hits,1);
 const id=await visible(p.locator('#search-results [data-id]')).first().getAttribute('data-id');
 assert.equal(id,'fiche-synthetique-317');
 out.warm=await testSearch('quatramanuverre');
 assert.equal(out.warm.hits,1);
 out.broad=await testSearch('reperecollectifsynthese');
 assert.ok(out.broad.hits>0&&out.broad.hits<=50);
 const more=p.locator('#more-body-results');out.broad.more=await more.isVisible();
 const n=await browser.newContext({javaScriptEnabled:false,viewport:{width:320,height:568}});
 const np=await n.newPage();await load(np,'recherche/');
 assert.equal(await visible(np.locator('#search-results [data-id]')).count(),400);
 out.withoutJS=400;
 assert.deepEqual(failures,[]);
 console.log(JSON.stringify(out,null,2));
 }finally{await browser.close()}
})().catch(x=>{console.error(x);process.exitCode=1});
