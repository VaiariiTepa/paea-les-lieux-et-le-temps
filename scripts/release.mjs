/**
 * Prépare /docs pour GitHub Pages à partir d'un build de démonstration.
 * Ce contrôle ne remplace ni l'autorisation éditoriale ni la revue des droits.
 * Il ne modifie jamais le dépôt ou la publication.
 */
import { createHash } from 'node:crypto';
import { lstat, mkdir, readFile, readdir, writeFile } from 'node:fs/promises';
import { dirname, relative, resolve, sep } from 'node:path';
import { fileURLToPath } from 'node:url';
import { validateData } from './check-data.mjs';

const INPUT = new URL('../src/data/demo.json', import.meta.url);
const MANIFEST = 'release-manifest.json';
const BASE_ROUTES = [
  'index.html','404.html','explorer/index.html','frise/index.html',
  'themes/index.html','recherche/index.html','methode/index.html',
];
const CORE_SEARCH = [
  'pagefind/pagefind-entry.json','pagefind/pagefind.js','pagefind/wasm.fr.pagefind',
];
const EXTRA_SEARCH = /^pagefind\/(?:wasm\.(?:fr|unknown)\.pagefind|pagefind\.(?:fr|unknown)_[a-f\d]+\.pf_meta|fragment\/(?:fr|unknown)_[a-f\d]+\.pf_fragment|index\/(?:fr|unknown)_[a-f\d]+\.pf_index|filter\/(?:fr|unknown)_[a-f\d]+\.pf_filter|pagefind-(?:worker|highlight|ui|component-ui|modular-ui)\.(?:js|css))$/u;
const BUNDLE = /^_astro\/[\w.-]+\.(?:css|m?js|woff2|svg|webp|png|avif)$/u;
const ART = /^assets\/[\w-]+\.(?:webp|png|avif|woff2)$/u;
const BAD_PAYLOAD = /(?:-----BEGIN [A-Z ]*PRIVATE KEY-----|\b(?:ghp_|github_pat_|sk-(?:proj-|live-|test-))[A-Za-z0-9_-]{10,}|(?:^|["'\s])(?:file:\/\/|\/workspace\/(?:scratch|shared)\/|\/home\/agent\/))/imu;
const MAX_FILE = 2 * 1024 * 1024;
const MAX_TOTAL = 12 * 1024 * 1024;
const sha256 = (bytes) => createHash('sha256').update(bytes).digest('hex');
const sort = (a,b) => a < b ? -1 : a > b ? 1 : 0;
const abort = (reason) => { throw new Error(reason); };

function demoExpected(data) {
  const faults = validateData(data);
  if (faults.length) abort('Lot de démonstration invalide : '+faults[0]);
  return new Set([...BASE_ROUTES,...data.stories.map((s)=>'recits/'+s.id+'/index.html'),...CORE_SEARCH]);
}

async function scan(root, data, release) {
  const required = demoExpected(data);
  const info = await lstat(root);
  if (!info.isDirectory() || info.isSymbolicLink()) abort('Le dossier à contrôler doit être un dossier réel.');
  const files = new Map();
  let total = 0;
  async function inspect(dir, prefix = '') {
    for (const entry of (await readdir(dir,{withFileTypes:true})).sort((a,b)=>sort(a.name,b.name))) {
      const key = prefix + entry.name;
      const filename = resolve(dir,entry.name);
      if (entry.isDirectory()) {
        if (!/^(?:_astro|assets|explorer|frise|methode|pagefind|recherche|recits|themes|pagefind\/(?:fragment|index|filter)|recits\/[a-z\d-]+)$/u.test(key)) abort('Dossier non prévu : '+key);
        await inspect(filename,key+'/');
        continue;
      }
      if (!entry.isFile() || entry.isSymbolicLink()) abort('Fichier non ordinaire ou lien symbolique : '+key);
      if (!(required.has(key)||EXTRA_SEARCH.test(key)||BUNDLE.test(key)||ART.test(key)||key==='.nojekyll'||(release&&key===MANIFEST))) abort('Fichier non prévu : '+key);
      const stat = await lstat(filename);
      if (stat.size > MAX_FILE || total+stat.size > MAX_TOTAL) abort('Budget de taille dépassé : '+key);
      const bytes = await readFile(filename);
      if (bytes.length!==stat.size) abort('Fichier modifié pendant la lecture : '+key);
      total += bytes.length;
      if (key==='.nojekyll' && bytes.length!==0) abort('.nojekyll doit être vide.');
      if (/\.(?:html|json|m?js|css|svg)$/u.test(key)) {
        const text = bytes.toString('utf8');
        if (BAD_PAYLOAD.test(text)) abort('Chemin privé ou secret potentiel détecté dans '+key);
        if (key.endsWith('.html')) {
          const demo = /<aside\b[^>]*\bdata-demo-content=["']fiction["'][^>]*>([\s\S]*?)<\/aside>/u.exec(text)?.[1];
          if (!demo?.includes('récits fictifs')) abort('Avertissement de démonstration manquant : '+key);
          if (!/<meta\s+name=["']robots["']\s+content=["']noindex,nofollow["']/u.test(text)) abort('Balise noindex de démonstration manquante : '+key);
        }
        if (key.endsWith('.svg') && /<\s*(?:script|foreignObject)\b|\son\w+\s*=|\b(?:href|src)\s*=\s*["']?\s*(?:https?:|\/\/|data:|javascript:)/iu.test(text)) abort('SVG non autonome ou actif : '+key);
      }
      files.set(key,bytes);
    }
  }
  await inspect(root);
  for (const name of required) if (!files.has(name)) abort('Fichier attendu absent : '+name);
  const index = JSON.parse(files.get('pagefind/pagefind-entry.json'));
  if (index.languages?.fr?.page_count!==data.stories.length || Object.keys(index.languages||{}).length!==1) abort('Le nombre de récits indexés par Pagefind ne correspond pas au lot public de démonstration.');
  if (!/^fr_[a-f\d]+$/u.test(index.languages.fr.hash) || !files.has('pagefind/pagefind.'+index.languages.fr.hash+'.pf_meta')) abort('Métadonnées françaises Pagefind introuvables.');
  if (![...files.keys()].some((f)=>/^pagefind\/index\/fr_.+\.pf_index$/u.test(f))) abort('Index français Pagefind introuvable.');
  if (release&&(!files.has('.nojekyll')||!files.has(MANIFEST))) abort('Version préparée incomplète : manifeste ou .nojekyll absent.');
  return files;
}

function describe(files,data) {
  return {
    spec:'paea-release-v1',
    mode:'demo',
    stories:data.stories.length,
    files:[...files].filter(([path])=>path!==MANIFEST).sort(([a],[b])=>sort(a,b))
      .map(([path,bytes])=>({path,bytes:bytes.length,sha256:sha256(bytes)})),
  };
}

export async function verifyRelease(directory,data) {
  const files=await scan(resolve(directory),data,true);
  let manifest;
  try {manifest=JSON.parse(files.get(MANIFEST));} catch {abort('Manifeste JSON invalide.');}
  const expected=describe(files,data);
  if (JSON.stringify(expected)!==JSON.stringify(manifest)) abort('L’inventaire ou les sommes SHA‑256 ne correspondent pas au manifeste.');
  return expected;
}

export async function stageRelease(input,destination,data) {
  input=resolve(input);destination=resolve(destination);
  const against=relative(input,destination);
  if (!against||(!against.startsWith('..'+sep)&&against!=='..')) abort('Le dossier de destination doit être neuf et extérieur à la sortie compilée.');
  const files=await scan(input,data,false);
  files.set('.nojekyll',Buffer.alloc(0));
  const manifest=describe(files,data);
  // mkdir sans recursive : n'écrase jamais une publication ou un dossier déjà préparé.
  await mkdir(destination);
  for (const [path,bytes] of files) {
    const target=resolve(destination,path);
    await mkdir(dirname(target),{recursive:true});
    await writeFile(target,bytes,{flag:'wx'});
  }
  await writeFile(resolve(destination,MANIFEST),JSON.stringify(manifest,null,2)+'\n',{flag:'wx'});
  return verifyRelease(destination,data);
}

async function main([action,...args]) {
  const data=JSON.parse(await readFile(INPUT,'utf8'));
  const result=action==='stage'&&args.length===2
    ? await stageRelease(args[0],args[1],data)
    : action==='verify'&&args.length===1
      ? await verifyRelease(args[0],data)
      : abort('Utilisation : node scripts/release.mjs stage <dist> <dossier-neuf> | verify <dossier>');
  console.log(`Démo vérifiée : ${result.stories} récits, ${result.files.length} fichiers contrôlés (SHA-256).`);
}

if (process.argv[1]&&resolve(process.argv[1])===fileURLToPath(import.meta.url)) {
  try {await main(process.argv.slice(2));}
  catch(error){console.error('Préparation Pages refusée : '+error.message);process.exitCode=1;}
}
