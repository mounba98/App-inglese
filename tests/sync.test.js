import test from 'node:test';
import assert from 'node:assert/strict';
import { generaCodice, normalizzaCodice, unisciProgressi, createSync, ALFABETO } from '../src/sync.js';

const RE = /^[A-HJ-NP-Z2-9]{4}-[A-HJ-NP-Z2-9]{4}-[A-HJ-NP-Z2-9]{4}$/;

test('alfabeto: 32 simboli, senza I, O, 0, 1', () => {
  assert.equal(ALFABETO.length, 32);
  assert.equal(new Set(ALFABETO).size, 32);
  assert.ok(!/[IO01]/.test(ALFABETO));
});

test('generaCodice: formato giusto e usa i byte dati', () => {
  assert.equal(generaCodice(() => new Uint8Array(12)), 'AAAA-AAAA-AAAA');
  assert.equal(generaCodice(() => new Uint8Array(12).fill(255)), '9999-9999-9999');
  for (let i = 0; i < 200; i++) {
    const c = generaCodice((n) => Uint8Array.from({ length: n }, () => Math.floor(Math.random() * 256)));
    assert.match(c, RE);
  }
});

test('normalizzaCodice: maiuscole, spazi, trattini mancanti', () => {
  assert.equal(normalizzaCodice('k7m2-9qxa-rt4p'), 'K7M2-9QXA-RT4P');
  assert.equal(normalizzaCodice('  K7M29QXART4P '), 'K7M2-9QXA-RT4P');
  assert.equal(normalizzaCodice('K7M2 9QXA RT4P'), 'K7M2-9QXA-RT4P');
  assert.equal(normalizzaCodice('K7M2-9QXA-RT4P'), 'K7M2-9QXA-RT4P');
});

test('normalizzaCodice: rifiuta lunghezze e caratteri fuori alfabeto', () => {
  for (const bad of ['', 'K7M2-9QXA', 'K7M2-9QXA-RT4P-AAAA', 'K7M2-9QXA-RT4I', 'K7M2-9QXA-RT4O', 'K7M2-9QXA-RT40', 'K7M2-9QXA-RT41', 'K7M2-9QXA-RT4!', null, undefined, 5]) {
    assert.equal(normalizzaCodice(bad), null, String(bad));
  }
});

const A = { completed: ['l1-01', 'l1-02'], cards: { x: { box: 2, due: '2026-11-20' }, y: { box: 3, due: '2026-11-25' }, solo: { box: 1, due: '2026-11-01' } }, topicsOpen: false };
const B = { completed: ['l1-02', 'l1-03'], cards: { x: { box: 4, due: '2026-12-01' }, y: { box: 5, due: '2026-11-25' }, altra: { box: 2, due: '2026-11-02' } }, topicsOpen: true };

test('unisciProgressi: unione, carta con due più recente, parità -> box più alto, topicsOpen or', () => {
  const m = unisciProgressi(A, B);
  assert.deepEqual(m.completed, ['l1-01', 'l1-02', 'l1-03']);
  assert.deepEqual(m.cards.x, { box: 4, due: '2026-12-01' });
  assert.deepEqual(m.cards.y, { box: 5, due: '2026-11-25' });
  assert.deepEqual(m.cards.solo, { box: 1, due: '2026-11-01' });
  assert.deepEqual(m.cards.altra, { box: 2, due: '2026-11-02' });
  assert.equal(m.topicsOpen, true);
});

test('unisciProgressi: commutativa nel contenuto, idempotente, non muta gli ingressi', () => {
  const copia = JSON.stringify([A, B]);
  const ab = unisciProgressi(A, B);
  const ba = unisciProgressi(B, A);
  assert.deepEqual([...ab.completed].sort(), [...ba.completed].sort());
  assert.deepEqual(ab.cards, ba.cards);
  assert.equal(ab.topicsOpen, ba.topicsOpen);
  assert.deepEqual(unisciProgressi(ab, ab), ab);
  assert.equal(JSON.stringify([A, B]), copia);
  ab.cards.x.box = 99;
  assert.equal(B.cards.x.box, 4);
});

test('unisciProgressi: ingressi mancanti o strani', () => {
  assert.deepEqual(unisciProgressi(null, undefined), { completed: [], cards: {}, topicsOpen: false });
  assert.deepEqual(unisciProgressi(A, null).completed, A.completed);
});

const resp = (status, body) => ({ ok: status >= 200 && status < 300, status, json: async () => body });

test('createSync.salva: manda la richiesta giusta e dà true con 204', async () => {
  const calls = [];
  const s = createSync({ url: 'https://p.supabase.co/', chiave: 'KEY', fetchFn: async (u, o) => { calls.push([u, o]); return resp(204); } });
  assert.equal(await s.salva('AAAA-AAAA-AAAA', { completed: [] }), true);
  const [u, o] = calls[0];
  assert.equal(u, 'https://p.supabase.co/rest/v1/rpc/salva_progressi');
  assert.equal(o.method, 'POST');
  assert.equal(o.headers.apikey, 'KEY');
  assert.equal(o.headers['Content-Type'], 'application/json');
  assert.deepEqual(JSON.parse(o.body), { p_codice: 'AAAA-AAAA-AAAA', p_dati: { completed: [] } });
});

test('createSync.salva: false con 400, con rete caduta, mai eccezioni', async () => {
  assert.equal(await createSync({ url: 'https://p', chiave: 'k', fetchFn: async () => resp(400) }).salva('x', {}), false);
  assert.equal(await createSync({ url: 'https://p', chiave: 'k', fetchFn: async () => { throw new TypeError('offline'); } }).salva('x', {}), false);
});

test('createSync.carica: dati, null per codice sconosciuto, ok:false su errori', async () => {
  const mk = (f) => createSync({ url: 'https://p', chiave: 'k', fetchFn: f });
  const dati = { completed: ['a'] };
  assert.deepEqual(await mk(async () => resp(200, dati)).carica('C'), { ok: true, dati });
  assert.deepEqual(await mk(async () => resp(200, null)).carica('C'), { ok: true, dati: null });
  assert.deepEqual(await mk(async () => resp(500, null)).carica('C'), { ok: false });
  assert.deepEqual(await mk(async () => { throw new Error('x'); }).carica('C'), { ok: false });
  assert.deepEqual(await mk(async () => resp(200, [1])).carica('C'), { ok: false });
  assert.deepEqual(await mk(async () => ({ ok: true, json: async () => { throw new Error('json'); } })).carica('C'), { ok: false });
});

test('createSync: timeout interrompe la richiesta', async () => {
  const s = createSync({
    url: 'https://p', chiave: 'k', timeoutMs: 20,
    fetchFn: (u, o) => new Promise((_, rej) => o.signal.addEventListener('abort', () => rej(new Error('abort')))),
  });
  assert.deepEqual(await s.carica('C'), { ok: false });
  assert.equal(await s.salva('C', {}), false);
});

test('createSync.elimina: chiama elimina_progressi con il codice; true con 204 e 200, false con errori, mai eccezioni', async () => {
  const calls = [];
  const s = createSync({ url: 'https://p.supabase.co/', chiave: 'KEY', fetchFn: async (u, o) => { calls.push([u, o]); return resp(204); } });
  assert.equal(await s.elimina('AAAA-AAAA-AAAA'), true);
  const [u, o] = calls[0];
  assert.equal(u, 'https://p.supabase.co/rest/v1/rpc/elimina_progressi');
  assert.equal(o.method, 'POST');
  assert.equal(o.headers.apikey, 'KEY');
  assert.deepEqual(JSON.parse(o.body), { p_codice: 'AAAA-AAAA-AAAA' });
  const mk = (f) => createSync({ url: 'https://p', chiave: 'k', fetchFn: f });
  assert.equal(await mk(async () => resp(200)).elimina('C'), true);
  assert.equal(await mk(async () => resp(404)).elimina('C'), false);
  assert.equal(await mk(async () => resp(500)).elimina('C'), false);
  assert.equal(await mk(async () => { throw new TypeError('offline'); }).elimina('C'), false);
  assert.equal(await mk(async () => null).elimina('C'), false);
});
