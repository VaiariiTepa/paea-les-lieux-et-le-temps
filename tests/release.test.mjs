import test from 'node:test';
import assert from 'node:assert/strict';
import { lstat,mkdir,mkdtemp,readFile,rm,symlink,writeFile } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { dirname,join } from 'node:path';
import { stageRelease,verifyRelease } from '../scripts/release.mjs';

const data=JSON.parse(await readFile(new URL('../src/data/demo.json',import.meta.url),'utf8'));
const label='<!doctype html><meta name="robots" content="noindex,nofollow"><aside data-demo-content="fiction"><span>Prototype · récits fictifs</span></aside>';
const put=async (root,path,value)=>{const target=join(root,path);await mkdir(dirname(target),{recursive:true});await writeFile(target,value);};
async function setup(t){
 const root=await mkdtemp(join(tmpdir(),'paea-release-test-'));
 t.after(()=>rm(root,{recursive:true,force:true}));
 const dist=join(root,'dist');
 for (const path of ['index.html','404.html','explorer/index.html','frise/index.html','themes/index.html','recherche/index.html','methode/index.html',...data.stories.map(s=>'recits/'+s.id+'/index.html')]) await put(dist,path,label);
 await put(dist,'pagefind/pagefind.js','export const version="test";');
 await put(dist,'pagefind/wasm.fr.pagefind',Buffer.from([1,2,3]));
 await put(dist,'pagefind/index/fr_0ab.pf_index',Buffer.from([3,4,5]));
 await put(dist,'pagefind/pagefind.fr_01.pf_meta',Buffer.from([6,7,8]));
 await put(dist,'pagefind/pagefind-entry.json',JSON.stringify({languages:{fr:{page_count:data.stories.length,hash:'fr_01'}}}));
 return {root,dist,out:join(root,'docs')};
}

test('prépare une sortie contrôlée et déterministe, sans modifier dist',async t=>{
 const {root,dist,out}=await setup(t);
 const first=await stageRelease(dist,out,data);
 const second=await stageRelease(dist,join(root,'docs2'),data);
 assert.deepEqual(first,second);
 assert.deepEqual(await verifyRelease(out,data),first);
 assert.equal(first.stories,data.stories.length);
 assert.equal((await readFile(join(out,'.nojekyll'))).length,0);
 assert.match(first.files[0].sha256,/^[a-f0-9]{64}$/u);
 await assert.rejects(lstat(join(dist,'release-manifest.json')),{code:'ENOENT'});
});

test('détecte un fichier compilé altéré après préparation',async t=>{
 const {dist,out}=await setup(t);
 await stageRelease(dist,out,data);
 await put(out,'index.html',label+'<p>Altéré.</p>');
 await assert.rejects(verifyRelease(out,data),/SHA[-‑]256/u);
});

test('refuse un fichier inattendu et ne prépare rien en cas de refus',async t=>{
 const {dist,out}=await setup(t);
 await put(dist,'notes.txt','Fichier parasite');
 await assert.rejects(stageRelease(dist,out,data),/Fichier non prévu : notes.txt/u);
 await assert.rejects(lstat(out),{code:'ENOENT'});
});

test('refuse un lien symbolique même sous un nom normalement attendu',async t=>{
 const {root,dist,out}=await setup(t);
 const name=join(dist,'index.html');
 await rm(name);
 await put(root,'sensible.txt','ne pas suivre');
 await symlink(join(root,'sensible.txt'),name);
 await assert.rejects(stageRelease(dist,out,data),/lien symbolique/u);
});

test('refuse le staging dans une destination déjà présente',async t=>{
 const {dist,out}=await setup(t);
 await put(out,'index.html','conserver');
 await assert.rejects(stageRelease(dist,out,data),{code:'EEXIST'});
 assert.equal(await readFile(join(out,'index.html'),'utf8'),'conserver');
});

test('refuse la perte de l’avertissement et une incohérence de l’index',async t=>{
 const {dist,out}=await setup(t);
 await put(dist,'index.html','<meta name="robots" content="noindex,nofollow">');
 await assert.rejects(stageRelease(dist,out,data),/Avertissement de démonstration manquant/u);
 await put(dist,'index.html',label);
 await put(dist,'pagefind/pagefind-entry.json',JSON.stringify({languages:{fr:{page_count:99}}}));
 await assert.rejects(stageRelease(dist,out,data),/récits indexés/u);
});

test('refuse d’exporter un lot autre que la démonstration',async t=>{
 const {dist,out}=await setup(t);
 await assert.rejects(stageRelease(dist,out,{...data,mode:'public'}),/Lot de démonstration invalide/u);
});
