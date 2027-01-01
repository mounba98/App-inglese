// Genera le immagini della scheda dello store in docs/store/immagini/ a partire dall'app vera.
// Uso: node scripts/store-immagini.mjs   (serve Playwright con Chromium e python3)
// Il server vero del salvataggio non viene mai contattato: le richieste sono simulate qui.
import { spawn, execSync } from 'node:child_process';
import { readFileSync, writeFileSync, mkdirSync } from 'node:fs';
import { createRequire } from 'node:module';
import { fileURLToPath } from 'node:url';
import path from 'node:path';
import zlib from 'node:zlib';

const root = path.join(path.dirname(fileURLToPath(import.meta.url)), '..');
const out = path.join(root, 'docs/store/immagini');
mkdirSync(out, { recursive: true });
const leggi = (f) => readFileSync(path.join(root, f), 'utf8');

// Playwright del progetto o installato globalmente.
async function playwright() {
  try { return await import('playwright'); } catch {
    const globale = execSync('npm root -g').toString().trim();
    return createRequire(path.join(globale, 'x.js'))('playwright');
  }
}

// --- PNG: riscrive con o senza canale alfa (Play vuole l'immagine in evidenza senza, l'icona a 32 bit) ---
function riscriviPng(buf, canali) {
  let i = 8, w, h, tipo;
  const idat = [];
  while (i < buf.length) {
    const n = buf.readUInt32BE(i), nome = buf.toString('ascii', i + 4, i + 8), d = buf.subarray(i + 8, i + 8 + n);
    if (nome === 'IHDR') { w = d.readUInt32BE(0); h = d.readUInt32BE(4); tipo = d[9]; if (d[8] !== 8 || d[12]) throw new Error('PNG non previsto'); }
    if (nome === 'IDAT') idat.push(d);
    i += n + 12;
  }
  const bpp = tipo === 6 ? 4 : tipo === 2 ? 3 : 0;
  if (!bpp) throw new Error(`tipo PNG ${tipo} non previsto`);
  const raw = zlib.inflateSync(Buffer.concat(idat));
  const riga = w * bpp;
  const px = Buffer.alloc(riga * h);
  for (let y = 0; y < h; y++) {
    const filtro = raw[y * (riga + 1)];
    for (let x = 0; x < riga; x++) {
      const a = x >= bpp ? px[y * riga + x - bpp] : 0;
      const b = y > 0 ? px[(y - 1) * riga + x] : 0;
      const c = x >= bpp && y > 0 ? px[(y - 1) * riga + x - bpp] : 0;
      const p = a + b - c, pa = Math.abs(p - a), pb = Math.abs(p - b), pc = Math.abs(p - c);
      const pred = [0, a, b, (a + b) >> 1, pa <= pb && pa <= pc ? a : pb <= pc ? b : c][filtro];
      px[y * riga + x] = (raw[y * (riga + 1) + 1 + x] + pred) & 255;
    }
  }
  const nuovo = Buffer.alloc((w * canali + 1) * h);
  for (let y = 0; y < h; y++) {
    const base = y * (w * canali + 1);
    nuovo[base] = 2; // filtro «Up»: comprime bene le schermate a tinte piatte
    for (let x = 0; x < w; x++) for (let k = 0; k < canali; k++) {
      const v = k < bpp ? px[y * riga + x * bpp + k] : 255;
      const su = y > 0 ? (k < bpp ? px[(y - 1) * riga + x * bpp + k] : 255) : 0;
      nuovo[base + 1 + x * canali + k] = (v - su) & 255;
    }
  }
  const pezzo = (nome, d) => {
    const testa = Buffer.alloc(4); testa.writeUInt32BE(d.length);
    const corpo = Buffer.concat([Buffer.from(nome), d]);
    const crc = Buffer.alloc(4); crc.writeUInt32BE(zlib.crc32(corpo));
    return Buffer.concat([testa, corpo, crc]);
  };
  const ihdr = Buffer.alloc(13);
  ihdr.writeUInt32BE(w, 0); ihdr.writeUInt32BE(h, 4); ihdr[8] = 8; ihdr[9] = canali === 4 ? 6 : 2;
  return Buffer.concat([buf.subarray(0, 8), pezzo('IHDR', ihdr), pezzo('IDAT', zlib.deflateSync(nuovo, { level: 9 })), pezzo('IEND', Buffer.alloc(0))]);
}

function salva(nome, buf, canali = 3) {
  const png = riscriviPng(buf, canali);
  writeFileSync(path.join(out, nome), png);
  console.log(`${nome}  ${png.readUInt32BE(16)}x${png.readUInt32BE(20)}  ${(png.length / 1024).toFixed(0)} KB`);
  if (png.length >= 1024 * 1024) throw new Error(`${nome} supera 1 MB`);
}

// --- Dati di esempio: le prime lezioni fatte e qualche parola da ripassare ---
const levels = JSON.parse(leggi('content/levels.json'));
const topics = JSON.parse(leggi('content/topics.json'));
const lezioni = levels.flatMap((l) => l.lessons);
const OGGI = 'l4-03'; // la «lezione di oggi» nelle schermate
const fatte = lezioni.slice(0, lezioni.findIndex((l) => l.id === OGGI));
const cards = {};
fatte.filter((l) => l.tipo !== 'ascolto').flatMap((l) => l.items).forEach((it, i) => {
  cards[it.id] = { box: 2 + (i % 3), due: i % 14 === 0 ? '2020-01-01' : '2099-01-01' };
});
const progressi = { completed: fatte.map((l) => l.id), cards, topicsOpen: false };
const audio = Object.fromEntries([...levels, ...topics].flatMap((g) => g.lessons)
  .flatMap((l) => [...l.items.map((i) => i.id), ...(l.teoria ? [`${l.id}-teoria`] : [])]).map((id) => [id, `${id}.mp3`]));

const porta = 8600 + Math.floor(Math.random() * 300);
const server = spawn('python3', ['-m', 'http.server', String(porta), '--bind', '127.0.0.1'], { cwd: root, stdio: 'ignore' });
const base = `http://127.0.0.1:${porta}/`;
for (let i = 0; ; i++) {
  try { await fetch(base); break; } catch (e) { if (i > 50) throw e; await new Promise((r) => setTimeout(r, 100)); }
}
const { chromium } = await playwright();
const browser = await chromium.launch();

const LARGHEZZA = 360, ALTEZZA = 590, DIDASCALIA = 50, DPR = 3; // 1080x1770 + 150 = 1080x1920

async function apri(scuro = false) {
  const context = await browser.newContext({
    viewport: { width: LARGHEZZA, height: ALTEZZA }, deviceScaleFactor: DPR, locale: 'it-IT',
    colorScheme: scuro ? 'dark' : 'light', reducedMotion: 'reduce', serviceWorkers: 'block', hasTouch: true, isMobile: true,
  });
  // Nessuna richiesta esce dal computer: solo il server locale; il database è simulato.
  await context.route((url) => !url.href.startsWith(base), (route) => route.abort());
  await context.route('https://cpmblyunqzezamrjtlib.supabase.co/**', (route) => {
    const cors = { 'access-control-allow-origin': '*', 'access-control-allow-headers': '*' };
    if (route.request().method() === 'OPTIONS') return route.fulfill({ status: 204, headers: cors });
    if (route.request().url().endsWith('carica_progressi')) return route.fulfill({ status: 200, headers: cors, contentType: 'application/json', body: 'null' });
    return route.fulfill({ status: 204, headers: cors });
  });
  // L'audio si genera solo alla pubblicazione: qui basta l'indice, così compaiono i pulsanti «Ascolta».
  await context.route(`${base}audio/**`, (route) => (route.request().url().endsWith('index.json')
    ? route.fulfill({ contentType: 'application/json', body: JSON.stringify(audio) })
    : route.fulfill({ status: 404, body: '' })));
  await context.addInitScript((p) => {
    Object.defineProperty(window.navigator, 'standalone', { get: () => true }); // come l'app installata
    let s = 7; Math.random = () => (s = (s * 16807) % 2147483647) / 2147483647; // schermate ripetibili
    localStorage.setItem('inglese-v1', JSON.stringify(p));
    localStorage.setItem('inglese-profilo', JSON.stringify({ nome: 'Anna', genere: 'f' }));
    localStorage.setItem('inglese-v1-codice', 'ABCD-EFGH-JKLM');
    localStorage.setItem('inglese-v1-codice-ok', '1');
    localStorage.setItem('inglese-v1-ultimo', String(Date.now()));
  }, progressi);
  const page = await context.newPage();
  page.on('pageerror', (e) => { throw e; });
  await page.goto(base);
  await page.locator('.hero').waitFor();
  return { context, page };
}

// La schermata vera dell'app con sopra una breve didascalia.
async function scatta(page, nome, testo, scuro = false) {
  await page.waitForTimeout(600); // fine del blocco anti doppio tocco
  await page.evaluate(() => document.activeElement?.blur());
  const schermo = (await page.screenshot()).toString('base64');
  const c = await browser.newPage({ viewport: { width: LARGHEZZA, height: ALTEZZA + DIDASCALIA }, deviceScaleFactor: DPR });
  await c.setContent(`<body style="margin:0;width:${LARGHEZZA}px;background:${scuro ? '#1f6a5b' : '#11493f'}">
    <div style="height:${DIDASCALIA}px;display:grid;place-items:center;color:#fff;font:700 19px system-ui,Roboto,sans-serif">${testo}</div>
    <img src="data:image/png;base64,${schermo}" style="display:block;width:${LARGHEZZA}px;height:${ALTEZZA}px">`);
  salva(nome, await c.screenshot());
  await c.close();
}

try {
  let { context, page } = await apri();
  await scatta(page, '1-home.png', 'Una lezione breve alla volta');

  await page.getByRole('button', { name: 'Inizia la lezione' }).click();
  await page.locator('.teoria').waitFor();
  await scatta(page, '2-teoria.png', 'Prima una spiegazione semplice');

  await page.getByRole('button', { name: 'Inizia', exact: true }).click();
  const risposta = (await page.locator('.card .en').innerText()).trim();
  await page.getByRole('button', { name: 'Avanti' }).click();
  await page.locator('button.option').first().waitFor();
  await scatta(page, '3-scegli.png', 'Poi scegli la risposta');

  await page.getByRole('button', { name: risposta, exact: true }).click();
  await page.getByRole('button', { name: 'Non lo so' }).click();
  await page.locator('.hint-text').waitFor();
  await scatta(page, '4-scrivi-aiuto.png', 'Scrivi, con un aiuto se serve');
  await context.close();

  ({ context, page } = await apri());
  await page.getByRole('button', { name: /Tutte le lezioni/ }).click();
  await page.locator('.livello').nth(3).waitFor();
  await page.evaluate(() => { const l = document.querySelectorAll('.livello')[3]; window.scrollTo(0, l.getBoundingClientRect().top + window.scrollY - 12); });
  await scatta(page, '5-tutte-le-lezioni.png', 'Vedi i tuoi progressi');
  await context.close();

  ({ context, page } = await apri(true));
  await scatta(page, '6-home-scura.png', 'Anche con il tema scuro', true);
  await context.close();

  // Immagine in evidenza 1024x500 e icona quadrata (gli angoli li arrotonda lo store).
  const svg = leggi('icons/icon.svg');
  const p = await browser.newPage({ viewport: { width: 1024, height: 500 } });
  await p.setContent(`<body style="margin:0;width:1024px;height:500px;overflow:hidden;position:relative;background:linear-gradient(150deg,#11493f,#1d7b69);color:#fff;font-family:system-ui,Roboto,sans-serif">
    <div style="position:absolute;right:-70px;top:-90px;width:300px;height:300px;border-radius:50%;background:rgba(246,185,59,.22)"></div>
    <div style="position:absolute;right:-20px;top:-40px;width:160px;height:160px;border-radius:50%;background:#f6b93b"></div>
    <div style="position:absolute;inset:0;display:flex;align-items:center;gap:52px;padding:0 80px">
      <div style="width:230px;height:230px;flex:none;filter:drop-shadow(0 14px 28px rgba(0,0,0,.35))">${svg.replace('<svg ', '<svg width="230" height="230" ')}</div>
      <div><div style="font-size:68px;font-weight:800;line-height:1.08;letter-spacing:-1px">Imparo<br>l'inglese</div>
      <div style="font-size:30px;margin-top:20px;line-height:1.35">Lezioni brevi:<br>ascolti, ripeti e scrivi</div></div>
    </div>`);
  salva('immagine-in-evidenza.png', await p.screenshot());
  await p.setViewportSize({ width: 512, height: 512 });
  await p.setContent(`<body style="margin:0">${svg.replace('rx="112" ', '').replace('<svg ', '<svg width="512" height="512" style="display:block" ')}`);
  salva('icona-512.png', await p.screenshot(), 4);
} finally {
  await browser.close();
  server.kill();
}
