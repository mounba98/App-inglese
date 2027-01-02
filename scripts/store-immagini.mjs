// Genera le immagini della scheda dello store in docs/store/immagini/ a partire dall'app vera.
// Uso: node scripts/store-immagini.mjs   (serve Playwright con Chromium e python3)
// Il server vero del salvataggio non viene mai contattato: le richieste sono simulate qui.
import { spawn, execSync } from 'node:child_process';
import { readFileSync, writeFileSync, mkdirSync, readdirSync, rmSync } from 'node:fs';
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
// Date vicine a oggi, come chi ha studiato ieri: quelle impossibili l'app le prende per un orologio sbagliato.
const fra = (giorni) => new Date(Date.now() + giorni * 86_400_000).toISOString().slice(0, 10);
fatte.filter((l) => l.tipo !== 'ascolto').flatMap((l) => l.items).forEach((it, i) => {
  cards[it.id] = i % 14 === 0 ? { box: 2, due: fra(0) } : { box: 4, due: fra(6) };
});
const progressi = { completed: fatte.map((l) => l.id), cards, topicsOpen: false };
// L'audio vero si genera solo alla pubblicazione. Qui l'indice è finto, con il peso medio di un file
// pubblicato (1/1/2027: 53 MB in 2159 file), così «Scarica gli audio» mostra dimensioni realistiche.
const BYTE_MEDI = 24561;
const audio = Object.fromEntries([...levels, ...topics].flatMap((g) => g.lessons)
  .flatMap((l) => [...l.items.map((i) => i.id), ...(l.teoria ? [`${l.id}-teoria`] : [])])
  .map((id) => [id, `${id}.mp3?v=0000000000000000&b=${BYTE_MEDI}`]));

// Un decimo di secondo di silenzio (WAV): così nessun ascolto fallisce e non compaiono avvisi.
const silenzio = (() => {
  const n = 800, b = Buffer.alloc(44 + n, 128);
  b.write('RIFF', 0); b.writeUInt32LE(36 + n, 4); b.write('WAVEfmt ', 8); b.writeUInt32LE(16, 16);
  b.writeUInt16LE(1, 20); b.writeUInt16LE(1, 22); b.writeUInt32LE(8000, 24); b.writeUInt32LE(8000, 28);
  b.writeUInt16LE(1, 32); b.writeUInt16LE(8, 34); b.write('data', 36); b.writeUInt32LE(n, 40);
  return b;
})();

const porta = 8600 + Math.floor(Math.random() * 300);
const server = spawn('python3', ['-m', 'http.server', String(porta), '--bind', '127.0.0.1'], { cwd: root, stdio: 'ignore' });
const base = `http://127.0.0.1:${porta}/`;
for (let i = 0; ; i++) {
  try { await fetch(base); break; } catch (e) { if (i > 50) throw e; await new Promise((r) => setTimeout(r, 100)); }
}
const { chromium } = await playwright();
const browser = await chromium.launch();

// Ogni immagine è 1080x1920: 150 px di didascalia e 1080x1770 di schermata. Il telefono simulato ha le
// proporzioni 360:590 e si sceglie alto quanto serve perché il bordo non tagli testi, pulsanti o riquadri.
const LARGHEZZA = 360, ALTEZZA = 590, DIDASCALIA = 50, DPR = 3;
const larghezzaPer = (h) => Math.round((h * LARGHEZZA) / ALTEZZA);
const ALTEZZE = [590, ...Array.from({ length: 125 }, (_, i) => 560 + i * 2)];
const BASSE = ALTEZZE.slice(1); // schermate corte: si parte dalla più bassa, così resta meno vuoto sotto
const ARIA = 6; // distanza minima di un elemento intero dal bordo basso

// nuovo = true: nessun dato salvato, come chi apre l'app per la prima volta.
async function apri({ scuro = false, nuovo = false } = {}) {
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
  await context.route(`${base}audio/**`, (route) => (route.request().url().includes('index.json')
    ? route.fulfill({ contentType: 'application/json', body: JSON.stringify(audio) })
    : route.fulfill({ contentType: 'audio/wav', body: silenzio })));
  await context.addInitScript(({ p, vuoto }) => {
    Object.defineProperty(window.navigator, 'standalone', { get: () => true }); // come l'app installata
    let s = 7; Math.random = () => (s = (s * 16807) % 2147483647) / 2147483647; // schermate ripetibili
    if (vuoto) return;
    localStorage.setItem('inglese-v1', JSON.stringify(p));
    localStorage.setItem('inglese-profilo', JSON.stringify({ nome: 'Anna', genere: 'f' }));
    localStorage.setItem('inglese-v1-codice', 'ABCD-EFGH-JKLM');
    localStorage.setItem('inglese-v1-codice-ok', '1');
    localStorage.setItem('inglese-v1-ultimo', String(Date.now()));
  }, { p: progressi, vuoto: nuovo });
  const page = await context.newPage();
  page.on('pageerror', (e) => { throw e; });
  await page.goto(base);
  await page.locator(nuovo ? '.benvenuto' : '.hero').waitFor();
  return { context, page };
}

// Vero se i bordi alto e basso della schermata non attraversano niente di ciò che si vede.
const bordiPuliti = (aria) => {
  const alto = window.innerHeight;
  const rettangoli = [...document.querySelectorAll('#app button, #app .card, #app .hero, #app input, #app .barra')]
    .map((el) => el.getBoundingClientRect());
  const testi = document.createTreeWalker(document.getElementById('app'), NodeFilter.SHOW_TEXT);
  for (let n = testi.nextNode(); n; n = testi.nextNode()) {
    if (!n.textContent.trim() || n.parentElement.closest('.solo-lettori')) continue;
    const r = document.createRange(); r.selectNodeContents(n);
    rettangoli.push(...r.getClientRects());
  }
  return rettangoli.every((r) => r.width < 2
    || ((r.top >= -1 || r.bottom <= 1) && (r.bottom <= alto - aria || r.top >= alto - 1)));
};

// La schermata vera dell'app con sopra una breve didascalia. «inCima»: elemento da portare in alto.
async function scatta(page, nome, testo, { scuro = false, inCima = null, altezze = ALTEZZE } = {}) {
  await page.waitForTimeout(600); // fine del blocco anti doppio tocco
  await page.mouse.move(0, 0); // niente bordo da «passaggio del mouse»
  let pulita = false;
  for (const h of altezze) {
    await page.setViewportSize({ width: larghezzaPer(h), height: h });
    await page.evaluate((sel) => {
      document.activeElement?.blur();
      const el = sel && document.querySelector(sel);
      window.scrollTo(0, el ? el.getBoundingClientRect().top + window.scrollY - 12 : 0);
    }, inCima);
    await page.waitForTimeout(50);
    if ((pulita = await page.evaluate(bordiPuliti, ARIA))) break;
  }
  if (!pulita) throw new Error(`${nome}: nessuna altezza senza tagli`);
  const avvisi = await page.locator('.senza-audio, .note', { hasText: /audio/i }).count();
  if (avvisi) throw new Error(`${nome}: compare un avviso sull'audio`);
  const schermo = (await page.screenshot()).toString('base64');
  const c = await browser.newPage({ viewport: { width: LARGHEZZA, height: ALTEZZA + DIDASCALIA }, deviceScaleFactor: DPR });
  await c.setContent(`<body style="margin:0;width:${LARGHEZZA}px;background:${scuro ? '#1f6a5b' : '#11493f'}">
    <div style="height:${DIDASCALIA}px;display:grid;place-items:center;color:#fff;font:700 19px system-ui,Roboto,sans-serif">${testo}</div>
    <img src="data:image/png;base64,${schermo}" style="display:block;width:${LARGHEZZA}px;height:${ALTEZZA}px">`);
  salva(nome, await c.screenshot());
  await c.close();
}

// Dalla home alla scrittura della prima parola della lezione di oggi; restituisce la risposta giusta.
async function finoAScrivere(page, dopoTeoria = async () => {}, dopoScelta = async () => {}) {
  await page.getByRole('button', { name: 'Inizia la lezione' }).click();
  await page.locator('.teoria').waitFor();
  await dopoTeoria();
  await page.getByRole('button', { name: 'Inizia', exact: true }).click();
  const risposta = (await page.locator('.card .en').innerText()).trim();
  await page.getByRole('button', { name: 'Avanti' }).click();
  await page.locator('button.option').first().waitFor();
  await dopoScelta();
  await page.getByRole('button', { name: risposta, exact: true }).click();
  await page.locator('#risposta').waitFor();
  return risposta;
}

try {
  for (const f of readdirSync(out)) if (f.endsWith('.png')) rmSync(path.join(out, f));

  let { context, page } = await apri();
  await scatta(page, '1-home.png', 'Una lezione breve alla volta');
  await context.close();

  ({ context, page } = await apri({ nuovo: true }));
  await page.getByRole('radio', { name: 'Al femminile' }).click();
  await page.getByRole('button', { name: 'Iniziamo' }).click();
  await page.getByRole('heading', { name: 'Da dove vuoi cominciare?' }).waitFor();
  await scatta(page, '2-punto-di-partenza.png', 'Scegli da dove cominciare', { altezze: BASSE });
  await context.close();

  ({ context, page } = await apri());
  const giusta = await finoAScrivere(page,
    () => scatta(page, '3-teoria.png', 'Una spiegazione breve'),
    () => scatta(page, '4-scegli.png', 'Scegli la risposta', { altezze: BASSE }));
  // Due tentativi sbagliati (una parola diversa): compare la soluzione spiegata.
  const sbagliata = giusta.replace(/^Are\b/, 'Is');
  if (sbagliata === giusta) throw new Error('La risposta sbagliata di esempio non è più adatta alla lezione');
  for (let i = 0; i < 2; i++) {
    await page.waitForTimeout(400);
    await page.locator('#risposta').fill(sbagliata);
    await page.getByRole('button', { name: 'Controlla' }).click();
  }
  await page.locator('.confronto').waitFor();
  await scatta(page, '5-errore-spiegato.png', 'Se sbagli, vedi dove');
  await context.close();

  ({ context, page } = await apri());
  await page.getByRole('button', { name: /^Argomenti/ }).click();
  await page.locator('.gruppo-argomenti').first().waitFor();
  await scatta(page, '6-argomenti.png', 'Argomenti di ogni giorno');
  await context.close();

  ({ context, page } = await apri());
  await page.getByRole('button', { name: 'Impostazioni' }).click();
  await page.getByRole('button', { name: 'Scarica tutti gli audio' }).waitFor();
  await scatta(page, '7-audio-senza-internet.png', 'Audio anche senza internet', { inCima: '#sez-offline' });
  await context.close();

  ({ context, page } = await apri({ scuro: true }));
  await finoAScrivere(page);
  await page.waitForTimeout(400);
  await page.getByRole('button', { name: 'Un aiuto' }).click();
  await page.locator('.hint-text').waitFor();
  await scatta(page, '8-tema-scuro.png', 'Anche con il tema scuro', { scuro: true });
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
