// Lo strumento delle correzioni: cambia i contenuti solo se tutto l'elenco è valido.
import test from 'node:test';
import assert from 'node:assert/strict';
import { mkdtempSync, mkdirSync, writeFileSync, readFileSync, rmSync } from 'node:fs';
import { spawnSync } from 'node:child_process';
import { tmpdir } from 'node:os';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { applicaCorrezioni, serializza } from '../scripts/applica-correzioni.mjs';

const script = fileURLToPath(new URL('../scripts/applica-correzioni.mjs', import.meta.url));

const livelli = () => [
  { id: 'l1', title: 'Uno', lessons: [{ id: 'l1-01', title: 'A', items: [{ id: 'l1-01-a', en: 'Hello', it: 'Ciao' }] }] },
];
const argomenti = () => [
  {
    id: 'casa',
    title: 'La casa',
    lessons: [{
      id: 'casa-01',
      title: 'Stanze',
      items: [{ id: 'casa-01-flat', en: 'I live in a flat', it: 'Vivo in un appartamento', accept: ['I live in a flat', 'I live in an apartment'] }],
    }],
  },
];
const c = (id, azione, valore) => ({ id, azione, valore, motivo: 'prova' });
const elemento = (r) => r.topics[0].lessons[0].items[0];

test('accept+ e accept-: aggiunge e toglie; senza «accept» parte da «en»', () => {
  const r = applicaCorrezioni(livelli(), argomenti(), [
    c('casa-01-flat', 'accept+', 'I live in a small flat'),
    c('casa-01-flat', 'accept-', 'i live in an apartment.'),
    c('l1-01-a', 'accept+', 'Hi'),
  ]);
  assert.deepEqual(r.errori, []);
  assert.deepEqual(elemento(r).accept, ['I live in a flat', 'I live in a small flat']);
  assert.deepEqual(r.levels[0].lessons[0].items[0].accept, ['Hello', 'Hi']);
});

test('en: diventa la prima voce di «accept», il testo vecchio resta accettato, id e ordine invariati', () => {
  const r = applicaCorrezioni(livelli(), argomenti(), [c('casa-01-flat', 'en', 'I live in an apartment'), c('l1-01-a', 'en', 'Hi')]);
  assert.deepEqual(r.errori, []);
  assert.equal(elemento(r).id, 'casa-01-flat');
  assert.equal(elemento(r).en, 'I live in an apartment');
  assert.deepEqual(elemento(r).accept, ['I live in an apartment', 'I live in a flat']);
  assert.deepEqual(r.levels[0].lessons[0].items[0].accept, ['Hi', 'Hello']);
});

test('it e it_m: «it_m» si scrive subito prima di «it»', () => {
  const r = applicaCorrezioni(livelli(), argomenti(), [c('casa-01-flat', 'it', 'Abito da sola'), c('casa-01-flat', 'it_m', 'Abito da solo')]);
  assert.deepEqual(r.errori, []);
  assert.deepEqual(Object.keys(elemento(r)), ['id', 'en', 'it_m', 'it', 'accept']);
  assert.equal(elemento(r).it, 'Abito da sola');
  assert.equal(elemento(r).it_m, 'Abito da solo');
});

test('teoria: la crea dopo id e title, prima di items', () => {
  const r = applicaCorrezioni(livelli(), argomenti(), [c('casa-01', 'teoria_it', 'Spiegazione'), c('casa-01', 'teoria_en', 'Explanation')]);
  assert.deepEqual(r.errori, []);
  const lezione = r.topics[0].lessons[0];
  assert.deepEqual(Object.keys(lezione), ['id', 'title', 'teoria', 'items']);
  assert.deepEqual(lezione.teoria, { it: 'Spiegazione', en: 'Explanation' });
});

test('errori: elencati tutti, e i dati di partenza non cambiano', () => {
  const t = argomenti();
  const r = applicaCorrezioni(livelli(), t, [
    c('casa-01-flat', 'it', 'Nuovo testo'),
    c('non-esiste', 'it', 'x'),
    c('casa-01-flat', 'boh', 'x'),
    c('casa-01-flat', 'accept-', 'Mai vista'),
    c('casa-01-flat', 'accept+', 'I LIVE in a flat!'),
    c('casa-01-flat', 'accept-', 'I live in a flat'),
    c('casa-01-flat', 'it_m', '  '),
    c('casa-01', 'it', 'x'),
  ]);
  assert.equal(r.errori.length, 7, r.errori.join('\n'));
  assert.deepEqual(t, argomenti());
});

test('errore se il risultato non passa il validatore (teoria solo in italiano)', () => {
  const r = applicaCorrezioni(livelli(), argomenti(), [c('casa-01', 'teoria_it', 'Solo italiano')]);
  assert.ok(r.errori.length > 0);
});

function cartella() {
  const dir = mkdtempSync(path.join(tmpdir(), 'correzioni-'));
  mkdirSync(path.join(dir, 'content'));
  writeFileSync(path.join(dir, 'content/levels.json'), serializza(livelli()));
  writeFileSync(path.join(dir, 'content/topics.json'), serializza(argomenti()));
  return dir;
}
const leggi = (dir, f) => readFileSync(path.join(dir, f), 'utf8');
const lancia = (dir, elenco) => {
  writeFileSync(path.join(dir, 'c.json'), JSON.stringify(elenco));
  return spawnSync(process.execPath, [script, path.join(dir, 'c.json'), dir], { encoding: 'utf8' });
};

test('da riga di comando: scrive con 1 spazio e a capo finale; con un errore non scrive niente', () => {
  const dir = cartella();
  try {
    const prima = leggi(dir, 'content/topics.json');
    const male = lancia(dir, [c('casa-01-flat', 'it', 'Nuovo'), c('non-esiste', 'it', 'x')]);
    assert.equal(male.status, 1);
    assert.match(male.stderr, /non-esiste/);
    assert.equal(leggi(dir, 'content/topics.json'), prima);

    const bene = lancia(dir, [c('casa-01-flat', 'it', 'Nuovo')]);
    assert.equal(bene.status, 0, bene.stderr);
    assert.equal(leggi(dir, 'content/topics.json'), prima.replace('Vivo in un appartamento', 'Nuovo'));
    assert.match(prima, /^\[\n \{\n  "id"/);
    assert.ok(prima.endsWith('\n'));
  } finally {
    rmSync(dir, { recursive: true, force: true });
  }
});
