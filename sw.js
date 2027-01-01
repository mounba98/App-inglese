// Aggiornamenti atomici: tutti i file stanno in una cache con il numero di versione,
// riempita in blocco (addAll) all'installazione; l'app risponde sempre da lì.
// La versione si riempie da sola alla pubblicazione, a partire dal commit:
// non c'è nulla da cambiare a mano. Il nuovo service worker si installa e resta in attesa:
// parte quando l'app viene chiusa, o quando si tocca «Aggiorna» (src/aggiornamento.js).
// Nessun file dell'app viene mai riscritto nella cache attiva in background.
// Gli audio stanno invece in una cache loro (CACHE_AUDIO), che resta tra un aggiornamento e l'altro.
importScripts('./src/range.js');
const CACHE = 'inglese-__VERSIONE__';
const CACHE_AUDIO = 'inglese-audio-v1'; // stessa di src/scarica.js
const ASSETS = [
  './',
  './index.html',
  './privacy.html',
  './styles.css',
  './src/aggiornamento.js',
  './src/app.js',
  './src/audio.js',
  './src/check.js',
  './src/choice.js',
  './src/content.js',
  './src/copia.js',
  './src/cronologia.js',
  './src/errore.js',
  './src/icone.js',
  './src/lingua.js',
  './src/lesson.js',
  './src/numbers.js',
  './src/online.js',
  './src/partenza.js',
  './src/practice.js',
  './src/profilo.js',
  './src/progress.js',
  './src/range.js',
  './src/riepilogo.js',
  './src/scarica.js',
  './src/speech.js',
  './src/srs.js',
  './src/sync.js',
  './src/stato.js',
  './src/testi.js',
  './content/corso.json',
  './content/levels.json',
  './content/topics.json',
  './manifest.webmanifest',
  './icons/icon.svg',
  './icons/icon-192.png',
  './icons/icon-512.png',
  './icons/icon-maskable-512.png',
  './icons/apple-touch-icon.png',
];

self.addEventListener('install', (event) => {
  event.waitUntil(installa());
});

// «Aggiorna», toccato nella home: la versione in attesa parte subito.
self.addEventListener('message', (event) => {
  if (event.data === 'aggiorna') self.skipWaiting();
});

// O tutti i file, quelli veri, o niente: la versione in uso resta dov'è.
async function installa() {
  const cache = await caches.open(CACHE);
  try {
    // no-cache: il server conferma ogni file; quelli appena scaricati dalla pagina (304) non si pagano due volte.
    await cache.addAll(ASSETS.map((u) => new Request(u, { cache: 'no-cache' })));
    for (const u of ASSETS) {
      const res = await cache.match(u);
      if (res && !(await genuina(u, res))) throw new Error(`Risposta sbagliata per ${u}`);
    }
  } catch (e) {
    await caches.delete(CACHE);
    throw e;
  }
}

// Una pagina d'errore o del Wi-Fi arriva anche con «200»: si guarda che cosa c'è dentro.
const eUnaPagina = (res) => (res.headers.get('Content-Type') || '').includes('text/html');
async function genuina(u, res) {
  if (u === './' || u.endsWith('.html')) return (await res.text()).includes('name="app" content="inglese"');
  if (eUnaPagina(res)) return false;
  if (u.endsWith('.json')) await res.json(); // un file a metà o rotto fa fallire l'installazione
  return true;
}

self.addEventListener('activate', (event) => {
  event.waitUntil(attiva().then(() => self.clients.claim()));
});

async function attiva() {
  const vecchie = (await caches.keys()).filter((k) => k.startsWith('inglese-') && k !== CACHE && k !== CACHE_AUDIO);
  try {
    const cache = await caches.open(CACHE_AUDIO);
    const indice = await scaricaIndice(cache);
    if (indice) {
      await migraAudio(vecchie, cache, indice);
      await potaAudio(cache, indice);
    }
  } catch { /* gli audio non devono mai fermare l'aggiornamento dell'app */ }
  await Promise.all(vecchie.map((k) => caches.delete(k)));
}

// L'elenco audio appena pubblicato; null se non arriva in fretta (l'attivazione non resta appesa).
async function scaricaIndice(cache) {
  const ferma = new AbortController();
  const timer = setTimeout(() => ferma.abort(), 4000);
  try {
    const url = new URL('audio/index.json', self.registration.scope).href;
    const res = await fetch(new Request(url, { cache: 'no-cache', signal: ferma.signal }));
    if (!(res.ok && res.type === 'basic')) return null;
    const indice = await res.clone().json();
    await cache.put(url, res);
    return indice;
  } catch {
    return null;
  } finally {
    clearTimeout(timer);
  }
}

// «nome.mp3?v=impronta&b=byte» → percorso della chiave in cache (senza il peso).
const chiaveAudio = (valore) => AUDIO_PATH + String(valore).replace(/&b=\d+$/, '');

// Toglie gli audio che l'elenco non nomina più. Con un elenco vuoto o senza impronte non tocca nulla.
async function potaAudio(cache, indice) {
  const valori = Object.values(indice || {}).filter((v) => typeof v === 'string' && v.includes('?v='));
  if (!valori.length) return;
  const buone = new Set(valori.map((v) => new URL(chiaveAudio(v), self.location.origin).href));
  buone.add(new URL(AUDIO_PATH + 'index.json', self.location.origin).href);
  for (const r of await cache.keys()) if (!buone.has(r.url)) await cache.delete(r);
}

// id → testo letto, dai contenuti salvati in una cache di versione.
async function testiDi(cache) {
  const testi = new Map();
  for (const f of ['./content/levels.json', './content/topics.json']) {
    const res = await cache.match(f);
    if (!res) continue;
    for (const gruppo of await res.json()) {
      for (const lezione of gruppo.lessons) {
        for (const item of lezione.items) testi.set(item.id, item.en);
        if (lezione.teoria) testi.set(`${lezione.id}-teoria`, lezione.teoria.en);
      }
    }
  }
  return testi;
}

// Dalle cache delle versioni di prima (chiave senza impronta) a quella degli audio:
// si tiene un file solo se il testo è lo stesso e pesa quanto quello pubblicato adesso.
async function migraAudio(vecchie, cache, indice) {
  const nuovi = await testiDi(await caches.open(CACHE));
  for (const nome of vecchie) {
    const vecchia = await caches.open(nome);
    const prima = await testiDi(vecchia);
    for (const [id, valore] of Object.entries(indice)) {
      const peso = Number(/&b=(\d+)$/.exec(valore)?.[1]);
      if (!peso || !prima.has(id) || prima.get(id) !== nuovi.get(id)) continue;
      const file = AUDIO_PATH + valore.split('?')[0];
      const res = await vecchia.match(file);
      if (!res || (await res.clone().arrayBuffer()).byteLength !== peso) continue;
      await cache.put(chiaveAudio(valore), res);
      await vecchia.delete(file); // per non occupare lo spazio due volte
    }
  }
}

self.addEventListener('fetch', (event) => {
  const req = event.request;
  if (req.method !== 'GET') return;
  const url = new URL(req.url);
  if (url.origin !== self.location.origin) return;
  if (url.searchParams.has('scarica')) return; // «Scarica gli audio»: salva la pagina (src/scarica.js)
  event.respondWith(
    handle(event, req).catch(() => fetch(req).catch(() => new Response('Offline', { status: 503, statusText: 'Offline' }))),
  );
});

// Audio: fuori dal precache. Si salva al primo ascolto (o con «Scarica gli audio»), con l'impronta
// del contenuto nella chiave; l'indice va sempre dalla rete, con ripiego sulla copia salvata.
const AUDIO_PATH = new URL('audio/', self.registration.scope).pathname;

async function handleAudio(event, req, url) {
  const cache = await caches.open(CACHE_AUDIO);
  if (url.pathname === AUDIO_PATH + 'index.json') {
    try {
      const res = await fetch(new Request(url.href, { cache: 'no-cache' }));
      if (res.ok && res.type === 'basic') {
        const indice = await res.clone().json(); // non è un elenco (pagina del Wi-Fi): vale la copia salvata
        const copia = res.clone();
        event.waitUntil(cache.put(url.pathname, copia).then(() => potaAudio(cache, indice)).catch(() => {}));
        return res;
      }
    } catch { /* senza rete */ }
    const cached = await cache.match(url.pathname);
    return cached || new Response('{}', { status: 503, headers: { 'Content-Type': 'application/json' } });
  }
  const chiave = url.search ? chiaveAudio(url.pathname.slice(AUDIO_PATH.length) + url.search) : await chiaveDaIndice(cache, url);
  let full = await cache.match(chiave);
  if (!full || eUnaPagina(full)) {
    // Richiesta intera (senza Range) così il file si può mettere in cache; poi si risponde a misura.
    // no-cache: la cache HTTP (GitHub Pages: 10 minuti) potrebbe dare l'audio di prima
    // dell'aggiornamento, che resterebbe poi salvato.
    const res = await fetch(new Request(url.href, { cache: 'no-cache' }));
    if (!(res.ok && res.status === 200 && res.type === 'basic') || eUnaPagina(res)) return res;
    try { await cache.put(chiave, res.clone()); } catch { /* spazio finito: si sente lo stesso */ }
    full = res;
  }
  return rangeResponse(req, full);
}

// Una pagina aperta da prima dell'aggiornamento chiede il file senza impronta: la si cerca nell'elenco.
async function chiaveDaIndice(cache, url) {
  try {
    const indice = await (await cache.match(AUDIO_PATH + 'index.json')).json();
    const nome = url.pathname.slice(AUDIO_PATH.length);
    const valore = Object.values(indice).find((v) => String(v).split('?')[0] === nome);
    if (valore) return chiaveAudio(valore);
  } catch { /* nessun elenco salvato */ }
  return url.pathname;
}

// Safari chiede i file audio con Range e vuole un 206 (parseRange: src/range.js).
async function rangeResponse(req, res) {
  const buf = await res.arrayBuffer();
  const size = buf.byteLength;
  const r = parseRange(req.headers.get('range'), size);
  if (r === null) return new Response(buf, { status: 200, headers: { 'Content-Type': res.headers.get('Content-Type') || 'audio/mpeg' } });
  if (r === 'unsatisfiable') return new Response(null, { status: 416, headers: { 'Content-Range': `bytes */${size}` } });
  return new Response(buf.slice(r.start, r.end + 1), {
    status: 206,
    headers: {
      'Content-Type': res.headers.get('Content-Type') || 'audio/mpeg',
      'Content-Range': `bytes ${r.start}-${r.end}/${size}`,
      'Content-Length': String(r.end - r.start + 1),
    },
  });
}

async function handle(event, req) {
  const url = new URL(req.url);
  if (url.pathname.startsWith(AUDIO_PATH)) return handleAudio(event, req, url);
  const cache = await caches.open(CACHE);
  const cached = await cache.match(req, { ignoreSearch: true });
  if (cached) return cached;
  try {
    return await fetch(req);
  } catch {
    if (req.mode === 'navigate') {
      const fallback = await cache.match('./index.html');
      if (fallback) return fallback;
    }
    return new Response('Offline', { status: 503, statusText: 'Offline' });
  }
}
