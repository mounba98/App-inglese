import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import vm from 'node:vm';

const leggi = (f) => readFileSync(new URL(`../${f}`, import.meta.url), 'utf8');
const BASE = 'https://esempio.test/app/';

// CacheStorage finta, condivisa tra le versioni del service worker (come sul telefono).
const assoluto = (k) => new URL(typeof k === 'string' ? k : k.url, BASE).href;

function cacheStorage() {
  const tutte = new Map();
  return {
    tutte,
    async open(nome) {
      if (!tutte.has(nome)) tutte.set(nome, new Map());
      const m = tutte.get(nome);
      return {
        async addAll() {},
        async match(k) { return m.get(assoluto(k))?.clone(); },
        async put(k, res) { m.set(assoluto(k), res); },
        async keys() { return [...m.keys()].map((url) => ({ url })); },
        async delete(k) { return m.delete(assoluto(k)); },
      };
    },
    async keys() { return [...tutte.keys()]; },
    async delete(nome) { return tutte.delete(nome); },
  };
}

function risposta(corpo, status = 200) {
  const res = new Response(corpo, { status });
  const conTipo = (r) => Object.defineProperties(r, { type: { value: 'basic' }, clone: { value: () => conTipo(Response.prototype.clone.call(r)) } });
  return conTipo(res);
}

// Il sito pubblicato: percorso senza query → contenuto (GitHub Pages ignora la query).
function sito() {
  const file = new Map();
  const s = { file, richieste: [], rete: true, httpCache: new Map() };
  s.fetch = async (req) => {
    const url = assoluto(req);
    s.richieste.push(url);
    if (!s.rete) throw new TypeError('senza rete');
    if (req.cache !== 'no-cache' && s.httpCache.has(url)) return risposta(s.httpCache.get(url));
    const u = new URL(url);
    u.search = '';
    if (!file.has(u.href)) return risposta('non trovato', 404);
    s.httpCache.set(url, file.get(u.href));
    return risposta(file.get(u.href));
  };
  // Pubblica corso e audio: { id: [testo, suono] }.
  s.pubblica = (frasi) => {
    const levels = [{ lessons: [{ id: 'l', items: Object.entries(frasi).map(([id, [en]]) => ({ id, en })) }] }];
    file.set(`${BASE}content/levels.json`, JSON.stringify(levels));
    file.set(`${BASE}content/topics.json`, '[]');
    const indice = {};
    for (const [id, [en, suono]] of Object.entries(frasi)) {
      file.set(`${BASE}audio/${id}.mp3`, suono);
      indice[id] = `${id}.mp3?v=${Buffer.from(en).toString('hex')}&b=${suono.length}`;
    }
    file.set(`${BASE}audio/index.json`, JSON.stringify(indice));
    return indice;
  };
  return s;
}

function avvia(versione, caches, server) {
  const eventi = {};
  class RichiestaFinta {
    constructor(url, opts = {}) {
      this.url = new URL(url, BASE).href;
      this.cache = opts.cache || 'default';
      this.method = 'GET';
      this.headers = new Headers(opts.headers);
    }
  }
  const self = {
    location: new URL(BASE),
    registration: { scope: BASE },
    clients: { claim: async () => {} },
    skipWaiting: async () => {},
    addEventListener: (nome, fn) => { eventi[nome] = fn; },
  };
  const ctx = {
    self, caches, fetch: server.fetch, Request: RichiestaFinta, Response, URL, Headers, setTimeout, clearTimeout, AbortController,
    importScripts: () => vm.runInContext(leggi('src/range.js'), ctx),
  };
  vm.createContext(ctx);
  vm.runInContext(leggi('sw.js').replace('__VERSIONE__', versione), ctx);
  const attendi = async (nome) => { let p; eventi[nome]({ waitUntil: (x) => { p = x; } }); await p; };
  const chiedi = async (percorso, opts) => {
    let p;
    const attese = [];
    eventi.fetch({ request: new RichiestaFinta(percorso, opts), respondWith: (x) => { p = x; }, waitUntil: (x) => attese.push(x) });
    const res = await p;
    await Promise.all(attese);
    return res;
  };
  return {
    chiedi,
    async installaEAttiva() {
      await attendi('install');
      // addAll finto: i contenuti del corso si copiano a mano nella cache della versione.
      const c = await caches.open(`inglese-${versione}`);
      for (const f of ['content/levels.json', 'content/topics.json']) {
        const corpo = server.file.get(`${BASE}${f}`);
        if (corpo !== undefined) await c.put(`./${f}`, risposta(corpo));
      }
      await attendi('activate');
    },
    async ascolta(valore) { return (await chiedi(`audio/${valore}`)).text(); },
  };
}

const salvati = (caches) => [...(caches.tutte.get('inglese-audio-v1')?.keys() ?? [])].map((u) => u.slice(BASE.length)).filter((u) => !u.endsWith('index.json')).sort();

test('dopo un aggiornamento gli audio ascoltati si sentono ancora senza internet', async () => {
  const caches = cacheStorage();
  const server = sito();
  const i1 = server.pubblica({ a: ['flat', 'suono-flat'] });
  const v1 = avvia('v1', caches, server);
  await v1.installaEAttiva();
  assert.equal(await v1.ascolta(i1.a), 'suono-flat');

  const v2 = avvia('v2', caches, server);
  await v2.installaEAttiva();
  server.rete = false;
  assert.equal(await v2.ascolta(i1.a), 'suono-flat');
  assert.deepEqual(JSON.parse(await (await v2.chiedi('audio/index.json')).text()), i1, 'anche l\'elenco resta');
  assert.deepEqual((await caches.keys()).sort(), ['inglese-audio-v1', 'inglese-v2']);
});

test('testo cambiato: indirizzo nuovo, si sente quello nuovo e il vecchio si toglie', async () => {
  const caches = cacheStorage();
  const server = sito();
  const i1 = server.pubblica({ a: ['flat', 'suono-flat'], b: ['dog', 'suono-dog'] });
  const v1 = avvia('v1', caches, server);
  await v1.installaEAttiva();
  await v1.ascolta(i1.a);
  await v1.ascolta(i1.b);

  const i2 = server.pubblica({ a: ['apartment', 'suono-apartment'], b: ['dog', 'suono-dog'] }); // la cache HTTP ha ancora il vecchio
  const v2 = avvia('v2', caches, server);
  await v2.installaEAttiva();
  assert.equal(salvati(caches).length, 1, 'resta solo quello ancora buono');
  assert.equal(await v2.ascolta(i2.a), 'suono-apartment');
  assert.equal(await v2.ascolta(i2.b), 'suono-dog');
  assert.equal(salvati(caches).length, 2);
});

test('l\'elenco nuovo dalla rete toglie gli audio che non ci sono più; un elenco vuoto no', async () => {
  const caches = cacheStorage();
  const server = sito();
  const i1 = server.pubblica({ a: ['x', 'sx'], b: ['y', 'sy'] });
  const v1 = avvia('v1', caches, server);
  await v1.installaEAttiva();
  await v1.ascolta(i1.a);
  await v1.ascolta(i1.b);
  server.file.set(`${BASE}audio/index.json`, '{}');
  await v1.chiedi('audio/index.json');
  assert.equal(salvati(caches).length, 2);
  server.pubblica({ a: ['x', 'sx'] });
  await v1.chiedi('audio/index.json');
  assert.deepEqual(salvati(caches), [`audio/a.mp3?v=${Buffer.from('x').toString('hex')}`]);
});

test('primo passaggio: gli audio della cache della versione vecchia si tengono se il testo è lo stesso', async () => {
  const caches = cacheStorage();
  const server = sito();
  // Come lascia il telefono il service worker di prima: chiave senza impronta, dentro la cache di versione.
  const vecchia = await caches.open('inglese-v0');
  for (const [k, corpo] of [
    ['./content/levels.json', JSON.stringify([{ lessons: [{ id: 'l', items: [{ id: 'a', en: 'x' }, { id: 'b', en: 'cat' }, { id: 'c', en: 'z' }] }] }])],
    ['./content/topics.json', '[]'],
    ['audio/a.mp3', 'sx'], ['audio/b.mp3', 'sc'], ['audio/c.mp3', 'corto'],
  ]) await vecchia.put(k, risposta(corpo));
  const indice = server.pubblica({ a: ['x', 'sx'], b: ['hat', 'sh'], c: ['z', 'un suono rifatto'] });
  const v1 = avvia('v1', caches, server);
  await v1.installaEAttiva();
  assert.deepEqual(salvati(caches), [`audio/a.mp3?v=${Buffer.from('x').toString('hex')}`]);
  server.rete = false;
  assert.equal(await v1.ascolta(indice.a), 'sx');
  assert.equal(await v1.ascolta('a.mp3'), 'sx', 'anche la pagina di prima, senza impronta');
});

test('Range: dall\'audio salvato si risponde 206', async () => {
  const caches = cacheStorage();
  const server = sito();
  const i = server.pubblica({ a: ['x', '0123456789'] });
  const v1 = avvia('v1', caches, server);
  await v1.installaEAttiva();
  await v1.ascolta(i.a);
  server.rete = false;
  const res = await v1.chiedi(`audio/${i.a}`, { headers: { range: 'bytes=2-4' } });
  assert.equal(res.status, 206);
  assert.equal(await res.text(), '234');
});

test('memoria piena: l\'audio si sente lo stesso', async () => {
  const caches = cacheStorage();
  const server = sito();
  const i = server.pubblica({ a: ['x', 'sx'] });
  const v1 = avvia('v1', caches, server);
  await v1.installaEAttiva();
  const apri = caches.open.bind(caches);
  caches.open = async (n) => ({ ...(await apri(n)), put: async () => { throw new Error('pieno'); } });
  assert.equal(await v1.ascolta(i.a), 'sx');
});

test('le richieste di «Scarica gli audio» non le tocca: la pagina salva da sé', async () => {
  const v1 = avvia('v1', cacheStorage(), sito());
  assert.equal(await v1.chiedi('audio/a.mp3?v=1&scarica=1'), undefined);
});
