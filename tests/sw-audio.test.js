import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import vm from 'node:vm';

const leggi = (f) => readFileSync(new URL(`../${f}`, import.meta.url), 'utf8');
const BASE = 'https://esempio.test/app/';

// CacheStorage finta, condivisa tra le due versioni del service worker (come sul telefono).
function cacheStorage() {
  const tutte = new Map();
  const chiave = (k) => new URL(typeof k === 'string' ? k : k.url, BASE).pathname;
  return {
    tutte,
    async open(nome) {
      if (!tutte.has(nome)) tutte.set(nome, new Map());
      const m = tutte.get(nome);
      return {
        async addAll() {},
        async match(k) { return m.get(chiave(k))?.clone(); },
        async put(k, res) { m.set(chiave(k), res); },
      };
    },
    async keys() { return [...tutte.keys()]; },
    async delete(nome) { return tutte.delete(nome); },
  };
}

// Avvia sw.js con la versione data; «server» è il contenuto pubblicato, «httpCache» quella del browser.
function avvia(versione, caches, server, httpCache) {
  const eventi = {};
  const fetchFinto = async (req) => {
    if (req.cache !== 'no-cache' && httpCache.has(req.url)) return risposta(httpCache.get(req.url));
    const corpo = server.get(req.url);
    httpCache.set(req.url, corpo);
    return risposta(corpo);
  };
  function risposta(corpo) {
    const res = new Response(corpo, { status: 200 });
    const conTipo = (r) => Object.defineProperties(r, { type: { value: 'basic' }, clone: { value: () => conTipo(Response.prototype.clone.call(r)) } });
    return conTipo(res);
  }
  class RichiestaFinta {
    constructor(url, opts = {}) {
      this.url = new URL(url, BASE).href;
      this.cache = opts.cache || 'default';
      this.method = 'GET';
      this.headers = new Headers();
    }
  }
  const self = {
    location: new URL(BASE),
    registration: { scope: BASE },
    clients: { claim: async () => {} },
    skipWaiting: async () => {},
    addEventListener: (nome, fn) => { eventi[nome] = fn; },
  };
  const ctx = { self, caches, fetch: fetchFinto, Request: RichiestaFinta, Response, URL, Headers, importScripts: () => vm.runInContext(leggi('src/range.js'), ctx) };
  vm.createContext(ctx);
  vm.runInContext(leggi('sw.js').replace('__VERSIONE__', versione), ctx);
  const attendi = async (nome) => { let p; eventi[nome]({ waitUntil: (x) => { p = x; } }); await p; };
  return {
    async installaEAttiva() { await attendi('install'); await attendi('activate'); },
    async ascolta(file) {
      let p;
      eventi.fetch({ request: new RichiestaFinta(`audio/${file}`), respondWith: (x) => { p = x; } });
      return (await p).text();
    },
  };
}

test('dopo un aggiornamento il telefono sente il testo nuovo, e la cache vecchia sparisce', async () => {
  const caches = cacheStorage();
  const url = `${BASE}audio/a.mp3`;
  const server = new Map([[url, 'flat']]);
  const httpCache = new Map();

  const v1 = avvia('v1', caches, server, httpCache);
  await v1.installaEAttiva();
  assert.equal(await v1.ascolta('a.mp3'), 'flat');

  server.set(url, 'apartment'); // nuova pubblicazione, stesso id; la cache HTTP ha ancora il vecchio
  assert.equal(await v1.ascolta('a.mp3'), 'flat', 'fino all\'aggiornamento resta coerente con i contenuti vecchi');

  const v2 = avvia('v2', caches, server, httpCache);
  await v2.installaEAttiva();
  assert.equal(await v2.ascolta('a.mp3'), 'apartment');
  assert.deepEqual(await caches.keys(), ['inglese-v2']);
});
