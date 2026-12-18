import test from 'node:test';
import assert from 'node:assert/strict';
import { lstat,mkdir,mkdtemp,readFile,rm,writeFile } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { dirname,join } from 'node:path';
import { createScaleFixture,prepareScaleFixture } from '../scripts/scale-fixture.mjs';
import { validateData } from '../scripts/check-data.mjs';

const put=async (root,path,value)=>{const target=join(root,path);await mkdir(dirname(target),{recursive:true});await writeFile(target,value);};

test('génère les mêmes 400 récits synthétiques avec identifiants et titres distincts',()=>{
 const first=createScaleFixture(),second=createScaleFixture();
 assert.deepEqual(first,second);
 const stories=first.data.stories;
 assert.equal(stories.length,400);
 assert.equal(new Set(stories.map(s=>s.id)).size,400);
 assert.equal(new Set(stories.map(s=>s.title)).size,400);
 assert.equal(new Set(stories.map(s=>s.theme)).size,4);
 assert.equal(new Set(stories.map(s=>s.neighborhood).filter(Boolean)).size,4);
 assert.ok(stories.some(s=>s.neighborhood===null));
 assert.ok(stories.some(s=>s.year===null));
 assert.ok(new Set(stories.map(s=>s.year).filter(Boolean)).size>=10);
});

test('isole les marqueurs de recherche dans le corps uniquement',()=>{
 const {data,queries}=createScaleFixture();
 const lookup=(term)=>data.stories.filter(s=>s.body.some(p=>p.includes(term))).map(s=>s.id);
 assert.deepEqual(lookup(queries.uniqueBody.term),[queries.uniqueBody.storyId]);
 assert.equal(queries.uniqueBody.storyId,'fiche-synthetique-317');
 assert.equal(lookup(queries.sharedBody.term).length,50);
 assert.deepEqual(lookup(queries.sharedBody.term),queries.sharedBody.ids);
 assert.deepEqual(lookup(queries.noResult.term),[]);
 for(const {body,...metadata} of data.stories){
  assert.doesNotMatch(JSON.stringify(metadata),/quatramanuverre|reperecollectifsynthese/u);
  assert.ok(metadata.sources.every(s=>!('url'in s)&&!('locator'in s)));
 }
});

test('reste bloqué dans le valideur de publication et refuse les volumes hors bornes',()=>{
 const {data}=createScaleFixture(51);
 assert.match(validateData(data).join('\n'),/seules les données de démonstration/u);
 assert.match(validateData({...data,mode:'demo'}).join('\n'),/\$\.stories.*1 à 50/u);
 const small=createScaleFixture(8);
 assert.equal(small.queries.uniqueBody.storyId,'fiche-synthetique-008');
 assert.throws(()=>createScaleFixture(0),/1 à 400/u);
 assert.throws(()=>createScaleFixture(401),/1 à 400/u);
});

test('prépare un autre dossier, ne copie aucun corpus, secrets ou réglage distant',async t=>{
 const temp=await mkdtemp(join(tmpdir(),'paea-test-scale-'));
 t.after(()=>rm(temp,{recursive:true,force:true}));
 const app=join(temp,'app');
 await put(app,'src/pages/index.astro','<p>Maquette autorisée</p>');
 await put(app,'src/data/demo.json','original, ne pas toucher');
 await put(app,'src/data/collecte-privee.json','ce fichier ne doit pas être copié');
 await put(app,'src/.env','non accessible au benchmark');
 await put(app,'astro.config.mjs','export default {};');
 await put(app,'package.json',JSON.stringify({scripts:{deploy:'inutilisable'},dependencies:{astro:'7.5.2'}}));
 await put(app,'node_modules/astro/package.json','{}');
 await put(app,'.github/workflows/pages.yml','ne pas transférer');
 await put(app,'.git/HEAD','ne pas transférer');
 await put(app,'docs/index.html','ne pas transférer');
 await assert.rejects(prepareScaleFixture({count:51,sourceRoot:app,tempBase:app}),/extérieur au projet/u);
 const run=await prepareScaleFixture({count:51,sourceRoot:app,tempBase:temp});
 assert.notEqual(run.checkout,app);
 assert.equal(await readFile(join(app,'src/data/demo.json'),'utf8'),'original, ne pas toucher');
 assert.equal((JSON.parse(await readFile(join(run.checkout,'src/data/demo.json')))).mode,'benchmark');
 assert.deepEqual(Object.keys((JSON.parse(await readFile(join(run.checkout,'package.json')))).scripts),['benchmark:build']);
 for(const path of ['.github','.git','docs','src/.env','src/data/collecte-privee.json','dist']){
  await assert.rejects(lstat(join(run.checkout,path)),{code:'ENOENT'});
 }
});
