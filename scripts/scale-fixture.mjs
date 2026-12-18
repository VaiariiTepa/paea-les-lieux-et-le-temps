/**
 * Outil de charge strictement fictif. Génère un checkout jetable hors projet,
 * sans Git, aucun fichier du corpus ni moyen de publication. Ne pas déployer.
 */
import { spawn } from 'node:child_process';
import { constants, createWriteStream, existsSync } from 'node:fs';
import { cp, lstat, mkdir, mkdtemp, readFile, realpath, writeFile } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join, relative, resolve, sep } from 'node:path';
import { fileURLToPath } from 'node:url';

const SOURCE_ROOT=fileURLToPath(new URL('../',import.meta.url));
const UNIQUE='quatramanuverre';
const SHARED='reperecollectifsynthese';
const YEARS=[1910,1934,1948,1955,1962,1968,1974,1983,1992,2003,2015,2023];
const ZONES=[['abricot','Abricot',25,68,'#a64633'],['corail','Corail',65,40,'#905f57'],['pervenche','Pervenche',48,57,'#685a82'],['jasmin','Jasmin',73,63,'#39786b']];
const THEMES=[['cartes','Cartes simulées','□'],['couleurs','Couleurs simulées','●'],['frises','Frises simulées','◷'],['lecture','Lectures simulées','↪']];
const TOPICS=['Jetons en papier','Repères colorés','Cartes assemblées','Étapes fictives','Carnets vierges','Signets légers','Panneaux imaginaires','Vignettes neutres'];
const idFor=n=>'fiche-synthetique-'+String(n).padStart(3,'0');
const suffix=n=>String.fromCharCode(97+Math.floor((n-1)/26),97+(n-1)%26);
const isInside=(root,target)=>{
 const p=relative(root,target);
 return p===''||(!p.startsWith('..'+sep)&&p!=='..'&&!p.startsWith(sep));
};
const reject=(message)=>{throw new Error(message);};

function buildFixture(count){
 if (!Number.isInteger(count)||count<1||count>400) reject('Nombre de récits d’essai attendu : entier de 1 à 400.');
 const neighborhoods=ZONES.map(([id,name,x,y,color])=>({id:'quartier-'+id,name:'Quartier fictif '+name,tag:'Zone de charge, non géographique',description:'Nom de décor inventé pour vérifier les filtres. Ne correspond pas à un lieu réel.',x,y,color,aliases:['Zone '+name]}));
 const themes=THEMES.map(([id,name,icon])=>({id,name,icon,description:'Thème purement synthétique pour la recette de volume, sans sujet historique.'}));
 const uniqueAt=Math.min(317,count);
 const stories=Array.from({length:count},(_,i)=>{
  const n=i+1, year=n%13===0?null:YEARS[Math.floor(i/5)%YEARS.length];
  const topic=TOPICS[Math.floor(i/4)%TOPICS.length];
  const unique=n===uniqueAt?UNIQUE:'marqueurdessai'+suffix(n);
  const common=n%8===0?' '+SHARED+'.':'';
  return {
   id:idFor(n),
   title:topic+' · fiche synthétique '+String(n).padStart(3,'0'),
   summary:'Fiche de charge fictive destinée à tester recherche et lecture. Aucun fait, lieu réel ou document d’archive.',
   neighborhood:n%11===0?null:neighborhoods[i%neighborhoods.length].id,
   theme:themes[Math.floor(i/3)%themes.length].id,
   year,
   period:year===null?'Date de test absente':year+' · date simulée',
   proof:'Aucune preuve historique · fixture synthétique',
   body:[
    'Essai de volume uniquement. Tous les repères, objets, enchaînements et annotations sont générés. Ne pas confondre cette fiche avec un récit du corpus, une reconstitution ou un document d’archive. Aucun entretien réel, aucun propriétaire réel et aucune adresse réelle ne figurent ici.',
    'Une suite de formes colorées compose un panneau imaginaire. Au premier rang, une vignette claire domine les jetons en papier. Au second rang, des signets de tailles différentes guident la lecture. Le parcours traversant ces éléments ne représente ni un itinéraire ni un quartier existant.',
    'Le test vérifie que le lecteur peut ouvrir plusieurs résultats, distinguer le sujet, conserver les filtres et reprendre sa dernière position. Un libellé, un espace et un retour visuel servent ici de repères expérimentaux. Ce paragraphe est volontairement de longueur moyenne afin de ne pas simuler seulement des titres.',
    'Le panneau secondaire de la maquette ne donne aucune source authentique. Il présente une note inventée pour tester la rubrique. Les variantes de thème, d’ordre et de date sont des paramètres du benchmark ; elles ne disent rien sur un événement, une population ou un emplacement.',
    'Index de contrôle dans le corps : '+unique+'.'+common+' Ce marqueur doit se trouver via la recherche de texte, et ne figure ni dans le titre ni dans le résumé. Les comparaisons se font uniquement entre les sorties de ce même jeu artificiel.',
   ],
   sources:[{title:'Pièce vide inventée '+String(n).padStart(3,'0'),kind:'Élément de test fictif',note:'Étiquette de recette sans archive, identifiant institutionnel, lien, personne ni événement réel.'}],
  };
 });
 // Mode distinct, volontairement rejeté par validateData et release:stage.
 const data={schema:1,mode:'benchmark',neighborhoods,themes,stories};
 return {data,queries:{
  uniqueBody:{term:UNIQUE,expected:1,storyId:idFor(uniqueAt)},
  sharedBody:{term:SHARED,expected:Math.floor(count/8),ids:stories.filter((_,i)=>(i+1)%8===0).map(s=>s.id)},
  title:{term:stories[0].title,storyId:stories[0].id},
  noResult:{term:'absentdujeu410oceanique',expected:0},
 },syntheticOnly:true};
}

export function createScaleFixture(count=400){return buildFixture(count);}

async function copyApp(source,checkout){
 const src=join(source,'src');
 await cp(src,join(checkout,'src'),{
  recursive:true,
  filter:async (path)=>{
   const r=relative(src,path);
   // Ne jamais prendre les données, médias ou autres fichiers du dépôt.
   if (r==='data'||r.startsWith('data'+sep)||r.split(sep).some(part=>part.startsWith('.'))) return false;
   const info=await lstat(path);
   if (info.isSymbolicLink()) reject('Un lien symbolique inattendu figure dans le code source.');
   return info.isDirectory()||info.isFile()&&/\.(?:astro|css|ts|mjs|js)$/u.test(path);
  },
 });
 await cp(join(source,'astro.config.mjs'),join(checkout,'astro.config.mjs'));
 const {dependencies,devDependencies}=JSON.parse(await readFile(join(source,'package.json'),'utf8'));
 await writeFile(join(checkout,'package.json'),JSON.stringify({
  name:'paea-benchmark-only',private:true,type:'module',
  scripts:{'benchmark:build':'astro build && pagefind --site dist'},
  dependencies,devDependencies,
 },null,2)+'\n');
 // Copie réelle, pas de symlink de node_modules vers le projet principal :
 // Vite et Astro peuvent créer leurs caches sans toucher aux modules du projet.
 await cp(join(source,'node_modules'),join(checkout,'node_modules'),{
  recursive:true,verbatimSymlinks:true,mode:constants.COPYFILE_FICLONE,
 });
}

export async function prepareScaleFixture({count=400,sourceRoot=SOURCE_ROOT,tempBase=tmpdir()}={}){
 if (count<51) reject('Préparer un test de charge nécessite 51 à 400 récits fictifs.');
 const fixture=buildFixture(count);
 const source=await realpath(sourceRoot),base=await realpath(tempBase);
 if (isInside(source,base)) reject('Le répertoire temporaire doit être extérieur au projet.');
 if (!existsSync(join(source,'node_modules','astro'))) reject('Les dépendances locales sont absentes : exécuter npm ci dans le projet avant ce benchmark.');
 const checkout=await mkdtemp(join(base,'paea-benchmark-synthetique-'));
 await copyApp(source,checkout);
 await mkdir(join(checkout,'src','data'));
 await writeFile(join(checkout,'src','data','demo.json'),JSON.stringify(fixture.data,null,2)+'\n');
 await writeFile(join(checkout,'BANDEAU-NE-PAS-PUBLIER.txt'),'DOSSIER DE CHARGE FICTIF. Ne pas déployer ni copier vers un site public. Aucun corpus réel.\n');
 await writeFile(join(checkout,'benchmark-queries.json'),JSON.stringify({syntheticOnly:true,storyCount:count,...fixture.queries},null,2)+'\n');
 return {checkout,dist:join(checkout,'dist'),storyCount:count,syntheticOnly:true,queries:fixture.queries};
}

async function build(checkout,expectedCount){
 const log=join(checkout,'benchmark-build.log');
 const output=createWriteStream(log,{flags:'wx'});
 const child=spawn('npm',['run','benchmark:build'],{
  cwd:checkout,
  // Environnement privé sans jeton hérité ; pas de connexion Git ni de livraison possible.
  env:{PATH:process.env.PATH,HOME:checkout,XDG_CONFIG_HOME:join(checkout,'config'),ASTRO_TELEMETRY_DISABLED:'1',PAEA_BASE:'/paea-les-lieux-et-le-temps/',LANG:'C.UTF-8'},
  stdio:['ignore','pipe','pipe'],
 });
 child.stdout.pipe(output,{end:false});child.stderr.pipe(output,{end:false});
 const code=await new Promise((accept,refuse)=>{child.once('error',refuse);child.once('close',accept);});
 await new Promise((accept,refuse)=>{output.once('error',refuse);output.end(accept);});
 if (code!==0) reject('Compilation isolée refusée : '+log+'\n'+(await readFile(log,'utf8')).slice(-2600));
 const index=JSON.parse(await readFile(join(checkout,'dist','pagefind','pagefind-entry.json'),'utf8'));
 if (index.languages?.fr?.page_count!==expectedCount) reject('Le nombre de pages Pagefind ne correspond pas à la fixture synthétique.');
 // Avertissement classé parmi les chemins non publiables par release:stage.
 await writeFile(join(checkout,'dist','NE-PAS-PUBLIER.txt'),'ARTEFACT DE CHARGE SYNTHÉTIQUE. Ne jamais publier. Aucun fait ni document d’archive.\n',{flag:'wx'});
 return log;
}

function cliArgs(args){
 let count=400,prepareOnly=false;
 for (let i=0;i<args.length;i++){
  if (args[i]==='--prepare-only') prepareOnly=true;
  else if (args[i]==='--count'&&/^\d+$/u.test(args[i+1]||'')) count=Number(args[++i]);
  else reject('Utilisation : node scripts/scale-fixture.mjs [--count 51..400] [--prepare-only]');
 }
 return {count,prepareOnly};
}

if (process.argv[1]&&resolve(process.argv[1])===fileURLToPath(import.meta.url)){
 try {
  const {count,prepareOnly}=cliArgs(process.argv.slice(2));
  const run=await prepareScaleFixture({count});
  if (!prepareOnly) run.log=await build(run.checkout,run.storyCount);
  console.log(JSON.stringify({...run,buildComplete:!prepareOnly},null,2));
 } catch(error){console.error('Benchmark fictif refusé : '+error.message);process.exitCode=1;}
}
