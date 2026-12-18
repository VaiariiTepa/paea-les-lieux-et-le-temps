import test from 'node:test';
import assert from 'node:assert/strict';
import { normalizeSearch, pagefindFilters, pagefindStoryId, rankStories, readSearchState, searchUrl } from '../src/search.mjs';

const cards = [
  {id:'trucks',district:'tiapa',theme:'routes',title:'Les trucks',summary:'Un trajet ancien',place:'Tiapa',aliases:'',themeLabel:'Transports'},
  {id:'ecole',district:'tiapa',theme:'education',title:'École du quartier',summary:'Un récit sur le chemin',place:'Tiapa',aliases:'',themeLabel:'Éducation'},
  {id:'maraa',district:'maraa',theme:'memoire',title:'Le nom Maraʻa',summary:'Les signes de Tahiti',place:'Maraʻa',aliases:'Mara’a',themeLabel:'Mémoire'},
];
const state = (query,district='',theme='')=>({query,district,theme});
const ids = (xs)=>xs.map(x=>x.id);

test('forms without macron or ʻokina preserve searchable identity',()=>{
  assert.equal(normalizeSearch("Māraʻa · ÉCOLE d’Atitara"),'maraa ecole datitara');
  assert.deepEqual(ids(rankStories(cards,state('maraa'))),['maraa']);
  assert.deepEqual(ids(rankStories(cards,state('tíapa'))),['trucks','ecole']);
});

test('matches multiple words across fields; filters still constrain body results',()=>{
  assert.deepEqual(ids(rankStories(cards,state('tiapa ecole'))),['ecole']);
  assert.deepEqual(ids(rankStories(cards,state('ancien','tiapa','education'),new Map([['trucks',0],['ecole',1]]))),['ecole']);
  assert.deepEqual(ids(rankStories(cards,state('ancien','tiapa','routes'))),['trucks']);
});

test('exact titles outrank results only in body; no substring across unrelated words',()=>{
  assert.deepEqual(ids(rankStories(cards,state('école du quartier'),new Map([['trucks',0]]))),['ecole','trucks']);
  assert.deepEqual(ids(rankStories(cards,state('art'))),[]);
  assert.deepEqual(ids(rankStories(cards,state('???'))),[]);
});

test('Pagefind result paths work on project subpaths and reject unrelated routes',()=>{
  const root='/paea-les-lieux-et-le-temps/', origin='https://example.test';
  assert.equal(pagefindStoryId(root+'recits/le-bruit-des-trucks/',origin,root),'le-bruit-des-trucks');
  assert.equal(pagefindStoryId('/recits/le-bruit-des-trucks/index.html#tag',origin,root),'le-bruit-des-trucks');
  assert.equal(pagefindStoryId('recits/le-bruit-des-trucks/',origin,root),'le-bruit-des-trucks');
  assert.equal(pagefindStoryId('https://other.test/recits/slug',origin,root),null);
  assert.equal(pagefindStoryId('/autre-projet/recits/slug',origin,root),null);
});

test('deep link loads known filters and clears only app-owned parameters',()=>{
  const original='https://example.test/recherche/?utm_source=exemple&q=Mara%C4%BBa&lieu=maraa&sujet=inconnu';
  assert.deepEqual(readSearchState(original,['maraa'],['routes']),state('MaraĻa','maraa',''));
  assert.equal(searchUrl(original,state('')).href,'https://example.test/recherche/?utm_source=exemple');
  assert.equal(searchUrl(original,state('x'.repeat(200))).searchParams.get('q').length,160);
});


test('full-text facets only send selected stable IDs, including non-localized stories',()=>{
  assert.deepEqual(pagefindFilters(state('sentineltiare','maraa','memoire')),{district:'maraa',theme:'memoire'});
  assert.deepEqual(pagefindFilters(state('maraa','non-localise')),{district:'non-localise'});
  assert.deepEqual(pagefindFilters(state('ancien')),{});
});
