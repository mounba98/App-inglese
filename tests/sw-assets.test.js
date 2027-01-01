import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync, readdirSync, existsSync } from 'node:fs';
import vm from 'node:vm';
import { fileURLToPath } from 'node:url';
import path from 'node:path';

const root = path.join(path.dirname(fileURLToPath(import.meta.url)), '..');
const sw = readFileSync(path.join(root, 'sw.js'), 'utf8');
const block = sw.match(/const ASSETS = \[([\s\S]*?)\];/);
const listed = block ? [...block[1].matchAll(/'([^']+)'/g)].map((m) => m[1]) : [];

test('sw.js: lista di precache trovata e con percorsi relativi', () => {
  assert.ok(listed.length > 0);
  for (const p of listed) assert.ok(p.startsWith('./'), p);
});

test('sw.js: ogni file elencato esiste', () => {
  for (const p of listed) {
    const f = path.join(root, p === './' ? 'index.html' : p);
    assert.ok(existsSync(f), `manca ${p}`);
  }
});

test('sw.js: ogni src/*.js e content/*.json è elencato', () => {
  for (const [dir, ext] of [['src', '.js'], ['content', '.json']]) {
    for (const f of readdirSync(path.join(root, dir)).filter((n) => n.endsWith(ext))) {
      assert.ok(listed.includes(`./${dir}/${f}`), `non in cache: ${dir}/${f}`);
    }
  }
});

test('manifest: icone elencate nel manifest sono in cache e esistono', () => {
  const m = JSON.parse(readFileSync(path.join(root, 'manifest.webmanifest'), 'utf8'));
  for (const i of m.icons) {
    assert.ok(existsSync(path.join(root, i.src)), i.src);
    assert.ok(listed.includes(`./${i.src}`), i.src);
  }
});

test('sw.js: src/audio.js in precache; audio/ in cache al primo uso, index dalla rete', () => {
  assert.ok(listed.includes('./src/audio.js'));
  assert.ok(listed.includes('./src/range.js'));
  assert.ok(!listed.some((p) => p.includes('audio/')), 'i file audio non vanno nel precache');
  assert.match(sw, /AUDIO_PATH/);
  assert.match(sw, /audio\/index\.json|'index\.json'/);
  assert.match(sw, /res\.ok && res\.status === 200 && res\.type === 'basic'/);
  assert.match(sw, /status: 206/);
});

// privacy.html è una pagina a sé: con la rete non deve arrivare index.html al suo posto.
test('sw.js: la navigazione a privacy.html va in rete, non risponde con index.html', async () => {
  const ascolti = {};
  const index = { nome: 'index' };
  const rete = { nome: 'privacy dalla rete' };
  const ctx = vm.createContext({
    URL, Request, Response, Promise,
    importScripts() {},
    self: { location: { origin: 'https://esempio.it' }, registration: { scope: 'https://esempio.it/app/' }, addEventListener: (n, f) => { ascolti[n] = f; } },
    caches: { open: async () => ({ match: async (k) => (k === './index.html' ? index : undefined) }) },
    fetch: async () => rete,
  });
  vm.runInContext(sw, ctx);
  let risposta;
  ascolti.fetch({ request: { method: 'GET', mode: 'navigate', url: 'https://esempio.it/app/privacy.html' }, respondWith: (p) => { risposta = p; } });
  assert.equal(await risposta, rete);
});

test('sw.js: privacy.html è in precache, per il link anche senza internet', () => {
  assert.ok(listed.includes('./privacy.html'));
});

// Con la cache piena (anche senza rete) la navigazione a privacy.html risponde con la sua pagina, non con l'app.
test('sw.js: senza rete la navigazione a privacy.html risponde con privacy.html dalla cache', async () => {
  const ascolti = {};
  const scope = 'https://esempio.it/app/';
  const cache = new Map(listed.map((p) => [new URL(p, scope).href, { nome: p }]));
  const cerca = async (k, { ignoreSearch } = {}) => {
    const u = new URL(typeof k === 'string' ? k : k.url, scope);
    u.hash = '';
    if (ignoreSearch) u.search = '';
    return cache.get(u.href);
  };
  const ctx = vm.createContext({
    URL, Request, Response, Promise,
    importScripts() {},
    self: { location: { origin: 'https://esempio.it' }, registration: { scope }, addEventListener: (n, f) => { ascolti[n] = f; } },
    caches: { open: async () => ({ match: cerca }) },
    fetch: async () => { throw new Error('senza rete'); },
  });
  vm.runInContext(sw, ctx);
  for (const url of [`${scope}privacy.html`, `${scope}privacy.html#english`]) {
    let risposta;
    ascolti.fetch({ request: { method: 'GET', mode: 'navigate', url }, respondWith: (p) => { risposta = p; } });
    assert.equal((await risposta).nome, './privacy.html', url);
  }
});

test('sw.js: un aggiornamento non lascia audio vecchio (cache per versione, audio senza cache HTTP)', () => {
  // I file audio stanno nella cache con il numero di versione, eliminata all'attivazione successiva.
  assert.match(sw, /keys\.filter\(\(k\) => k !== CACHE\)\.map\(\(k\) => caches\.delete\(k\)\)/);
  assert.match(sw, /new Request\(url\.href, \{ cache: 'no-cache' \}\)/);
});
