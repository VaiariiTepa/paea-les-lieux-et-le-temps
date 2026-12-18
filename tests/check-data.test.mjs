import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import test from 'node:test';
import { validateData } from '../scripts/check-data.mjs';

const fixture = JSON.parse(readFileSync(new URL('../src/data/demo.json', import.meta.url), 'utf8'));
const sample = () => structuredClone(fixture);

test('validates the demo and includes a story with neither a date nor a location', () => {
  assert.deepEqual(validateData(fixture), []);
  assert.ok(fixture.stories.some((story) => story.year === null && story.neighborhood === null));
});

test('rejects a real export and unexpected fields at any level', () => {
  const data = sample();
  data.mode = 'production';
  data.internal = true;
  data.stories[0].sources[0].privateTranscript = 'essai';
  const errors = validateData(data).join('\n');
  assert.match(errors, /seules les données de démonstration/u);
  assert.match(errors, /champ non autorisé : internal/u);
  assert.match(errors, /champ non autorisé : privateTranscript/u);
});

test('rejects duplicate identifiers and orphaned story relationships', () => {
  const data = sample();
  data.stories[1].id = data.stories[0].id;
  data.stories[0].neighborhood = 'introuvable';
  data.stories[0].theme = 'introuvable';
  const errors = validateData(data).join('\n');
  assert.match(errors, /identifiant en double/u);
  assert.match(errors, /quartier inconnu/u);
  assert.match(errors, /thème inconnu/u);
});

test('rejects local, private, non-HTTPS and credentialed references', () => {
  for (const url of [
    'file:///tmp/sample.txt', 'http://www.ird.fr/', 'https://localhost/',
    'https://archive.local/a', 'https://10.0.0.1/', 'https://[::1]/',
    'https://toto:secret@www.ird.fr/', 'https://www.ird.fr:1234/',
    'https://www.ird.fr/?access_token=factice', 'https://www.ird.fr/#signature=donnee',
    '../private/file', 'javascript:alert(1)'
  ]) {
    const data = sample();
    data.stories[0].sources[0].url = url;
    assert.ok(validateData(data).some((error) => error.startsWith('$.stories[0].sources[0].url')), url);
  }
});

test('allows syntactically public HTTPS references with ordinary queries and anchors', () => {
  const data = sample();
  data.stories[0].sources[0].url = 'https://www.documentation.ird.fr/hor/fdi:00918?lang=fr#notice';
  assert.deepEqual(validateData(data), []);
});

test('rejects request payloads, markup, shell-local and machine-specific paths in text fields', () => {
  for (const note of [
    'Ouvrir C:\\Users\\agent\\Documents',
    'Ouvrir /workspace/private',
    'Ouvrir \\\\SERVEUR\\donnees',
    'Valeur ghp_XASLKKIKKKKKKKKZZ',
    '<script>alert(1)</script>',
    'javascript:alert(1)'
  ]) {
    const data = sample();
    data.stories[0].sources[0].note = note;
    assert.ok(validateData(data).some((error) => error.startsWith('$.stories[0].sources[0].note')), note);
  }
});

test('rejects malformed geometry, noncanonical year and entries without sources', () => {
  const data = sample();
  data.neighborhoods[0].x = 101;
  data.stories[0].year = '1977';
  data.stories[0].sources = [];
  const errors = validateData(data).join('\n');
  assert.match(errors, /pourcentage numérique/u);
  assert.match(errors, /année entière/u);
  assert.match(errors, /liste de 1 à 25/u);
});

test('fails closed even on malformed top-level input', () => {
  for (const value of [null, 0, true, [], undefined, {}, { stories: 5 }]) {
    assert.ok(validateData(value).length > 0);
  }
});
