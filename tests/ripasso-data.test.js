// La data dell'ultimo ripasso finito («ripasso»): facoltativa, resta in unione, salvataggio e copia.
import test from 'node:test';
import assert from 'node:assert/strict';
import { createProgress, sanitizzaProgressi } from '../src/progress.js';
import { unisciProgressi } from '../src/sync.js';
import { creaCopia, leggiCopia } from '../src/copia.js';

const base = { completed: ['l1-01'], cards: {}, topicsOpen: false };

test('vecchi dati: senza il campo tutto resta com\'era', () => {
  assert.deepEqual(sanitizzaProgressi(base), base);
  assert.deepEqual(unisciProgressi(base, base), base);
  assert.equal('ripasso' in creaCopia(base), false);
});

test('segnaRipasso salva la data e la ritrova alla riapertura; non torna indietro', () => {
  const m = new Map();
  const st = { getItem: (k) => m.get(k) ?? null, setItem: (k, v) => void m.set(k, v) };
  const p = createProgress(st);
  p.segnaRipasso('2027-01-02');
  p.segnaRipasso('2027-01-01');
  p.segnaRipasso('domani');
  p.impostaPartenza('l5');
  assert.equal(createProgress(st).get().ripasso, '2027-01-02');
});

test('un valore non valido si scarta senza perdere il resto', () => {
  assert.deepEqual(sanitizzaProgressi({ ...base, ripasso: 'ieri' }), base);
});

test('unione: vince la data più recente, anche se c\'è da una parte sola', () => {
  assert.equal(unisciProgressi({ ...base, ripasso: '2026-12-30' }, { ...base, ripasso: '2027-01-01' }).ripasso, '2027-01-01');
  assert.equal(unisciProgressi(base, { ...base, ripasso: '2027-01-01' }).ripasso, '2027-01-01');
  assert.equal(unisciProgressi({ ...base, ripasso: '2027-01-01' }, { ...base, ripasso: 'x' }).ripasso, '2027-01-01');
});

test('copia in un file: la data va e torna', () => {
  const r = leggiCopia(JSON.stringify(creaCopia({ ...base, ripasso: '2027-01-01' })));
  assert.equal(r.ok, true);
  assert.equal(r.dati.ripasso, '2027-01-01');
});
