// La data del telefono può essere sbagliata (avanti di mesi o anni) e poi tornare giusta:
// le parole studiate in quel periodo non devono sparire dal ripasso.
import test from 'node:test';
import assert from 'node:assert/strict';
import { dueCards, giorniFermi, nextReview } from '../src/srs.js';
import { createProgress } from '../src/progress.js';

const OGGI = '2027-01-20';
const memoria = () => {
  const m = new Map();
  return { getItem: (k) => m.get(k) ?? null, setItem: (k, v) => void m.set(k, v) };
};

test('una carta «risposta nel futuro» torna subito nel ripasso, senza cambiare com\'è salvata', () => {
  const cards = { futura: { box: 2, due: '2030-06-02' }, sana: { box: 5, due: '2027-02-03' } };
  assert.deepEqual(dueCards(cards, OGGI), ['futura']);
  assert.deepEqual(cards.futura, { box: 2, due: '2030-06-02' });
});

test('viaggiare verso ovest non anticipa il ripasso: un giorno di differenza è normale', () => {
  const cards = { a: nextReview({ box: 1 }, true, '2027-01-21'), b: nextReview({ box: 4 }, true, '2027-01-21') };
  assert.deepEqual(dueCards(cards, OGGI), []);
});

test('le parole dovute oggi per davvero e quelle «nel futuro» stanno insieme, dopo le più vecchie', () => {
  const cards = { futura: { box: 3, due: '2030-01-01' }, oggi: { box: 1, due: OGGI }, vecchia: { box: 2, due: '2027-01-02' } };
  assert.deepEqual(dueCards(cards, OGGI), ['vecchia', 'oggi', 'futura']);
});

test('i giorni fermi non contano le risposte «nel futuro»', () => {
  assert.equal(giorniFermi({ a: nextReview({ box: 1 }, true, '2027-01-10'), b: nextReview({ box: 1 }, true, '2030-06-01') }, OGGI), 10);
  assert.equal(giorniFermi({ b: nextReview({ box: 1 }, true, '2030-06-01') }, OGGI), null);
});

test('un ripasso segnato con la data sbagliata non blocca per sempre quello di oggi', () => {
  const st = memoria();
  const p = createProgress(st);
  p.segnaRipasso('2030-06-01');
  p.segnaRipasso(OGGI);
  assert.equal(createProgress(st).get().ripasso, OGGI);
});
