import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import path from 'node:path';
import { bravo, pronto, saluto, pulisciNome, lezioniSu, passo, normalizzaGenere } from '../src/testi.js';

const root = path.join(path.dirname(fileURLToPath(import.meta.url)), '..');

test('bravo e pronto seguono il genere; senza genere valido si usa il femminile', () => {
  assert.equal(bravo('f'), 'Bravissima!');
  assert.equal(bravo('m'), 'Bravissimo!');
  assert.equal(bravo(undefined), 'Bravissima!');
  assert.equal(pronto('f'), 'pronta');
  assert.equal(pronto('m'), 'pronto');
  assert.equal(normalizzaGenere('x'), 'f');
});

test('saluto con e senza nome; il nome si ripulisce e si accorcia', () => {
  assert.equal(saluto(''), 'Ciao!');
  assert.equal(saluto(undefined), 'Ciao!');
  assert.equal(saluto('   '), 'Ciao!');
  assert.equal(saluto('  Anna   Maria '), 'Ciao, Anna Maria!');
  assert.equal(pulisciNome('x'.repeat(50)).length, 30);
  assert.equal(pulisciNome(42), '');
});

test('«3 lezioni su 5» e «2 di 8»', () => {
  assert.equal(lezioniSu(0, 5), '0 lezioni su 5');
  assert.equal(lezioniSu(1, 5), '1 lezione su 5');
  assert.equal(lezioniSu(3, 5), '3 lezioni su 5');
  assert.equal(passo(0, 8), '1 di 8');
  assert.equal(passo(1, 8), '2 di 8');
  assert.equal(passo(99, 8), '8 di 8');
});

test('privacy: il profilo non entra mai nel salvataggio online', () => {
  for (const f of ['src/sync.js', 'src/progress.js']) {
    const txt = readFileSync(path.join(root, f), 'utf8');
    assert.ok(!/profilo|genere/i.test(txt.replace(/\/\/.*$/gm, '')), `${f} non deve toccare il profilo`);
  }
  const app = readFileSync(path.join(root, 'src/app.js'), 'utf8');
  assert.ok(!/sync\.salva\([^)]*profilo/.test(app));
});
