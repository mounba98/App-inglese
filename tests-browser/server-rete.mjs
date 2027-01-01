// Un piccolo «GitHub Pages» per le prove di rete: gzip, ETag e max-age=600 come il sito vero, più i guasti.
import { createServer } from 'node:http';
import { readFile } from 'node:fs/promises';
import { gzipSync } from 'node:zlib';
import { createHash } from 'node:crypto';
import path from 'node:path';

const TIPI = { '.html': 'text/html; charset=utf-8', '.js': 'application/javascript; charset=utf-8', '.css': 'text/css; charset=utf-8', '.json': 'application/json; charset=utf-8', '.webmanifest': 'application/manifest+json; charset=utf-8', '.svg': 'image/svg+xml', '.png': 'image/png', '.mp3': 'audio/mpeg' };
const PORTALE = '<!doctype html><html><head><title>Accedi al Wi-Fi</title></head><body><h1>Accetta le condizioni per navigare</h1></body></html>';
const aspetta = (ms) => new Promise((ok) => setTimeout(ok, ms));

// Ogni versione cambia il service worker e lascia un segno in app.js, styles.css e nei titoli dei livelli:
// così si vede se una pagina ha mescolato i file di due pubblicazioni.
function versionato(p, testo, v) {
  if (p === '/sw.js') return testo.replace('__VERSIONE__', v);
  if (p === '/src/app.js') return `${testo}\ndocument.documentElement.dataset.vApp = '${v}';\n`;
  if (p === '/styles.css') return `${testo}\n:root { --versione: ${v}; }\n`;
  if (p === '/content/levels.json') {
    const livelli = JSON.parse(testo);
    for (const livello of livelli) livello.title = `${livello.title} [${v}]`;
    return JSON.stringify(livelli);
  }
  return testo;
}

export async function serverRete(root) {
  const rete = {
    versione: 'a',
    latenza: 0, // ms per richiesta
    banda: 0, // byte al secondo, in comune tra tutte le richieste (0 = senza limite)
    ritardi: new Map(), // percorso → ms in più
    audio: {}, // l'elenco degli audio pubblicato (i file non ci sono: l'audio manca)
    spento: false,
    guasti: new Map(), // percorso (o '*') → 404 | 500 | 'portale' | 'stacca'
    richieste: [], // { percorso, stato, byte }
  };
  let libero = 0;
  async function trasmetti(res, corpo) {
    if (!rete.banda) return res.end(corpo);
    for (let i = 0; i < corpo.length; i += 4096) {
      const pezzo = corpo.subarray(i, i + 4096);
      libero = Math.max(libero, Date.now()) + (pezzo.length / rete.banda) * 1000;
      await aspetta(libero - Date.now());
      if (res.destroyed) return;
      res.write(pezzo);
    }
    res.end();
  }
  const server = createServer(async (req, res) => {
    let p = decodeURIComponent(new URL(req.url, 'http://x').pathname);
    if (p.endsWith('/')) p += 'index.html';
    const guasto = rete.guasti.get(p) ?? rete.guasti.get('*');
    if (rete.spento || guasto === 'stacca') return req.socket.destroy();
    const ritardo = rete.latenza + (rete.ritardi.get(p) ?? 0);
    if (ritardo) await aspetta(ritardo);
    const annota = (stato, byte) => rete.richieste.push({ percorso: p, stato, byte });
    if (guasto === 'portale') {
      annota(200, PORTALE.length);
      res.writeHead(200, { 'Content-Type': TIPI['.html'], 'Cache-Control': 'no-store' });
      return res.end(PORTALE);
    }
    if (typeof guasto === 'number') {
      annota(guasto, 0);
      res.writeHead(guasto, { 'Content-Type': TIPI['.html'], 'Cache-Control': 'no-store' });
      return res.end('<h1>Errore</h1>');
    }
    try {
      let dati;
      if (p === '/audio/index.json') dati = Buffer.from(JSON.stringify(rete.audio));
      else {
        dati = await readFile(path.join(root, path.normalize(p)));
        if (['/sw.js', '/src/app.js', '/styles.css', '/content/levels.json'].includes(p)) dati = Buffer.from(versionato(p, dati.toString(), rete.versione));
      }
      const tipo = TIPI[path.extname(p)] ?? 'application/octet-stream';
      const etag = `"${createHash('sha1').update(dati).digest('base64url')}"`;
      const testa = { 'Content-Type': tipo, 'Cache-Control': 'max-age=600', ETag: etag };
      if (req.headers['if-none-match'] === etag) {
        annota(304, 0);
        res.writeHead(304, testa);
        return res.end();
      }
      if (!/^(image\/png|audio)/.test(tipo)) { dati = gzipSync(dati); testa['Content-Encoding'] = 'gzip'; }
      testa['Content-Length'] = dati.length;
      annota(200, dati.length);
      res.writeHead(200, testa);
      return trasmetti(res, dati);
    } catch {
      annota(404, 0);
      res.writeHead(404);
      res.end();
    }
  });
  await new Promise((ok) => server.listen(0, '127.0.0.1', ok));
  rete.base = `http://127.0.0.1:${server.address().port}/`;
  rete.chiudi = () => { server.closeAllConnections(); server.close(); };
  return rete;
}
