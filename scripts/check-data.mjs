import { readFile } from 'node:fs/promises';
import { isIP } from 'node:net';
import { resolve } from 'node:path';
import { fileURLToPath } from 'node:url';

const DEFAULT = new URL('../src/data/demo.json', import.meta.url);
const ID = /^[a-z0-9]+(?:-[a-z0-9]+)*$/u;
const RISK = /(?:[\w-]+:\\[\w.-]+|(?:^|[\s`'(])(?:\/(?:home|Users|workspace|tmp|etc|mnt|var|private|root)(?:\/|\b)|\\\\[\w.-]+\\)|-----BEGIN [A-Z ]*PRIVATE KEY-----|\b(?:ghp_|github_pat_|sk-(?:proj-|live-|test-))[A-Za-z0-9_-]{10,}|(?:^|[\s`'(])(?:javascript|data|file):|[<>]|[\u0000-\u001f\u007f])/iu;
const PUBLIC_HOST = /^(?:[a-z0-9](?:[a-z0-9-]*[a-z0-9])?\.)+[a-z]{2,63}$/iu;
const PRIVATE_SUFFIX = /(?:^|\.)(?:localhost|local|internal|intranet|test|invalid|example|onion|home|lan|corp)$/iu;
const CONFIDENTIAL_QUERY = /(?:token|secret|signatur|password|credential|api.?key|access.?key)/iu;

export function validateData(data) {
  const faults = [];
  const add = (path, detail) => faults.push(`${path} : ${detail}`);
  const object = (value, path, required, optional = []) => {
    if (!value || typeof value !== 'object' || Array.isArray(value)) {
      add(path, 'objet attendu');
      return false;
    }
    for (const key of required) if (!Object.hasOwn(value, key)) add(path, `champ manquant : ${key}`);
    const allowed = new Set([...required, ...optional]);
    for (const key of Object.keys(value)) if (!allowed.has(key)) add(path, `champ non autorisé : ${key}`);
    return true;
  };
  const str = (value, path, max = 480) => {
    if (typeof value !== 'string' || !value.trim() || value.length > max) {
      add(path, `texte non vide attendu (maximum ${max} caractères)`);
      return false;
    }
    if (RISK.test(value)) {
      add(path, 'chemin absolu, balisage, caractère de contrôle ou secret potentiel');
      return false;
    }
    return true;
  };
  const list = (value, path, min, max) => {
    if (!Array.isArray(value) || value.length < min || value.length > max) {
      add(path, `liste de ${min} à ${max} éléments attendue`);
      return [];
    }
    return value;
  };
  const id = (value, path, known) => {
    if (typeof value !== 'string' || value.length > 72 || !ID.test(value)) {
      add(path, 'identifiant stable attendu (lettres ASCII minuscules, chiffres et tirets)');
    } else if (known.has(value)) {
      add(path, 'identifiant en double');
    } else {
      known.add(value);
    }
  };
  const link = (value, path) => {
    if (typeof value !== 'string' || value.length > 1200 || !value.startsWith('https://') || /[\s<>\\\u0000-\u001f\u007f]/u.test(value)) {
      add(path, 'URL publique HTTPS attendue');
      return;
    }
    try {
      const url = new URL(value);
      if (url.protocol !== 'https:' || url.username || url.password || url.port || !PUBLIC_HOST.test(url.hostname) || PRIVATE_SUFFIX.test(url.hostname) || isIP(url.hostname) || [...url.searchParams.keys()].some((key) => CONFIDENTIAL_QUERY.test(key)) || CONFIDENTIAL_QUERY.test(url.hash)) {
        add(path, 'adresse locale, IP, port atypique ou lien contenant un jeton interdit');
      }
    } catch {
      add(path, 'URL invalide');
    }
  };

  if (!object(data, '$', ['schema', 'mode', 'neighborhoods', 'themes', 'stories'])) return faults;
  if (data.schema !== 1) add('$.schema', 'schéma 1 requis');
  if (data.mode !== 'demo') add('$.mode', 'seules les données de démonstration sont autorisées');

  const neighborhoods = new Set();
  const themes = new Set();
  const stories = new Set();
  for (const [i, n] of list(data.neighborhoods, '$.neighborhoods', 1, 30).entries()) {
    const p = `$.neighborhoods[${i}]`;
    if (!object(n, p, ['id', 'name', 'tag', 'description', 'x', 'y', 'color', 'aliases'])) continue;
    id(n.id, `${p}.id`, neighborhoods);
    str(n.name, `${p}.name`, 72);
    str(n.tag, `${p}.tag`, 96);
    str(n.description, `${p}.description`, 480);
    for (const axis of ['x', 'y']) {
      if (typeof n[axis] !== 'number' || !Number.isFinite(n[axis]) || n[axis] < 0 || n[axis] > 100) add(`${p}.${axis}`, 'pourcentage numérique de 0 à 100 attendu');
    }
    if (typeof n.color !== 'string' || !/^#[\da-f]{6}$/iu.test(n.color)) add(`${p}.color`, 'couleur hexadécimale #RRGGBB attendue');
    for (const [j, alias] of list(n.aliases, `${p}.aliases`, 0, 12).entries()) str(alias, `${p}.aliases[${j}]`, 72);
  }
  for (const [i, t] of list(data.themes, '$.themes', 1, 30).entries()) {
    const p = `$.themes[${i}]`;
    if (!object(t, p, ['id', 'name', 'icon', 'description'])) continue;
    id(t.id, `${p}.id`, themes);
    str(t.name, `${p}.name`, 72);
    str(t.icon, `${p}.icon`, 20);
    str(t.description, `${p}.description`, 480);
  }
  for (const [i, s] of list(data.stories, '$.stories', 1, 50).entries()) {
    const p = `$.stories[${i}]`;
    if (!object(s, p, ['id', 'title', 'summary', 'body', 'neighborhood', 'theme', 'year', 'period', 'proof', 'sources'])) continue;
    id(s.id, `${p}.id`, stories);
    str(s.title, `${p}.title`, 120);
    str(s.summary, `${p}.summary`, 480);
    for (const [j, paragraph] of list(s.body, `${p}.body`, 1, 30).entries()) str(paragraph, `${p}.body[${j}]`, 6500);
    if (s.neighborhood !== null && !neighborhoods.has(s.neighborhood)) add(`${p}.neighborhood`, 'quartier inconnu ou absence non explicite');
    if (!themes.has(s.theme)) add(`${p}.theme`, 'thème inconnu');
    if (s.year !== null && (!Number.isInteger(s.year) || s.year < 1 || s.year > 2100)) add(`${p}.year`, 'année entière 1 à 2100, ou null');
    str(s.period, `${p}.period`, 96);
    str(s.proof, `${p}.proof`, 96);
    for (const [j, evidence] of list(s.sources, `${p}.sources`, 1, 25).entries()) {
      const q = `${p}.sources[${j}]`;
      if (!object(evidence, q, ['title', 'kind', 'note'], ['locator', 'url'])) continue;
      str(evidence.title, `${q}.title`, 240);
      str(evidence.kind, `${q}.kind`, 96);
      str(evidence.note, `${q}.note`, 1300);
      if (Object.hasOwn(evidence, 'locator')) str(evidence.locator, `${q}.locator`, 240);
      if (Object.hasOwn(evidence, 'url')) link(evidence.url, `${q}.url`);
    }
  }
  return faults;
}

async function main(file) {
  try {
    const data = JSON.parse(await readFile(file, 'utf8'));
    const faults = validateData(data);
    if (faults.length) {
      for (const fault of faults) console.error(fault);
      process.exitCode = 1;
    } else {
      console.log(`Démonstration valide : ${data.neighborhoods.length} quartiers, ${data.themes.length} thèmes, ${data.stories.length} récits fictifs.`);
    }
  } catch (error) {
    console.error('Impossible de lire les données de démonstration.', error.code ?? error.name);
    process.exitCode = 1;
  }
}

if (process.argv[1] && resolve(process.argv[1]) === fileURLToPath(import.meta.url)) await main(process.argv[2] ?? DEFAULT);
