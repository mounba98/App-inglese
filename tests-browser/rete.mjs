// Telefono economico e rete cattiva, in un Chromium con il service worker vero e la memoria che resta:
// primo avvio lento, uso senza internet, versioni nuove, risposte sbagliate del server, memoria negata.
// Uso: node tests-browser/rete.mjs   (serve Playwright, come percorso.mjs)
import assert from 'node:assert/strict';
import { mkdtempSync, rmSync, readFileSync } from 'node:fs';
import { execSync } from 'node:child_process';
import { createRequire } from 'node:module';
import { fileURLToPath } from 'node:url';
import { tmpdir } from 'node:os';
import path from 'node:path';
import { serverRete } from './server-rete.mjs';

const root = path.join(path.dirname(fileURLToPath(import.meta.url)), '..');
const levels = JSON.parse(readFileSync(path.join(root, 'content/levels.json'), 'utf8'));
function playwright() {
  const require = createRequire(import.meta.url);
  try { return require('playwright'); } catch {
    return createRequire(path.join(execSync('npm root -g').toString().trim(), 'x.js'))('playwright');
  }
}
const { chromium } = playwright();

// Chi usa già l'app, senza salvataggio online.
const GIA_USATA = {
  'inglese-profilo': JSON.stringify({ nome: 'Anna', genere: 'f' }),
  'inglese-v1-online': '0',
  'inglese-v1': JSON.stringify({ completed: ['l1-01'], cards: { [levels[1].lessons[0].items[0].id]: { box: 1, due: '2020-01-01' } }, topicsOpen: true }),
};

let rete;
const errori = [];
const aperti = [];

// Un telefono con la sua memoria su disco (cache HTTP compresa: niente «route», che la spegne).
// Nessuna richiesta esce dal computer: ogni altro nome non si risolve.
async function telefono({ memoria = GIA_USATA, prima = null } = {}) {
  const cartella = mkdtempSync(path.join(tmpdir(), 'rete-'));
  const context = await chromium.launchPersistentContext(cartella, {
    viewport: { width: 360, height: 740 }, locale: 'it-IT', reducedMotion: 'reduce', serviceWorkers: 'allow',
    args: ['--host-resolver-rules=MAP * ~NOTFOUND, EXCLUDE 127.0.0.1'],
  });
  context.setDefaultTimeout(15000);
  aperti.push({ context, cartella });
  if (prima) await context.addInitScript(prima);
  if (memoria) {
    await context.addInitScript((m) => {
      if (location.protocol !== 'http:') return; // la scheda vuota
      if (localStorage.getItem('prova-avviata')) return;
      localStorage.setItem('prova-avviata', '1');
      for (const [k, v] of Object.entries(m)) localStorage.setItem(k, v);
    }, memoria);
  }
  context.on('page', (p) => p.on('pageerror', (e) => errori.push(String(e))));
  const page = context.pages()[0];
  page.on('pageerror', (e) => errori.push(String(e)));
  return { context, page };
}

const titolo = (page, nome) => page.getByRole('heading', { name: nome, exact: true }).waitFor();
const tocca = (page, nome) => page.getByRole('button', { name: nome }).first().click();
const home = (page) => page.locator('.hero').waitFor();
const cache = (page) => page.evaluate(async () => (await caches.keys()).filter((k) => k !== 'inglese-audio-v1').sort());
const offlinePronto = (page) => page.waitForFunction(() => navigator.serviceWorker.controller);
// Da quale pubblicazione arrivano codice, stile e contenuti della pagina aperta.
const versioni = (page) => page.evaluate(() => [
  document.documentElement.dataset.vApp,
  getComputedStyle(document.documentElement).getPropertyValue('--versione').trim(),
  /\[(\w+)\]/.exec(document.querySelector('.hero')?.innerText ?? '')?.[1] ?? null,
]);
// Chiede di cercare la versione nuova e aspetta com'è andata: «installed», «redundant» o niente di nuovo.
const cercaVersione = (page) => page.evaluate(async () => {
  const r = await navigator.serviceWorker.getRegistration();
  const esito = new Promise((ok) => {
    r.addEventListener('updatefound', () => {
      const w = r.installing;
      w.addEventListener('statechange', () => { if (w.state !== 'installing') ok(w.state); });
    }, { once: true });
  });
  await r.update().catch(() => {});
  return esito;
});

const prove = {
  'rete lenta: si dice che sta caricando, non che è rotta; niente file scaricati due volte': async () => {
    const { page } = await telefono({ memoria: null });
    rete.ritardi.set('/content/topics.json', 9000);
    await page.goto(rete.base, { waitUntil: 'commit' });
    await page.getByText('La connessione è lenta: sto ancora caricando.').waitFor();
    rete.ritardi.clear();
    await titolo(page, 'Imparo l\'inglese');
    await offlinePronto(page);
    const scaricati = rete.richieste.filter((r) => r.stato === 200);
    const doppi = scaricati.map((r) => r.percorso).filter((p, i, tutti) => p.startsWith('/content/') && tutti.indexOf(p) !== i);
    assert.deepEqual(doppi, [], 'i contenuti appena scaricati non si riscaricano per la copia offline');
    const byte = scaricati.reduce((n, r) => n + r.byte, 0);
    assert.ok(byte < 600_000, `primo avvio: ${byte} byte`);
  },

  'senza internet dopo il primo avvio: lezione, ripasso, argomenti, impostazioni e privacy': async () => {
    const parola = levels[1].lessons[0].items[0];
    rete.audio = { [parola.id]: `${parola.id}.mp3?v=0123456789abcdef&b=100` };
    const { context, page } = await telefono();
    await page.goto(rete.base);
    await home(page);
    await offlinePronto(page);
    await page.reload(); // l'elenco degli audio passa dal service worker e resta
    await home(page);
    rete.spento = true;
    await context.setOffline(true);
    await page.close();
    const p = await context.newPage();
    await p.goto(rete.base);
    await home(p);
    await tocca(p, 'Inizia la lezione');
    await p.getByRole('button', { name: 'Inizia', exact: true }).click();
    await p.locator('.card p.en').first().waitFor();
    await tocca(p, 'Esci');
    await tocca(p, /^Ripasso/);
    await titolo(p, 'Scrivi in inglese');
    await tocca(p, 'Ascolta'); // audio mai scaricato
    await p.locator('.senza-audio').filter({ hasText: 'Sei senza internet' }).waitFor();
    await p.locator('#risposta').fill(parola.en);
    await tocca(p, 'Controlla');
    await tocca(p, 'Torna alla home');
    await tocca(p, /^Argomenti/);
    await titolo(p, 'Argomenti');
    await tocca(p, 'Indietro');
    await tocca(p, 'Impostazioni');
    await titolo(p, 'Impostazioni');
    await tocca(p, 'Informazioni');
    await p.getByRole('link', { name: 'Informativa sulla privacy completa' }).click();
    await titolo(p, 'Privacy di «Imparo l\'inglese»');
  },

  'versione nuova: la lezione non si tocca, «Aggiorna» nella home, o basta richiudere': async () => {
    const { context, page } = await telefono();
    await page.goto(rete.base);
    await home(page);
    await offlinePronto(page);
    await tocca(page, 'Inizia la lezione');
    await page.getByRole('button', { name: 'Inizia', exact: true }).click();
    await tocca(page, 'Avanti');
    const schermo = await page.locator('#app').innerText();
    rete.versione = 'b';
    assert.equal(await cercaVersione(page), 'installed');
    assert.equal(await page.locator('#app').innerText(), schermo, 'la lezione resta dov\'era, senza avvisi');
    assert.deepEqual(await cache(page), ['inglese-a', 'inglese-b']);
    await tocca(page, 'Esci');
    const domanda = page.locator('dialog.conferma');
    if (await domanda.count()) await domanda.getByRole('button', { name: 'Esci' }).click();
    await page.locator('.versione-nuova').filter({ hasText: 'C\'è una versione nuova.' }).waitFor();
    assert.deepEqual(await versioni(page), ['a', 'a', 'a'], 'tutto della versione di prima');
    const prima = await page.evaluate(() => localStorage.getItem('inglese-v1'));
    await tocca(page, 'Aggiorna');
    await page.waitForFunction(() => document.documentElement.dataset.vApp === 'b');
    await home(page);
    assert.deepEqual(await versioni(page), ['b', 'b', 'b'], 'tutto della versione nuova');
    assert.equal(await page.locator('.versione-nuova').count(), 0);
    assert.equal(await page.evaluate(() => localStorage.getItem('inglese-v1')), prima, 'i progressi restano');
    assert.deepEqual(await cache(page), ['inglese-b']);

    // Arriva con la home aperta: il fuoco resta dov'è e lo si dice al lettore di schermo.
    await page.getByRole('button', { name: /^Tutte le lezioni/, disabled: false }).waitFor(); // finito il blocco dei 300 ms
    await page.getByRole('button', { name: /^Tutte le lezioni/ }).focus();
    rete.versione = 'c';
    assert.equal(await cercaVersione(page), 'installed');
    await page.locator('#annuncio').filter({ hasText: 'C\'è una versione nuova.' }).waitFor();
    assert.match(await page.evaluate(() => document.activeElement.textContent), /^Tutte le lezioni/);
    // Senza toccare niente: si chiude l'app e alla riapertura è già quella nuova.
    await context.newPage();
    await page.close();
    const p = context.pages().at(-1);
    await p.waitForTimeout(1500); // il tempo di riaprire: senza schede la versione in attesa prende il posto
    await p.goto(rete.base);
    await home(p);
    assert.deepEqual(await versioni(p), ['c', 'c', 'c']);

    // Scaricamento a metà: resta quella di prima, intera, e si apre anche senza internet.
    rete.versione = 'd';
    rete.guasti.set('/content/topics.json', 'stacca');
    assert.equal(await cercaVersione(p), 'redundant');
    assert.deepEqual(await cache(p), ['inglese-c']);
    rete.spento = true;
    await context.setOffline(true);
    await p.reload();
    await home(p);
    assert.deepEqual(await versioni(p), ['c', 'c', 'c']);
  },

  'errori e pagina del Wi-Fi: niente schermo bianco, niente di sbagliato salvato, «Riprova»': async () => {
    let page;
    for (const [percorso, guasto, testo] of [
      ['/src/srs.js', 'portale', 'Non riesco ad avviare l\'app.'],
      ['/src/lesson.js', 404, 'Non riesco ad avviare l\'app.'],
      ['/content/topics.json', 500, 'Non riesco a caricare le lezioni.'],
      ['/content/levels.json', 'portale', 'Non riesco a caricare le lezioni.'],
    ]) {
      rete.guasti = new Map([[percorso, guasto]]);
      ({ page } = await telefono()); // un telefono per volta: niente file buoni rimasti in memoria
      await page.goto(rete.base);
      await page.getByText(testo).waitFor();
      await page.getByRole('button', { name: 'Riprova' }).waitFor();
      assert.deepEqual(await cache(page), [], `${percorso}: niente in cache`);
    }
    rete.guasti.clear();
    await tocca(page, 'Riprova');
    await home(page);
    await offlinePronto(page);
    // Durante un aggiornamento: la versione in uso non viene toccata.
    rete.versione = 'b';
    for (const [percorso, guasto] of [['/src/srs.js', 'portale'], ['/index.html', 'portale'], ['/content/topics.json', 404]]) {
      rete.guasti = new Map([[percorso, guasto]]);
      assert.equal(await cercaVersione(page), 'redundant', percorso);
      assert.deepEqual(await cache(page), ['inglese-a'], percorso);
    }
    await page.reload();
    await home(page);
    assert.deepEqual(await versioni(page), ['a', 'a', 'a']);
  },

  'memoria piena, negata o senza cache: l\'app va e lo dice': async () => {
    const casi = {
      'memoria piena': () => { Storage.prototype.setItem = () => { throw new DOMException('piena', 'QuotaExceededError'); }; },
      'memoria negata': () => { Object.defineProperty(window, 'localStorage', { get() { throw new DOMException('no', 'SecurityError'); } }); },
    };
    for (const [nome, prima] of Object.entries(casi)) {
      const { page } = await telefono({ memoria: null, prima });
      await page.goto(rete.base);
      await page.locator('.avviso-memoria').waitFor();
      await page.getByRole('radio', { name: 'Al femminile' }).click();
      await tocca(page, 'Iniziamo');
      await tocca(page, /^Da zero/);
      await tocca(page, /^No, solo su questo telefono/);
      await home(page);
      assert.equal(await page.locator('.avviso-memoria').count(), 1, nome);
      await tocca(page, 'Inizia la lezione');
      await page.locator('.teoria').waitFor();
    }
    const { page } = await telefono({
      prima: () => {
        CacheStorage.prototype.open = async () => { throw new DOMException('no', 'SecurityError'); };
        Object.defineProperty(window, 'indexedDB', { get: () => undefined });
      },
    });
    await page.goto(rete.base);
    await home(page);
    assert.equal(await page.locator('.avviso-memoria').count(), 0);
    await tocca(page, 'Impostazioni');
    await titolo(page, 'Impostazioni');
  },
};

let fallite = 0;
const inizio = Date.now();
for (const [nome, prova] of Object.entries(prove)) {
  const t = Date.now();
  errori.length = 0;
  rete = await serverRete(root);
  try {
    await prova();
    // Con i guasti voluti, gli errori di avvio nella pagina sono attesi.
    if (!nome.startsWith('errori')) assert.deepEqual(errori, [], 'errori nella pagina');
    console.log(`ok      ${nome}  (${((Date.now() - t) / 1000).toFixed(1)} s)`);
  } catch (e) {
    fallite += 1;
    console.error(`FALLITA ${nome}\n${e.stack ?? e}\n${errori.join('\n')}`);
  } finally {
    for (const { context, cartella } of aperti.splice(0)) {
      await context.close().catch(() => {});
      rmSync(cartella, { recursive: true, force: true, maxRetries: 3 });
    }
    rete.chiudi();
  }
}
console.log(`${Object.keys(prove).length - fallite}/${Object.keys(prove).length} prove in ${((Date.now() - inizio) / 1000).toFixed(1)} s`);
process.exitCode = fallite ? 1 : 0;
