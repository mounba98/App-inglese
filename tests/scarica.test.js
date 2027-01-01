import { test } from 'node:test';
import assert from 'node:assert/strict';
import {
  CACHE_AUDIO, chiaveAudio, byteDi, testoPeso, idLivello, valoriDi, statoScaricati, scaricaAudio, cancellaScaricati,
} from '../src/scarica.js';

const BASE = 'https://esempio.test/app/audio/';
const indice = { a: 'a.mp3?v=11&b=100', b: 'b.mp3?v=22&b=200', c: 'c.mp3?v=33&b=300' };

function cacheFinta({ piena = Infinity } = {}) {
  const m = new Map();
  return {
    m,
    async match(k) { return m.get(new URL(k, BASE).href)?.clone(); },
    async put(k, r) {
      if (m.size >= piena) throw Object.assign(new Error('pieno'), { name: 'QuotaExceededError' });
      m.set(new URL(k, BASE).href, r);
    },
    async keys() { return [...m.keys()].map((url) => ({ url })); },
    async delete(k) { return m.delete(new URL(k.url ?? k, BASE).href); },
  };
}
const ok = () => async () => new Response('suono', { status: 200, headers: { 'Content-Type': 'audio/mpeg' } });

test('chiave in cache: solo nome e impronta del contenuto, non il peso', () => {
  assert.equal(CACHE_AUDIO, 'inglese-audio-v1');
  assert.equal(chiaveAudio('a.mp3?v=11&b=100'), 'a.mp3?v=11');
  assert.equal(chiaveAudio('a.mp3'), 'a.mp3');
  assert.equal(byteDi('a.mp3?v=11&b=100'), 100);
  assert.equal(byteDi('a.mp3'), 0);
});

test('peso scritto per le persone', () => {
  assert.equal(testoPeso(0), '');
  assert.equal(testoPeso(200_000), 'meno di 1\u00a0MB');
  assert.equal(testoPeso(3_400_000), 'circa 4\u00a0MB');
});

test('audio di un livello: frasi e spiegazioni; senza elenco, tutti quelli dell\'indice', () => {
  const lv = { lessons: [{ id: 'l1', items: [{ id: 'a' }], teoria: { en: 'x' } }, { id: 'l2', items: [{ id: 'b' }] }] };
  assert.deepEqual(idLivello(lv), ['a', 'l1-teoria', 'b']);
  assert.deepEqual(valoriDi(indice, idLivello(lv)), [indice.a, indice.b]);
  assert.deepEqual(valoriDi(indice), Object.values(indice));
  assert.deepEqual(valoriDi({ x: 5 }), []);
});

test('scarica: salva con la chiave, salta quelli già presenti, con avanzamento e poche richieste insieme', async () => {
  const cache = cacheFinta();
  await cache.put(`${BASE}a.mp3?v=11`, new Response('x'));
  const chieste = [];
  let insieme = 0;
  let massimo = 0;
  const passi = [];
  const valori = Array.from({ length: 12 }, (_, i) => `f${i}.mp3?v=${i}&b=1`).concat(indice.a);
  const r = await scaricaAudio({
    valori, cache, base: BASE, onAvanzamento: (f, t) => passi.push([f, t]),
    fetchFn: async (url) => {
      chieste.push(url);
      massimo = Math.max(massimo, ++insieme);
      await new Promise((s) => setTimeout(s, 2));
      insieme -= 1;
      return new Response('suono');
    },
  });
  assert.equal(r.esito, 'ok');
  assert.equal(chieste.length, 12);
  assert.ok(massimo <= 4 && massimo > 1, `insieme: ${massimo}`);
  assert.equal(chieste[0], `${BASE}f0.mp3?v=0&scarica=1`, 'il service worker lo lascia passare');
  assert.ok(cache.m.has(`${BASE}f11.mp3?v=11`));
  assert.deepEqual(passi.at(-1), [13, 13]);
  assert.deepEqual(await statoScaricati(cache, BASE, valori), { presenti: 13, totale: 13, byteMancanti: 0 });
});

test('rete che cade: ci si ferma, quello che c\'è resta', async () => {
  const cache = cacheFinta();
  let n = 0;
  const r = await scaricaAudio({
    valori: valoriDi(indice), cache, base: BASE, concorrenza: 1,
    fetchFn: async () => { n += 1; if (n === 2) throw new TypeError('Failed to fetch'); return new Response('x'); },
  });
  assert.equal(r.esito, 'rete');
  assert.equal(r.fatti, 1);
  assert.equal(cache.m.size, 1);
  assert.equal(n, 2);
  assert.deepEqual(await statoScaricati(cache, BASE, valoriDi(indice)), { presenti: 1, totale: 3, byteMancanti: 500 });
});

test('spazio finito: esito «spazio»', async () => {
  const r = await scaricaAudio({ valori: valoriDi(indice), cache: cacheFinta({ piena: 1 }), base: BASE, concorrenza: 1, fetchFn: ok() });
  assert.deepEqual([r.esito, r.fatti], ['spazio', 1]);
});

test('file che il server non ha: si va avanti, esito «incompleto», niente errori salvati', async () => {
  const cache = cacheFinta();
  const r = await scaricaAudio({
    valori: valoriDi(indice), cache, base: BASE,
    fetchFn: async (u) => (u.includes('b.mp3') ? new Response('no', { status: 404 }) : new Response('x')),
  });
  assert.deepEqual([r.esito, r.fatti, cache.m.size], ['incompleto', 2, 2]);
});

test('annulla: si ferma senza chiedere altro', async () => {
  const ferma = new AbortController();
  let n = 0;
  const r = await scaricaAudio({
    valori: valoriDi(indice), cache: cacheFinta(), base: BASE, concorrenza: 1, segnale: ferma.signal,
    fetchFn: async () => { n += 1; ferma.abort(); throw Object.assign(new Error('x'), { name: 'AbortError' }); },
  });
  assert.deepEqual([r.esito, n], ['annullato', 1]);
});

test('cancella: toglie gli audio, tiene l\'elenco', async () => {
  const cache = cacheFinta();
  await cache.put(`${BASE}index.json`, new Response('{}'));
  await cache.put(`${BASE}a.mp3?v=11`, new Response('x'));
  await cancellaScaricati(cache);
  assert.deepEqual([...cache.m.keys()], [`${BASE}index.json`]);
});
