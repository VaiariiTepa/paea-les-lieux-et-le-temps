/* Browser acceptance test for paper-shape morphing. Pass PAEA_URL for a local built preview. */
'use strict';
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');

const configured = process.env.PAEA_URL || 'http://127.0.0.1:4321/paea-les-lieux-et-le-temps/';
const base = new URL(configured.endsWith('/') ? configured : configured + '/');
const route = p => new URL(p,base).href;
const timeout = 9000;
const log = s => console.log('OK · '+s);

async function browserStart() {
  let pw;
  try { pw = require('playwright'); }
  catch (error) {
    const cloud = '/opt/codex/cua_node/lib/node_modules/playwright';
    if (!fs.existsSync(cloud)) throw error;
    pw = require(cloud);
  }
  let executable = process.env.CHROMIUM;
  if (!executable && fs.existsSync('/tmp/chromium')) executable = '/tmp/chromium';
  if (!executable) {
    const shared = path.resolve(__dirname,'../../prix-pilote-runtime/browser-package/node_modules/@sparticuz/chromium/build/index.js');
    if (fs.existsSync(shared)) executable = await require(shared).default.executablePath();
  }
  return pw.chromium.launch(executable ? {executablePath:executable} : {});
}
const visit = async (page, key) => {
  const res = await page.goto(route(key));
  assert.ok(res?.ok(),'GET '+route(key));
  await page.locator('main h1').waitFor({state:'visible',timeout});
};
async function paperReady(page) {
  // Match a visual object only; it must never become a control or be announced as content.
  const stage = page.locator('.route-paper').filter({visible:true}).first();
  await stage.waitFor({state:'visible',timeout});
  const form = stage.locator('[data-paper-form]').first();
  assert.equal(await form.count(),1,'A dedicated paper silhouette is required');
  assert.equal(await form.evaluate(el=>el.closest('[aria-hidden="true"]')!==null),true,'The animation is decorative');
  assert.equal(await stage.evaluate(el=>el.matches('a,button,[tabindex="0"]') || !!el.querySelector('a,button,[tabindex="0"]')),false,'The decorative stage must not intercept keyboard navigation');
  return stage;
}
async function sampleAction(page, expected, action, reduced = false, previousState, stageSelector='.route-paper') {
  const token=Math.random().toString(36).slice(2);
  await page.waitForFunction(selector=>![...document.querySelectorAll(selector)].some(el=>el.hasAttribute('data-paper-animating')),stageSelector,{timeout});
  // Start sampling before triggering the browser action (not synthetic motion calls).
  const from = await page.evaluate(({token,stageSelector})=>{
    const snapshot = () => {
      const stage=[...document.querySelectorAll(stageSelector)].find(el=>el.getClientRects().length) || document.querySelector(stageSelector);
      const form=stage?.querySelector('[data-paper-form],[data-context-paper]');
      if(!stage||!form)return null;
      const owner=form.closest('[data-paper-state]') || stage.closest('[data-paper-state]') || document.querySelector('[data-paper-state]');
      const clip=getComputedStyle(form).clipPath;
      const svgPath=form.getAttribute('d') || form.querySelector('path')?.getAttribute('d') || '';
      const shape=clip&&clip!=='none'?clip:svgPath;
      const cssAnimations=[stage,form].flatMap(el=>el.getAnimations()).filter(a=>a.playState==='running'||a.pending).length;
      const animations=cssAnimations+Number(stage.hasAttribute('data-paper-animating'));
      return {state:owner?.getAttribute('data-paper-state')||'',shape,animations};
    };
    const first = snapshot();
    const record = {first,frames:[],states:[],raf:0,snapshot};
    globalThis.__paeaProbe ??= {};
    globalThis.__paeaProbe[token] = record;
    record.handler = event=>record.states.push(event.detail?.state);
    window.addEventListener('paea:morph',record.handler,true);
    const loop = () => {
      const current = snapshot();
      if (current && record.frames.length < 900) record.frames.push(current);
      record.raf = requestAnimationFrame(loop);
    };
    record.raf=requestAnimationFrame(loop);
    return first;
  },{token,stageSelector});
  assert.ok(from?.shape,'The initial silhouette must expose a clip-path or a path');
  if (previousState) assert.equal(from.state,previousState,'Initial paper state');
  await action();
  await page.waitForFunction(({token,expected})=>{
    const record=globalThis.__paeaProbe?.[token];
    return record?.states.includes(expected) && record.snapshot()?.state===expected;
  },{token,expected},{timeout});
  await page.waitForFunction(({token,expected,reduced})=>{
    const record=globalThis.__paeaProbe?.[token];
    const samples=record?.frames;
    if(!samples?.length||samples.length<5)return false;
    const recent=samples.slice(-5);
    if(!reduced&&recent[0].shape===record.first.shape)return false;
    return recent.every(s=>s.state===expected&&s.shape===recent[0].shape&&!s.animations);
  },{token,expected,reduced},{timeout});
  const {last,frames,states}=await page.evaluate(token=>{
    const record=globalThis.__paeaProbe[token];
    cancelAnimationFrame(record.raf);
    window.removeEventListener('paea:morph',record.handler,true);
    delete globalThis.__paeaProbe[token];
    return {last:record.snapshot(),states:record.states,frames:record.frames};
  },token);
  assert.ok(states.includes(expected),'No paper state event for '+expected);
  assert.ok(last?.shape, 'Final shape is empty');
  assert.equal(last.state,expected,'Unexpected final paper state');
  const intermediate=frames.filter(s=>s.shape!==from.shape&&s.shape!==last.shape);
  assert.notEqual(last.shape,from.shape,'Different states must change the silhouette');
  if(reduced){
    assert.equal(intermediate.length,0,'Reduced motion produced intermediate shape frames');
    assert.ok(frames.every(s=>!s.animations),'Reduced motion produced a running stage animation');
  }else{
    assert.notEqual(last.shape,from.shape,'Different views must change the silhouette, not just text, color or opacity');
    assert.ok(intermediate.length>=2,'The silhouette jumped rather than shape-morphing');
    assert.ok(new Set(intermediate.map(s=>s.shape)).size>=2,'There were no distinct interpolated shape frames');
  }
  return {from:from.shape,after:last.shape};
}
async function verifyMain(browser) {
  const ctx=await browser.newContext({reducedMotion:'no-preference',colorScheme:'light',viewport:{width:1280,height:900}});
  try {
    const page=await ctx.newPage();
    const errors=[];
    page.on('pageerror',e=>errors.push(e.message));
    await visit(page,'explorer/');
    await paperReady(page);
    const list=page.locator('button[data-view="list"]');
    const map=page.locator('button[data-view="map"]');
    assert.equal(await map.getAttribute('aria-pressed'),'true','Large-screen default is map mode');
    await list.focus();
    const changed=await sampleAction(page,'list',()=>page.keyboard.press('Enter'));
    assert.equal(await list.getAttribute('aria-pressed'),'true');
    assert.equal(await page.locator('#paea-zone-list').isVisible(),true);
    assert.equal(await page.locator('#paea-zone-map').isVisible(),false);
    await sampleAction(page,'map',()=>map.click(),false,'list');
    const repeated=await sampleAction(page,'list',()=>list.click(),false,'map');
    assert.equal(changed.after,repeated.after,'Returning to the list must land on its original shape');
    await sampleAction(page,'map',()=>map.click(),false,'list');
    log('Carte ↔ liste : vraies formes interpolées, clavier et contenu corrects');
    const tiapa=page.locator('[data-zone="tiapa"]').first();
    await tiapa.click();
    const story=page.locator('main a[href*="/recits/"]').filter({visible:true}).first();
    await story.waitFor({state:'visible',timeout});
    const original=page.url();
    const target=await story.evaluate(a=>a.href);
    await story.click();
    await page.waitForURL(target,{timeout});
    await page.locator('#preuves').waitFor({state:'visible',timeout});
    const details=page.locator('#preuves details').first();
    await sampleAction(page,'source',()=>page.locator('a[href="#preuves"]').first().click(),false,'recit');
    await details.locator('summary').click();
    assert.equal(await details.evaluate(el=>el.open),true);
    // The first Back removes the source hash; the second takes the user to the quartier.
    await page.goBack();
    await page.goBack();
    assert.equal(page.url(),original,'Ordinary back navigation preserves the explorer route');
    log('Navigation native, détail source et retour conservés');
    await visit(page,'recherche/');
    const q=page.locator('#q');
    await q.fill('tiapa');
    const accent = '#result-title [data-paper-host]';
    await sampleAction(page,'filtered',()=>q.press('Enter'),false,'recherche',accent);
    assert.equal(await page.locator('.route-paper').getAttribute('data-paper-state'),'filtered');
    await q.fill('zzzznotpresentdemotextzzzz');
    await sampleAction(page,'empty',()=>q.press('Enter'),false,'filtered',accent);
    assert.equal(await page.locator('.route-paper').getAttribute('data-paper-state'),'empty');
    await page.locator('#search-empty').waitFor({state:'visible',timeout});
    log('Recherche : formes réellement interpolées au niveau du résultat, états filtré et vide');
    const theme=page.locator('#theme-toggle');
    const dark=await sampleAction(page,'dark',()=>theme.click());
    assert.equal(await theme.getAttribute('aria-pressed'),'true');
    const light=await sampleAction(page,'light',()=>theme.click(),false,'dark');
    assert.notEqual(dark.after,light.after);
    assert.equal(await theme.getAttribute('aria-pressed'),'false');
    log('Nuit ↔ jour : silhouettes distinctes et états accessibles');
    const transition=await page.evaluate(()=>{
      const stage=document.querySelector('.route-paper');
      const form=stage?.querySelector('[data-paper-form]');
      return {
        supported:CSS.supports('view-transition-name','paea-paper') && 'CSSViewTransitionRule' in window,
        name:form ? getComputedStyle(form).viewTransitionName : null,
        stage:stage ? getComputedStyle(stage).viewTransitionName : null
      };
    });
    if(transition.supported){
      assert.ok(transition.name==='paea-paper'||transition.stage==='paea-paper','Supported native navigation transition must target the decorative paper element');
      log('Transition native nommée détectée sur l’élément décoratif ; aucun rendu inter-page présumé');
    }else console.log('INFO · Transition navigable native non disponible ; la navigation reste fonctionnelle');
    assert.deepEqual(errors,[],'Browser errors during motion checks');
  } finally { await ctx.close(); }
}
async function verifyReduced(browser) {
  const ctx=await browser.newContext({reducedMotion:'reduce',colorScheme:'light',viewport:{width:1280,height:900}});
  try{
    const page=await ctx.newPage();
    await visit(page,'explorer/');
    await paperReady(page);
    assert.equal(await page.evaluate(()=>matchMedia('(prefers-reduced-motion: reduce)').matches),true);
    await sampleAction(page,'list',()=>page.locator('button[data-view="list"]').click(),true);
    assert.equal(await page.locator('#paea-zone-list').isVisible(),true);
    assert.equal(await page.locator('#paea-zone-map').isVisible(),false);
    await sampleAction(page,'dark',()=>page.locator('#theme-toggle').click(),true,'list');
    assert.equal(await page.locator('#theme-toggle').getAttribute('aria-pressed'),'true');
    assert.ok(await page.locator('.route-paper').evaluate(el=>!getComputedStyle(el).viewTransitionName || getComputedStyle(el).viewTransitionName==='none'),'Reduced motion disables the named navigation transition');
    log('Mouvement réduit : contenus et états changent, aucune forme intermédiaire ni animation');
  }finally{await ctx.close();}
}
(async()=>{
  const browser=await browserStart();
  try {
    const outcomes=await Promise.allSettled([verifyMain(browser),verifyReduced(browser)]);
    const failures=outcomes.filter(result=>result.status==='rejected');
    if(failures.length)throw new Error(failures.map(f=>f.reason.stack||f.reason).join('\n'));
  } finally {await browser.close();}
})().catch(error=>{console.error(error.stack||error);process.exitCode=1;});
