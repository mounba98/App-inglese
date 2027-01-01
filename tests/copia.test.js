import test from 'node:test';
import assert from 'node:assert/strict';
import { creaCopia, leggiCopia, nomeFileCopia, riassuntoCopia, MAX_BYTE_COPIA, MAX_ELEMENTI, FORMATO_COPIA } from '../src/copia.js';
import { unisciProgressi } from '../src/sync.js';

const stato = { completed: ['l1-01', 'l3-01'], cards: { 'l3-01-hello': { box: 2, due: '2026-12-25' } }, topicsOpen: true };

test('creaCopia: solo lezioni, carte, argomenti e il marcatore di formato; niente nome né codice', () => {
  const c = creaCopia({ ...stato, nome: 'Anna', codice: 'K7M2-9QXA-RT4P' });
  assert.deepEqual(Object.keys(c).sort(), ['cards', 'completed', 'formato', 'topicsOpen', 'versione']);
  assert.equal(c.formato, FORMATO_COPIA);
  assert.equal(c.versione, 1);
  assert.deepEqual(c.completed, stato.completed);
  assert.deepEqual(c.cards, stato.cards);
  assert.equal(c.topicsOpen, true);
  assert.ok(!JSON.stringify(c).includes('Anna'));
  assert.ok(!JSON.stringify(c).includes('K7M2'));
});

test('leggiCopia: una copia creata si rilegge identica', () => {
  const r = leggiCopia(JSON.stringify(creaCopia(stato)));
  assert.equal(r.ok, true);
  assert.deepEqual(r.dati, stato);
});

test('leggiCopia: file sbagliati, con motivo gentile', () => {
  const brutti = [
    ['', 'non-valido'], ['{non json', 'non-valido'], ['[]', 'non-valido'], ['5', 'non-valido'], ['null', 'non-valido'],
    [JSON.stringify({ completed: [], cards: {} }), 'formato'],
    [JSON.stringify({ formato: 'altro', versione: 1, completed: [], cards: {} }), 'formato'],
    [JSON.stringify({ formato: FORMATO_COPIA, versione: 99, completed: [], cards: {} }), 'versione'],
    [JSON.stringify({ formato: FORMATO_COPIA, versione: 1, completed: 'x', cards: {} }), 'non-valido'],
    [JSON.stringify({ formato: FORMATO_COPIA, versione: 1, completed: [1], cards: {} }), 'non-valido'],
    [JSON.stringify({ formato: FORMATO_COPIA, versione: 1, completed: [], cards: [] }), 'non-valido'],
    [JSON.stringify({ formato: FORMATO_COPIA, versione: 1, completed: [], cards: { a: { box: 9, due: '2026-12-25' } } }), 'non-valido'],
    [JSON.stringify({ formato: FORMATO_COPIA, versione: 1, completed: [], cards: { a: { box: 2, due: 'ieri' } } }), 'non-valido'],
    [JSON.stringify({ formato: FORMATO_COPIA, versione: 1, completed: [], cards: {}, topicsOpen: 'si' }), 'non-valido'],
  ];
  for (const [testo, motivo] of brutti) {
    const r = leggiCopia(testo);
    assert.equal(r.ok, false, testo);
    assert.equal(r.motivo, motivo, testo);
    assert.ok(typeof r.messaggio === 'string' && r.messaggio.length > 10, testo);
  }
});

test('leggiCopia: troppo grande', () => {
  const r = leggiCopia(' '.repeat(MAX_BYTE_COPIA + 1));
  assert.equal(r.ok, false);
  assert.equal(r.motivo, 'troppo-grande');
});

test('leggiCopia: troppi elementi o id enormi sono respinti', () => {
  const molti = Array.from({ length: MAX_ELEMENTI + 1 }, (_, i) => `x${i}`);
  assert.equal(leggiCopia(JSON.stringify({ formato: FORMATO_COPIA, versione: 1, completed: molti, cards: {} })).ok, false);
  assert.equal(leggiCopia(JSON.stringify({ formato: FORMATO_COPIA, versione: 1, completed: ['a'.repeat(500)], cards: {} })).ok, false);
});

test('riprendere una copia non fa perdere nulla: unione con i progressi attuali', () => {
  const attuali = { completed: ['l1-02'], cards: { 'l3-01-hello': { box: 4, due: '2026-12-30' }, solo: { box: 1, due: '2026-12-01' } }, topicsOpen: false };
  const r = leggiCopia(JSON.stringify(creaCopia(stato)));
  const unito = unisciProgressi(attuali, r.dati);
  assert.deepEqual(unito.completed.sort(), ['l1-01', 'l1-02', 'l3-01']);
  assert.equal(unito.cards['l3-01-hello'].box, 4);
  assert.ok(unito.cards.solo);
  assert.equal(unito.topicsOpen, true);
});

test('nome del file e riassunto', () => {
  assert.equal(nomeFileCopia(new Date(2026, 11, 22)), 'progressi-inglese-2026-12-22.json');
  assert.equal(riassuntoCopia(stato), '2 lezioni e 1 parola da ripassare');
  assert.equal(riassuntoCopia({ completed: ['a'], cards: { x: {}, y: {} } }), '1 lezione e 2 parole da ripassare');
});
