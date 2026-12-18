/* Browser acceptance tests for a built static preview. No real archives or production data required. */
'use strict';
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const {isDeepStrictEqual} = require('node:util');

const browserUrl = process.env.PAEA_URL || 'http://127.0.0.1:4321/paea-les-lieux-et-le-temps/';
const base = new URL(browserUrl.endsWith('/') ? browserUrl : browserUrl + '/');
const output = process.env.PAEA_SCREENSHOT_DIR;
const timeout = 5000;
const shot = async (page, name) => {
  if (output) await page.screenshot({path:path.join(output,name+'.png'),animations:'disabled',fullPage:true});
};
const step = (label) => console.log('OK · ' + label);
const route = (key = '') => new URL(key,base).href;
const checkHeading = async page => {
  const h1 = page.locator('main h1');
  await h1.first().waitFor({state:'visible',timeout});
  assert.equal(await h1.count(),1,'One visible hierarchy H1 per route');
};
const visit = async (page,key='') => {
  const response = await page.goto(route(key),{waitUntil:'load'});
  assert.ok(response?.ok(), 'Static route must resolve: '+route(key));
  await checkHeading(page);
};
const bodyNoOverflow = async page => {
  const overflow = await page.evaluate(()=>({
    width: document.documentElement.clientWidth,
    scroll: Math.max(document.documentElement.scrollWidth,document.body.scrollWidth)
  }));
  assert.ok(overflow.scroll <= overflow.width + 1,'Horizontal overflow: '+JSON.stringify(overflow));
};
const poll = async (condition,label,max=timeout) => {
  const t = Date.now()+max;
  while (Date.now()<t) {
    if (await condition()) return;
    await new Promise(r=>setTimeout(r,75));
  }
  assert.fail(label);
};
async function loadBrowser(){
  let playwright;
  try { playwright = require('playwright'); }
  catch (error) {
    const local = '/opt/codex/cua_node/lib/node_modules/playwright';
    if (!fs.existsSync(local)) throw error;
    playwright = require(local);
  }
  let chromium = process.env.CHROMIUM;
  if (!chromium && fs.existsSync('/tmp/chromium')) chromium = '/tmp/chromium';
  if (!chromium) {
    const sharedBrowser = path.resolve(__dirname,'../../prix-pilote-runtime/browser-package/node_modules/@sparticuz/chromium/build/index.js');
    if (fs.existsSync(sharedBrowser)) chromium = await require(sharedBrowser).default.executablePath();
  }
  return playwright.chromium.launch(chromium?{executablePath:chromium}:{});
}
async function toggleSignature(button) {
  return button.evaluate(el=>({
    pressed:el.getAttribute('aria-pressed'),
    effective:document.documentElement.getAttribute('data-theme')||document.body.getAttribute('data-theme')||(matchMedia('(prefers-color-scheme: dark)').matches?'dark':'light'),
    bg:getComputedStyle(document.body).backgroundColor,
  }));
}
async function verifyInitialBudget(page) {
  const sizes = await page.evaluate(()=>{
    const resources = performance.getEntriesByType('resource');
    const navigation = performance.getEntriesByType('navigation')[0];
    return {
      page: (navigation?.encodedBodySize || 0) + resources.reduce((a,r)=>a+(r.encodedBodySize||0),0),
      script: resources.filter(r=>/\.m?js(\?|$)/.test(r.name)).reduce((a,r)=>a+(r.encodedBodySize||0),0)
    };
  });
  assert.ok(sizes.page>0,'The browser must measure the initial document');
  assert.ok(sizes.page<=600_000,'Initial page exceeded 600 KB: '+sizes.page);
  assert.ok(sizes.script<=100_000,'Initial JavaScript exceeded 100 KB: '+sizes.script);
  step('Charge initiale : '+sizes.page+' octets, dont '+sizes.script+' de JavaScript externe');
}
async function verifyThemes(page) {
  const toggle = page.locator('#theme-toggle');
  await toggle.waitFor({state:'visible',timeout});
  const initial = await toggleSignature(toggle);
  await toggle.focus();
  await page.keyboard.press('Space');
  await poll(async()=> !isDeepStrictEqual(initial,await toggleSignature(toggle)),'Theme did not change via keyboard');
  await page.evaluate(()=>Promise.allSettled(document.getAnimations().filter(a=>a.effect.getTiming().iterations!==Infinity).map(a=>a.finished)));
  const second = await toggleSignature(toggle);
  await page.reload({waitUntil:'load'});
  await poll(async()=>isDeepStrictEqual(second,await toggleSignature(toggle)),'Theme preference lost on reload');
  await shot(page,'Paea-nuit');
  await toggle.click();
  await poll(async()=>isDeepStrictEqual(initial,await toggleSignature(toggle)),'Unable to restore initial theme');
  step('Mode jour/nuit, clavier, persistance');
}
async function verifyMotion(page) {
  assert.equal(await page.evaluate(()=>matchMedia('(prefers-reduced-motion: reduce)').matches),true);
  assert.equal(await page.evaluate(()=>document.getAnimations().filter(a=>a.playState==='running'&&a.effect.getTiming().iterations===Infinity).length),0,'No infinite motion permitted in reduced-motion mode');
  step('Préférence mouvement réduit, pas d’animation en boucle');
}
async function verifyExplorer(page) {
  await visit(page,'explorer/');
  const featured = page.locator('[data-zone="tiapa"]').filter({visible:true}).first();
  await featured.waitFor({state:'visible',timeout});
  assert.equal(await featured.evaluate(el=>el.matches('button,a,input,[tabindex]')||!!el.querySelector('a,button,input,[tabindex]')),true,'Quartier affordance is keyboard-native or contains one');
  const activator = (await featured.evaluate(el=>el.matches('button,a,input,[tabindex]')))? featured : featured.locator('a,button,input,[tabindex]').first();
  await activator.focus();
  await page.keyboard.press('Enter');
  await checkHeading(page);
  assert.equal(new URL(page.url()).origin,base.origin,'Quartier routes within preview');
  const list = page.locator('main a[href*="/recits/"]').filter({visible:true});
  const link = list.first();
  await link.waitFor({state:'visible',timeout});
  const story = await link.evaluate(a=>a.href);
  const previous = page.url();
  await shot(page,'Paea-carte');
  await link.focus();
  await page.keyboard.press('Enter');
  await page.waitForURL(story);
  await checkHeading(page);
  const proof = page.locator('#preuves');
  await proof.waitFor({state:'visible',timeout});
  const details = await proof.evaluate(el=>el.matches('details')) ? proof : proof.locator('details').first();
  await details.waitFor({state:'visible',timeout});
  const summary = details.locator('summary');
  assert.equal(await summary.count(),1,'Every details element has a summary');
  if (!await details.evaluate(el=>el.open)) {
    await summary.focus();
    await page.keyboard.press('Enter');
  }
  assert.equal(await details.evaluate(el=>el.open),true,'References open by keyboard');
  assert.match((await proof.textContent()).trim(),/preuve|source|référence|démo|exemple/i);
  await shot(page,'Paea-recit');
  await page.goBack({waitUntil:'load'});
  assert.equal(page.url(),previous,'Return preserves the quartier/history state');
  await poll(()=>page.evaluate(u=>document.activeElement?.href===u||!!document.activeElement?.closest('a')&&document.activeElement.closest('a').href===u,story),'Focus did not return to opened story');
  const sourceTab = await page.context().newPage();
  try {
    await sourceTab.goto(story+'#preuve-0',{waitUntil:'load'});
    const directProof = sourceTab.locator('#preuve-0');
    await directProof.waitFor({state:'attached',timeout});
    await poll(()=>directProof.evaluate(el=>el.closest('details')?.open===true),'A direct permalink should open the referenced disclosure');
  } finally { await sourceTab.close(); }
  step('Tiapa → récit → références → retour au bon état et lien ; preuve partageable');
  return story;
}
async function verifySearch(page) {
  await visit(page,'recherche/');
  const input = page.locator('#q');
  const results = page.locator('#search-results');
  const resultsLinks = results.locator('a[href*="/recits/"]').filter({visible:true});
  await input.waitFor({state:'visible',timeout});
  const submit = async (value) => {
    await input.fill(value);
    await input.press('Enter');
    await input.waitFor({state:'visible',timeout});
  };
  const contents = () => resultsLinks.evaluateAll(links=>links.map(x=>x.href).sort());
  const all = await resultsLinks.count();
  assert.ok(all>2,'The no-query view offers the full fallback list');
  const tiapa = [route('recits/le-bruit-des-trucks/'),route('recits/un-cahier-sur-le-chemin/')].sort();
  await submit('tiapa');
  await poll(async()=>isDeepStrictEqual(await contents(),tiapa),'Expected the two Tiapa demo cards after searching');
  await submit('xxxx-introuvable-zzzz');
  await poll(async()=>await resultsLinks.count()===0,'Search results did not go empty');
  const empty = page.locator('#search-empty');
  await empty.waitFor({state:'visible',timeout});
  assert.match(await empty.textContent(),/aucun|rien|0\s+résultat|introuvable|pas de résultat/i,'Readable empty-search fallback');
  await submit('tíapa');
  await poll(async()=>isDeepStrictEqual(await contents(),tiapa),'Accent-insensitive search differs from the unaccented query');
  await submit('maraa');
  await poll(async()=>isDeepStrictEqual(await contents(),[route('recits/le-nom-sur-la-carte/')]),'Search for Maraʻa without the apostrophe does not resolve');
  await page.getByRole('button',{name:'Effacer les filtres'}).click();
  await poll(async()=>await resultsLinks.count()===all,'Reset does not restore the full browse list');
  assert.equal(await input.inputValue(),'','Reset should clear the search text');
  await submit('tíapa');
  await poll(async()=>isDeepStrictEqual(await contents(),tiapa),'Expected Tiapa results again');
  const first=resultsLinks.first();
  const savedUrl=page.url(), storyUrl=await first.evaluate(el=>el.href);
  await first.click();
  await page.waitForURL(storyUrl);
  const contextualBack=page.getByRole('link',{name:'Retour : la recherche'});
  await contextualBack.waitFor({state:'visible'});
  await contextualBack.click();
  await page.waitForURL(savedUrl);
  await poll(()=>page.evaluate(u=>document.activeElement?.href===u,storyUrl),'Focus was not restored to the search result');
  step('Recherche, accents, résultats vides, réinitialisation et retour au résultat exact');
}
(async () => {
  if (output) fs.mkdirSync(output,{recursive:true});
  const browser = await loadBrowser();
  const errors = [];
  const requestFailures = [];
  const thirdParties = [];
  const watch = p => {
    p.on('pageerror',e=>errors.push(e.message));
    p.on('request',req=>{
      const u = new URL(req.url());
      if (['http:','https:'].includes(u.protocol) && u.origin !== base.origin) thirdParties.push(u.origin);
    });
    p.on('response',res=>{
      if (res.status() >= 400 && new URL(res.url()).origin === base.origin) requestFailures.push(res.status()+' '+res.url());
    });
  };
  try {
    const desktop = await browser.newContext({viewport:{width:1440,height:1050},reducedMotion:'reduce',colorScheme:'light'});
    const page = await desktop.newPage();
    watch(page);
    await visit(page);
    await verifyInitialBudget(page);
    await verifyMotion(page);
    await verifyThemes(page);
    await shot(page,'Paea-atelier');
    const story = await verifyExplorer(page);
    await verifySearch(page);
    const mobile = await browser.newContext({viewport:{width:320,height:568},isMobile:true,hasTouch:true,reducedMotion:'reduce'});
    const m = await mobile.newPage();
    watch(m);
    for (const key of ['', 'explorer/', 'frise/', 'themes/', 'recherche/', 'methode/']) {
      await visit(m,key);
      await bodyNoOverflow(m);
      if(key===''){
        const cta=m.getByRole('link',{name:'Explorer les quartiers'});
        const bounds=await cta.boundingBox();
        assert.ok(bounds&&bounds.y+bounds.height<=568,'Mobile home action below first viewport');
        await shot(m,'Paea-accueil-mobile');
      }
      if(key==='recherche/'){
        const hit=m.locator('#search-results a').first();
        const bounds=await hit.boundingBox();
        assert.ok(bounds&&bounds.y+bounds.height<=568,'First search result below first mobile viewport: '+JSON.stringify(bounds));
      }
      if (key==='explorer/') {
        assert.equal(await m.locator('#paea-zone-list').isVisible(),true,'List should be the default on a small screen');
        assert.equal(await m.locator('#paea-zone-map').isVisible(),false,'Do not display repeated choices simultaneously');
        assert.equal(await m.locator('[data-story-card]').filter({visible:true}).count(),0,'Show a prompt, not all cards, before district selection');
        const district=m.locator('#paea-zone-list a').filter({hasText:'Tiapa'});
        const bounds=await district.boundingBox();
        assert.ok(bounds&&bounds.y+bounds.height<=568,'Tiapa choice should fit the first screen');
        await m.getByRole('button',{name:'Carte',exact:true}).click();
        assert.ok(await m.locator('#paea-zone-map').isVisible());
        await m.locator('[data-zone="tiapa"]').click();
        assert.equal(await m.locator('[data-story-card]').filter({visible:true}).count(),2);
        await shot(m,'Paea-mobile');
      }
    }
    await m.goto(story);
    await checkHeading(m);
    await bodyNoOverflow(m);
    step('Six écrans et récit sans débordement à 320 px ; premiers choix avant le défilement');
    const nojs = await browser.newContext({javaScriptEnabled:false,viewport:{width:390,height:850}});
    const nj = await nojs.newPage();
    await visit(nj,'explorer/');
    const listLinks = nj.locator('main a[href*="/recits/"], main a[href*="/quartiers/"], main a[href*="/explorer/?"]').filter({visible:true});
    await listLinks.first().waitFor({state:'visible',timeout});
    await nj.goto(story);
    await checkHeading(nj);
    await nj.locator('#preuves').waitFor({state:'visible',timeout});
    step('Navigation et accès aux sources sans JavaScript');
    assert.deepEqual(errors,[],'Uncaught JavaScript errors');
    assert.deepEqual(requestFailures,[],'No broken same-origin requests');
    assert.deepEqual(thirdParties,[],'No reliance on third-party network requests');
    console.log('OK · Aucun plantage JavaScript, fichier manquant ou appel à un tiers');
  } finally { await browser.close(); }
})().catch(error=>{console.error(error.stack||error);process.exitCode=1;});
