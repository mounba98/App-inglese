// Rete cattiva e aggiornamenti: il service worker non salva mai risposte sbagliate e aspetta il via.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import vm from 'node:vm';
import { scaricaAudio } from '../src/scarica.js';

const leggi = (f) => readFileSync(new URL(`../${f}`, import.meta.url), 'utf8');
const BASE = 'https://esempio.test/app/';
const ASSETS = [...leggi('sw.js').match(/const ASSETS = \[([\s\S]*?)\];/)[1].matchAll(/'([^']+)'/g)].map((m) => m[1]);
const assoluto = (k) => new URL(typeof k === 'string' ? k : k.url, BASE).href;

const TIPI = { js: 'application/javascript', json: 'application/json', webmanifest: 'application/manifest+json', css: 'text/css', svg: 'image/svg+xml', png: 'image/png', html: 'text/html', mp3: 'audio/mpeg' };
function risposta(corpo, tipo, status = 200) {
  const vesti = (r) => Object.defineProperties(r, { type: { value: 'basic' }, clone: { value: () => vesti(Response.prototype.clone.call(r)) } });
  return vesti(new Response(corpo, { status, headers: { 'Content-Type': tipo } }));
}
const PORTALE = () => risposta('<!doctype html><title>Wi-Fi</title>', 'text/html; charset=utf-8');
// Il sito vero, con i file del repository; «guasti» cambia la risposta di un percorso.
function buona(url) {
  const p = new URL(url).pathname.slice('/app/'.length) || 'index.html';
  if (p === 'audio/index.json') return risposta('{"a":"a.mp3?v=1&b=2"}', TIPI.json);
  if (p.startsWith('audio/')) return risposta('sx', TIPI.mp3);
  return risposta(readFileSync(new URL(`../${p}`, import.meta.url)), TIPI[p.split('.').pop()]);
}

function avvia() {
  const tutte = new Map();
  const s = { tutte, guasti: {}, saltate: 0, eventi: {} };
  s.fetch = async (req) => {
    const url = assoluto(req);
    const p = new URL(url).pathname.slice('/app/'.length);
    if (p in s.guasti) {
      if (s.guasti[p] === 'rete') throw new TypeError('senza rete');
      return s.guasti[p]();
    }
    return buona(url);
  };
  const caches = {
    async open(nome) {
      if (!tutte.has(nome)) tutte.set(nome, new Map());
      const m = tutte.get(nome);
      return {
        async addAll(richieste) {
          const risposte = await Promise.all(richieste.map((r) => s.fetch(r)));
          if (risposte.some((r) => !r.ok)) throw new TypeError('addAll');
          richieste.forEach((r, i) => m.set(assoluto(r), risposte[i]));
        },
        async match(k) { return m.get(assoluto(k))?.clone(); },
        async put(k, res) { m.set(assoluto(k), res); },
        async keys() { return [...m.keys()].map((url) => ({ url })); },
        async delete(k) { return m.delete(assoluto(k)); },
      };
    },
    async keys() { return [...tutte.keys()]; },
    async delete(nome) { return tutte.delete(nome); },
  };
  class Richiesta {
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
    addEventListener: (nome, fn) => { s.eventi[nome] = fn; },
    skipWaiting: async () => { s.saltate += 1; },
    clients: { claim: async () => {} },
  };
  const ctx = vm.createContext({ self, caches, fetch: s.fetch, Request: Richiesta, Response, URL, Headers, Promise, setTimeout, clearTimeout, AbortController });
  ctx.importScripts = (f) => vm.runInContext(leggi(f.replace('./', '')), ctx);
  vm.runInContext(leggi('sw.js').replace('__VERSIONE__', 'v'), ctx);
  s.installa = () => { let p; s.eventi.install({ waitUntil: (x) => { p = x; } }); return p; };
  s.chiedi = async (path) => {
    let risposta_; const attese = [];
    s.eventi.fetch({ request: new Richiesta(path), respondWith: (p) => { risposta_ = p; }, waitUntil: (x) => attese.push(x) });
    const res = await risposta_;
    await Promise.all(attese);
    return res;
  };
  return s;
}

test('installazione: con il sito sano si salva tutto, e non si passa davanti alla versione in uso', async () => {
  const s = avvia();
  await s.installa();
  assert.equal(s.tutte.get('inglese-v').size, ASSETS.length);
  assert.equal(s.saltate, 0, 'skipWaiting solo quando lo chiede la persona');
  s.eventi.message({ data: 'altro' });
  assert.equal(s.saltate, 0);
  s.eventi.message({ data: 'aggiorna' });
  assert.equal(s.saltate, 1);
});

for (const [nome, percorso, guasto] of [
  ['la pagina del Wi-Fi al posto di un file JS', 'src/srs.js', PORTALE],
  ['la pagina del Wi-Fi al posto di un contenuto', 'content/topics.json', PORTALE],
  ['la pagina del Wi-Fi al posto di index.html', 'index.html', PORTALE],
  ['la pagina del Wi-Fi al posto del foglio di stile', 'styles.css', PORTALE],
  ['un contenuto rotto', 'content/levels.json', () => risposta('[{"id":', TIPI.json)],
  ['un 500', 'src/app.js', () => risposta('errore', 'text/html', 500)],
  ['la rete che cade', 'content/topics.json', 'rete'],
]) {
  test(`installazione fallita, niente di salvato: ${nome}`, async () => {
    const s = avvia();
    s.guasti[percorso] = guasto;
    await assert.rejects(s.installa());
    assert.equal(s.tutte.get('inglese-v')?.size ?? 0, 0);
  });
}

test('elenco audio: la pagina del Wi-Fi o un errore non sostituiscono la copia salvata', async () => {
  const s = avvia();
  const buono = await (await s.chiedi('audio/index.json')).json();
  for (const guasto of [PORTALE, () => risposta('no', 'text/html', 500)]) {
    s.guasti['audio/index.json'] = guasto;
    assert.deepEqual(await (await s.chiedi('audio/index.json')).json(), buono);
  }
});

test('audio: la pagina del Wi-Fi non viene salvata come audio', async () => {
  const s = avvia();
  await s.chiedi('audio/index.json');
  s.guasti['audio/a.mp3'] = PORTALE;
  await s.chiedi('audio/a.mp3?v=1&b=2');
  delete s.guasti['audio/a.mp3'];
  assert.equal(await (await s.chiedi('audio/a.mp3?v=1&b=2')).text(), 'sx');
});

test('«Scarica gli audio»: una pagina al posto di un file non si salva', async () => {
  const salvati = [];
  const cache = { match: async () => undefined, put: async (k) => salvati.push(k) };
  const esito = await scaricaAudio({ valori: ['a.mp3?v=1&b=2'], cache, base: BASE, fetchFn: async () => PORTALE() });
  assert.equal(esito.esito, 'incompleto');
  assert.deepEqual(salvati, []);
});
