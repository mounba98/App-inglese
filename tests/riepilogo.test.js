import test from 'node:test';
import assert from 'node:assert/strict';
import { argomentoDaContinuare, prossimaLezione, argomentiRimasti, totali } from '../src/riepilogo.js';
import { rigaTotali, ripassaAltre, ripassatoOggi } from '../src/testi.js';

const lez = (id, items = [], extra = {}) => ({ id, title: id, items: items.map((i) => ({ id: i })), ...extra });
const topics = [
  { id: 'a', title: 'A', lessons: [lez('a1'), lez('a2'), lez('a3')] },
  { id: 'b', title: 'B', lessons: [lez('b1'), lez('b2')] },
  { id: 'c', title: 'C', lessons: [lez('c1')] },
];

test('argomentoDaContinuare: solo argomenti cominciati e non finiti', () => {
  assert.equal(argomentoDaContinuare(topics, []), null);
  assert.equal(argomentoDaContinuare(topics, ['l1-01', 'c1']), null, 'un argomento finito non si continua');
  assert.equal(argomentoDaContinuare(topics, ['a1']).topic.id, 'a');
  assert.deepEqual([argomentoDaContinuare(topics, ['a1']).fatte, argomentoDaContinuare(topics, ['a1']).totale], [1, 3]);
});

test('argomentoDaContinuare: tra più argomenti, quello con la lezione finita per ultima', () => {
  assert.equal(argomentoDaContinuare(topics, ['a1', 'b1']).topic.id, 'b');
  assert.equal(argomentoDaContinuare(topics, ['b1', 'a1']).topic.id, 'a');
  assert.equal(argomentoDaContinuare(topics, ['a1', 'b1', 'a2']).topic.id, 'a');
});

test('prossimaLezione: la prima da fare dopo questa, poi quelle prima; null se finite', () => {
  const a = topics[0];
  assert.equal(prossimaLezione(a, 'a1', ['a1']).id, 'a2');
  assert.equal(prossimaLezione(a, 'a1', ['a1', 'a2']).id, 'a3');
  assert.equal(prossimaLezione(a, 'a3', ['a3']).id, 'a1');
  assert.equal(prossimaLezione(a, 'a2', ['a1', 'a2', 'a3']), null);
});

test('argomentiRimasti: quelli con almeno una lezione da fare', () => {
  assert.equal(argomentiRimasti(topics, []), 3);
  assert.equal(argomentiRimasti(topics, ['c1', 'b1']), 2);
  assert.equal(argomentiRimasti(topics, ['a1', 'a2', 'a3', 'b1', 'b2', 'c1']), 0);
});

test('totali: parole con una carta e lezioni fatte che esistono ancora (l\'ascolto non dà parole)', () => {
  const groups = [{ lessons: [lez('l1-01', ['x'], { tipo: 'ascolto' }), lez('l1-02', ['y', 'z'])] }];
  const stato = { completed: ['l1-01', 'l1-02', 'sparita'], cards: { x: {}, y: {}, z: {}, via: {} } };
  assert.deepEqual(totali(stato, groups), { parole: 2, lezioni: 2 });
});

test('rigaTotali: singolare, plurale, niente a zero', () => {
  assert.equal(rigaTotali(204, 31), '204 parole studiate · 31 lezioni fatte');
  assert.equal(rigaTotali(1, 1), '1 parola studiata · 1 lezione fatta');
  assert.equal(rigaTotali(0, 1), '1 lezione fatta');
  assert.equal(rigaTotali(0, 0), '');
});

test('ripassaAltre: al massimo il numero della sessione, o quelle che restano', () => {
  assert.equal(ripassaAltre(30, 8), 'Ripassa altre 8');
  assert.equal(ripassaAltre(3, 8), 'Ripassa altre 3');
  assert.equal(ripassaAltre(1, 8), 'Ripassa un\'altra parola');
});

test('ripassatoOggi: solo con la data di oggi', () => {
  assert.equal(ripassatoOggi({ ripasso: '2027-01-01' }, '2027-01-01'), true);
  assert.equal(ripassatoOggi({ ripasso: '2026-12-31' }, '2027-01-01'), false);
  assert.equal(ripassatoOggi({}, '2027-01-01'), false);
});
