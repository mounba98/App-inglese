import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import path from 'node:path';
import { bravo, pronto, saluto, pulisciNome, lezioniSu, passo, normalizzaGenere, testoItaliano, dataOra, bentornato, quante } from '../src/testi.js';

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

test('testoItaliano: «it_m» solo per il genere maschile, senza modificare l\'elemento', () => {
  const it = Object.freeze({ id: 'x', en: "I'm tired", it: 'Sono stanca', it_m: 'Sono stanco' });
  assert.equal(testoItaliano(it, 'm'), 'Sono stanco');
  assert.equal(testoItaliano(it, 'f'), 'Sono stanca');
  assert.equal(testoItaliano(it, undefined), 'Sono stanca');
  assert.equal(testoItaliano(it, 'zz'), 'Sono stanca');
});

test('testoItaliano: senza «it_m» (o con «it_m» non valido) si usa sempre «it»', () => {
  assert.equal(testoItaliano({ it: 'Ciao' }, 'm'), 'Ciao');
  assert.equal(testoItaliano({ it: 'Ciao', it_m: '  ' }, 'm'), 'Ciao');
  assert.equal(testoItaliano({ it: 'Ciao', it_m: 5 }, 'm'), 'Ciao');
  assert.equal(testoItaliano(null, 'm'), '');
});

test('dataOra: «22 dicembre alle 14:05», con l\'anno solo se non è quello corrente', () => {
  const t = new Date(2026, 11, 22, 14, 5).getTime();
  assert.equal(dataOra(t, new Date(2026, 11, 23)), '22 dicembre alle 14:05');
  assert.equal(dataOra(t, new Date(2027, 0, 3)), '22 dicembre 2026 alle 14:05');
  assert.equal(dataOra('boh'), '');
  assert.equal(dataOra(null), '');
});

test('bentornato: secondo il genere scelto, neutro se non c\'è', () => {
  assert.equal(bentornato('f', 'Anna'), 'Bentornata, Anna!');
  assert.equal(bentornato('m', ''), 'Bentornato!');
  assert.equal(bentornato(undefined, ''), 'Che bello rivederti!');
});

test('quante parole: niente numeri grandi', () => {
  assert.equal(quante(1), '1');
  assert.equal(quante(20), '20');
  assert.equal(quante(21), '20+');
  assert.equal(quante(104), '20+');
});
