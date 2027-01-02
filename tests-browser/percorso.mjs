// Prova del percorso principale in un browser vero (schermo largo 360 px).
// Di norma è Chromium; MOTORE=webkit usa il motore di Safari, quello di tutti i browser su iPhone.
// Uso: node tests-browser/percorso.mjs   (serve Playwright: nella CI lo installa il job «browser»)
// Il server vero del salvataggio non viene mai contattato: le richieste sono simulate e contate qui.
import assert from 'node:assert/strict';
import { createServer } from 'node:http';
import { readFile } from 'node:fs/promises';
import { readFileSync } from 'node:fs';
import { execSync } from 'node:child_process';
import { createRequire } from 'node:module';
import { fileURLToPath } from 'node:url';
import path from 'node:path';

const root = path.join(path.dirname(fileURLToPath(import.meta.url)), '..');
const leggi = (f) => JSON.parse(readFileSync(path.join(root, f), 'utf8'));
const levels = leggi('content/levels.json');
const topics = leggi('content/topics.json');
const BACKEND = leggi('content/corso.json').salvataggio.url;

// Playwright del progetto (o in NODE_PATH), altrimenti quello installato globalmente.
function playwright() {
  const require = createRequire(import.meta.url);
  try { return require('playwright'); } catch {
    return createRequire(path.join(execSync('npm root -g').toString().trim(), 'x.js'))('playwright');
  }
}

// --- Server statico ---
const TIPI = { '.html': 'text/html', '.js': 'text/javascript', '.mjs': 'text/javascript', '.css': 'text/css', '.json': 'application/json', '.webmanifest': 'application/manifest+json', '.svg': 'image/svg+xml', '.png': 'image/png' };
// Il sito «pubblicato»: versione dell'app, elenco audio (vuoto di norma) e rete che si può staccare.
const sito = { versione: 'prova-1', audio: {}, spento: false };
// Un decimo di secondo di silenzio (WAV): l'audio vero si genera solo alla pubblicazione.
const silenzio = (() => {
  const b = Buffer.alloc(44 + 800, 128);
  b.write('RIFF'); b.writeUInt32LE(36 + 800, 4); b.write('WAVEfmt ', 8); b.writeUInt32LE(16, 16);
  b.writeUInt16LE(1, 20); b.writeUInt16LE(1, 22); b.writeUInt32LE(8000, 24); b.writeUInt32LE(8000, 28);
  b.writeUInt16LE(1, 32); b.writeUInt16LE(8, 34); b.write('data', 36); b.writeUInt32LE(800, 40);
  return b;
})();
const server = createServer(async (req, res) => {
  let p = decodeURIComponent(new URL(req.url, 'http://x').pathname);
  if (p.endsWith('/')) p += 'index.html';
  if (sito.spento) return req.socket.destroy();
  if (p === '/audio/index.json') {
    res.writeHead(200, { 'Content-Type': 'application/json' });
    return res.end(JSON.stringify(sito.audio));
  }
  if (p.startsWith('/audio/')) {
    res.writeHead(200, { 'Content-Type': 'audio/wav' });
    return res.end(silenzio);
  }
  try {
    const file = path.join(root, path.normalize(p));
    let dati = await readFile(file);
    if (p === '/sw.js') dati = dati.toString().replace('__VERSIONE__', sito.versione);
    res.writeHead(200, { 'Content-Type': `${TIPI[path.extname(file)] ?? 'application/octet-stream'}; charset=utf-8` });
    res.end(dati);
  } catch {
    res.writeHead(404);
    res.end();
  }
});
await new Promise((ok) => server.listen(0, '127.0.0.1', ok));
const base = `http://127.0.0.1:${server.address().port}/`;

const MOTORE = process.env.MOTORE || 'chromium';
const browser = await playwright()[MOTORE].launch();
const errori = []; // errori della console e della pagina, di tutte le prove

// Un telefono nuovo: memoria vuota, oppure quella indicata (scritta una sola volta).
async function telefono({ memoria = null, serviceWorker = false, audio = false, prima = null } = {}) {
  const context = await browser.newContext({
    viewport: { width: 360, height: 740 }, locale: 'it-IT', hasTouch: true, isMobile: true,
    reducedMotion: 'reduce', serviceWorkers: serviceWorker ? 'allow' : 'block',
  });
  context.setDefaultTimeout(8000);
  const chiamate = []; // richieste al server del salvataggio
  await context.route((url) => !url.href.startsWith(base), (route) => route.abort());
  await context.route(`${BACKEND}/**`, (route) => {
    const cors = { 'access-control-allow-origin': '*', 'access-control-allow-headers': '*' };
    if (route.request().method() === 'OPTIONS') return route.fulfill({ status: 204, headers: cors });
    const nome = route.request().url().split('/').pop();
    chiamate.push(nome);
    if (nome === 'carica_progressi') return route.fulfill({ status: 200, headers: cors, contentType: 'application/json', body: 'null' });
    return route.fulfill({ status: 204, headers: cors });
  });
  // L'audio si genera solo alla pubblicazione: qui l'indice è vuoto.
  if (!audio) await context.route(`${base}audio/**`, (route) => route.fulfill({ contentType: 'application/json', body: '{}' }));
  if (prima) await context.addInitScript(prima);
  if (memoria) {
    await context.addInitScript((m) => {
      if (localStorage.getItem('prova-avviata')) return;
      localStorage.setItem('prova-avviata', '1');
      for (const [k, v] of Object.entries(m)) localStorage.setItem(k, v);
    }, memoria);
  }
  const page = await context.newPage();
  page.on('pageerror', (e) => errori.push(String(e)));
  page.on('console', (m) => { if (m.type() === 'error') errori.push(m.text()); });
  await page.goto(base);
  return { context, page, chiamate };
}

const titolo = (page, nome) => page.getByRole('heading', { name: nome, exact: true }).waitFor();
// «Indietro» c'è in cima e in fondo nelle pagine lunghe: basta il primo.
const tocca = (page, nome) => (nome === 'Indietro' ? page.getByRole('button', { name: nome }).first() : page.getByRole('button', { name: nome })).click();

// La conferma riporta la variante accettata più vicina: la punteggiatura può cambiare.
const comeScritta = (en) => new RegExp(en.split(/[\s,.!?;:]+/).filter(Boolean).map((p) => p.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')).join('[\\s,.!?;:]+'));

// Nessuno scorrimento orizzontale a 360 px.
async function entraNelloSchermo(page, dove) {
  const w = await page.evaluate(() => document.documentElement.scrollWidth);
  assert.ok(w <= 360, `${dove}: la pagina è larga ${w}px`);
}

const memorizzati = (page) => page.evaluate(() => JSON.parse(localStorage.getItem('inglese-v1')));

// Progressi senza profilo: una schermata con nome e genere, e basta.
async function soloProfilo(page) {
  await titolo(page, 'Ho ritrovato i tuoi progressi. Ancora una domanda');
  assert.equal(await page.getByRole('button', { name: /codice|copia|Da zero/ }).count(), 0);
  await entraNelloSchermo(page, 'progressi ritrovati');
  await page.getByRole('radio', { name: 'Al femminile' }).click();
  await tocca(page, 'Vai alla home');
}

// Utente nuovo: benvenuto, punto di partenza, salvataggio online «No».
async function nuovoUtente(page, partenza) {
  await page.getByLabel('Come ti chiami? (se vuoi)').fill('Anna');
  await page.getByRole('radio', { name: 'Al femminile' }).click();
  await entraNelloSchermo(page, 'benvenuto');
  await tocca(page, 'Iniziamo');
  await titolo(page, 'Da dove vuoi cominciare?');
  await entraNelloSchermo(page, 'punto di partenza');
  await tocca(page, partenza);
  await titolo(page, 'Vuoi salvare i progressi anche online?');
  await entraNelloSchermo(page, 'domanda sul salvataggio');
  await tocca(page, /^No, solo su questo telefono/);
  await page.locator('.hero').waitFor();
}

// Una lezione normale: al primo elemento una scelta sbagliata, poi «Un aiuto» e «Mostra la risposta».
async function lezioneNormale(page, lezione) {
  await tocca(page, 'Inizia la lezione');
  await page.locator('.teoria').waitFor();
  await entraNelloSchermo(page, 'teoria');
  await page.getByRole('button', { name: 'Inizia', exact: true }).click();
  for (const [i, item] of lezione.items.entries()) {
    const en = page.locator('.card p.en');
    await en.filter({ hasText: item.en }).waitFor();
    if (i === 0) await entraNelloSchermo(page, 'impara');
    await tocca(page, 'Avanti');

    const opzioni = page.locator('button.option');
    await opzioni.first().waitFor();
    const giusta = page.getByRole('button', { name: item.en, exact: true });
    if (i === 0) {
      await entraNelloSchermo(page, 'scegli');
      const testi = await opzioni.allInnerTexts();
      await page.getByRole('button', { name: testi.find((t) => t.trim() !== item.en).trim(), exact: true }).click();
      await page.getByText(`La risposta giusta è: ${item.en}`).waitFor();
      await tocca(page, 'Avanti');
    } else await giusta.click();

    const campo = page.locator('#risposta');
    await campo.waitFor();
    if (i === 0) {
      await tocca(page, 'Controlla');
      await page.getByText('Scrivi la risposta, oppure tocca «Un aiuto»').waitFor();
      await tocca(page, 'Un aiuto');
      await page.locator('.hint-text').waitFor();
      await entraNelloSchermo(page, 'scrivi con aiuto');
      await tocca(page, 'Mostra la risposta');
      await page.getByText(`La risposta è: ${item.en}`).waitFor();
      await tocca(page, 'Avanti');
    } else {
      await campo.fill(item.en);
      await tocca(page, 'Controlla');
      await page.locator('.esito-prima').filter({ hasText: `«${item.en}»: giusto!` }).waitFor();
    }
  }
  await page.locator('.card.fine').waitFor();
  await page.getByRole('heading', { name: 'Queste le ripassiamo ancora:' }).waitFor();
  await entraNelloSchermo(page, 'fine lezione');
}

const prove = {
  'utente nuovo, «Da zero» e «No»: alfabeto e una lezione, senza chiamate al server': async () => {
    const { context, page, chiamate } = await telefono();
    await nuovoUtente(page, /^Da zero/);
    const [alfabeto, numeri] = [levels[0].lessons[0], levels[1].lessons[0]];
    await page.locator('.hero h2').filter({ hasText: alfabeto.title }).waitFor();
    await entraNelloSchermo(page, 'home');

    await tocca(page, 'Inizia la lezione');
    await page.locator('.teoria').waitFor();
    await page.getByRole('button', { name: 'Inizia', exact: true }).click();
    await titolo(page, 'Ascolta e ripeti');
    assert.equal(await page.locator('.ascolto-riga').count(), alfabeto.items.length);
    await entraNelloSchermo(page, 'alfabeto');
    await tocca(page, 'Ho finito');
    await page.locator('.card.fine').waitFor();
    await tocca(page, 'Torna alla home');

    // Il livello 1 può avere più lezioni di ascolto: la successiva è comunque la seconda del corso.
    const tutte = levels.flatMap((l) => l.lessons);
    assert.equal(tutte[1].id, numeri.id, 'la prova si aspetta che dopo l\'alfabeto vengano i numeri');
    await page.locator('.hero h2').filter({ hasText: numeri.title }).waitFor();
    await lezioneNormale(page, numeri);
    await page.goBack(); // lezione finita: si va a casa, senza domande
    await page.locator('.hero').waitFor();
    assert.equal(await page.locator('dialog').count(), 0);
    assert.deepEqual((await memorizzati(page)).completed, [alfabeto.id, numeri.id]);
    assert.deepEqual(chiamate, [], 'con «No» non deve partire niente');
    await context.close();
  },

  '«So le basi» comincia dal livello 5': async () => {
    const { context, page, chiamate } = await telefono();
    await nuovoUtente(page, /^So le basi/);
    await page.locator('.hero').getByText(`Livello 5 di ${levels.length}`).waitFor();
    await page.locator('.hero h2').filter({ hasText: levels[4].lessons[0].title }).waitFor();
    assert.deepEqual(chiamate, []);
    await context.close();
  },

  'chi usava già l\'app: progressi, lezione di oggi, argomenti e impostazioni': async () => {
    const fatte = levels.slice(0, 4).flatMap((l) => l.lessons.map((x) => x.id));
    const carta = levels[2].lessons[0].items[0].id;
    const { context, page, chiamate } = await telefono({
      memoria: {
        'inglese-v1': JSON.stringify({ completed: fatte, cards: { [carta]: { box: 3, due: '2099-01-01' } }, topicsOpen: false }),
        'inglese-v1-codice': 'ABCD-EFGH-JKLM',
        'inglese-v1-codice-ok': '1',
      },
    });
    // Niente benvenuto: solo nome e genere. Il salvataggio resta acceso com'era.
    await soloProfilo(page);
    const oggi = levels[4].lessons[0];
    await page.locator('.hero h2').filter({ hasText: oggi.title }).waitFor();
    const dopo = await memorizzati(page);
    assert.deepEqual(dopo.completed, fatte);
    assert.deepEqual(dopo.cards[carta], { box: 3, due: '2099-01-01' });
    await page.waitForFunction(() => localStorage.getItem('inglese-v1-ultimo') !== null);
    assert.ok(chiamate.includes('salva_progressi'), 'il salvataggio di chi c\'era già resta acceso');

    await tocca(page, /^Argomenti/);
    await titolo(page, 'Argomenti');
    assert.equal(await page.locator('button.argomento').count(), topics.length);
    assert.ok(await page.locator('.gruppo-argomenti h2').count() >= 2);
    await entraNelloSchermo(page, 'argomenti');
    const tema = topics[topics.length - 1];
    const riga = page.getByRole('button', { name: new RegExp(`^${tema.title.replace(/[()]/g, '\\$&')}`) });
    await riga.scrollIntoViewIfNeeded();
    // La posizione si legge nell'istante del tocco: per toccare la riga Playwright può scorrere ancora.
    await page.evaluate(() => addEventListener('click', () => { window.yAlTocco = window.scrollY; }, { capture: true, once: true }));
    await riga.click();
    const y = await page.evaluate(() => window.yAlTocco);
    assert.ok(y > 0, 'la riga toccata è in fondo alla pagina');
    await titolo(page, tema.title);
    await entraNelloSchermo(page, 'un argomento');
    await tocca(page, new RegExp(`^${tema.lessons[0].title.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')}`));
    await page.locator('.teoria').waitFor();
    await tocca(page, 'Esci');
    await titolo(page, tema.title);
    // Con il tasto del telefono: lezione di un argomento → argomento, chiedendo prima se si è già risposto.
    await tocca(page, new RegExp(`^${tema.lessons[0].title.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')}`));
    await page.getByRole('button', { name: 'Inizia', exact: true }).click();
    await tocca(page, 'Avanti');
    await page.locator('button.option').first().waitFor();
    await page.goBack();
    await page.locator('dialog.conferma').getByRole('button', { name: 'Esci' }).click();
    await titolo(page, tema.title);
    await tocca(page, 'Indietro');
    await titolo(page, 'Argomenti');
    assert.equal(await page.evaluate(() => window.scrollY), y, 'la pagina Argomenti torna dove era');
    await tocca(page, 'Indietro');

    await tocca(page, 'Impostazioni');
    await titolo(page, 'Impostazioni');
    await page.getByRole('radio', { name: 'Scuro' }).click();
    await page.getByRole('radio', { name: 'Molto grande' }).click();
    const aspetto = () => page.evaluate(() => [document.documentElement.getAttribute('data-tema'), document.documentElement.style.getPropertyValue('--scala')]);
    assert.deepEqual(await aspetto(), ['scuro', '1.25']);
    await entraNelloSchermo(page, 'impostazioni');
    await page.reload();
    await page.locator('.hero').waitFor();
    assert.deepEqual(await aspetto(), ['scuro', '1.25'], 'tema e grandezza restano dopo la riapertura');
    await entraNelloSchermo(page, 'home con testo molto grande');
    await tocca(page, /^Argomenti/);
    await titolo(page, 'Argomenti');
    await entraNelloSchermo(page, 'argomenti con testo molto grande');
    await context.close();
  },

  'gli audio restano dopo un aggiornamento, e si scaricano per usarli senza internet': async () => {
    const alfabeto = levels[0].lessons[0];
    sito.versione = 'prova-1';
    sito.audio = Object.fromEntries(levels[0].lessons.flatMap((l) => l.items).map((i) => [i.id, `${i.id}.mp3?v=0123456789abcdef&b=${silenzio.length}`]));
    const { context, page } = await telefono({
      serviceWorker: true, audio: true,
      prima: () => {
        window.ascolti = [];
        window.Audio = class extends window.Audio {
          constructor(src) {
            super(src);
            this.addEventListener('ended', () => window.ascolti.push('sentito'));
            this.addEventListener('error', () => window.ascolti.push('errore'));
          }
        };
      },
    });
    await page.waitForFunction(() => navigator.serviceWorker.controller);
    await nuovoUtente(page, /^Da zero/);
    const apriAlfabeto = async () => {
      await tocca(page, 'Inizia la lezione');
      await page.getByRole('button', { name: 'Inizia', exact: true }).click();
      await titolo(page, 'Ascolta e ripeti');
    };
    const ascolta = async (n) => {
      await page.evaluate(() => { window.ascolti = []; });
      await page.locator('.ascolto-riga button').nth(n).click();
      await page.waitForFunction(() => window.ascolti.length > 0);
      return page.evaluate(() => window.ascolti[0]);
    };
    const senzaRete = async (si) => { sito.spento = si; await context.setOffline(si); };

    await apriAlfabeto();
    assert.equal(await ascolta(0), 'sentito');

    // Nuova pubblicazione: la versione dell'app cambia, l'audio già sentito no.
    sito.versione = 'prova-2';
    await page.evaluate(() => navigator.serviceWorker.getRegistration().then((r) => r.update()));
    await tocca(page, 'Esci');
    await tocca(page, 'Aggiorna'); // la versione nuova parte solo a richiesta (vedi anche rete.mjs)
    await page.locator('.hero').waitFor();
    await page.waitForFunction(async () => (await caches.keys()).sort().join() === 'inglese-audio-v1,inglese-prova-2');
    await senzaRete(true);
    await page.reload();
    await page.locator('.hero').waitFor();
    await apriAlfabeto();
    assert.equal(await ascolta(0), 'sentito', 'l\'audio già sentito c\'è ancora, senza internet');
    assert.equal(await page.locator('.senza-audio').count(), 0);
    await ascolta(1); // mai sentito
    await page.locator('.senza-audio').filter({ hasText: 'Usare l\'app senza internet' }).waitFor();
    await entraNelloSchermo(page, 'audio mancante');

    // Con la rete si scarica il livello; poi anche quello mai sentito funziona.
    await senzaRete(false);
    await tocca(page, 'Esci');
    await tocca(page, 'Impostazioni');
    await tocca(page, 'Scarica gli audio di questo livello');
    await page.getByText('Fatto: gli audio sono sul telefono.').waitFor();
    await entraNelloSchermo(page, 'scarica gli audio');
    await senzaRete(true);
    await tocca(page, 'Indietro');
    await apriAlfabeto();
    assert.equal(await ascolta(1), 'sentito');
    await tocca(page, 'Esci');
    await tocca(page, 'Impostazioni');
    await tocca(page, 'Cancella gli audio scaricati');
    await page.getByText('ho tolto gli audio dal telefono').waitFor();
    await senzaRete(false);
    await context.close();
    // Le richieste fallite apposta, senza rete, finiscono in console: sono attese.
    errori.splice(0, errori.length, ...errori.filter((e) => !/Failed to load resource|ERR_INTERNET_DISCONNECTED|status of 503/.test(e)));
    sito.audio = {};
  },

  'tasto indietro: benvenuto, pagine, lezione con domanda, avanti e ricarica': async () => {
    const { context, page } = await telefono();
    const inizio = page.url();
    const indietro = () => page.goBack();
    const home = () => page.locator('.hero').waitFor();
    const domanda = page.locator('dialog.conferma');
    const nellaDomanda = (nome) => domanda.getByRole('button', { name: nome }).click();
    const voci = () => page.evaluate(() => [history.length, history.state]);

    // Benvenuto: si torna al passo prima, e la domanda sul salvataggio non si salta.
    await page.getByLabel('Come ti chiami? (se vuoi)').fill('Anna');
    await page.getByRole('radio', { name: 'Al femminile' }).click();
    await tocca(page, 'Come usiamo i dati');
    await titolo(page, 'Informazioni');
    await indietro();
    assert.equal(await page.getByLabel('Come ti chiami? (se vuoi)').inputValue(), 'Anna');
    await tocca(page, 'Iniziamo');
    await titolo(page, 'Da dove vuoi cominciare?');
    await tocca(page, /^Me la cavo/);
    await titolo(page, 'Vuoi salvare i progressi anche online?');
    await indietro();
    await titolo(page, 'Da dove vuoi cominciare?');
    await indietro();
    await tocca(page, 'Iniziamo');
    await page.getByRole('button', { name: /^Da zero/ }).click();
    await titolo(page, 'Vuoi salvare i progressi anche online?');
    await tocca(page, /^No, solo su questo telefono/);
    await home();

    // Pagine e sotto-pagine: ognuna torna a quella da cui si è aperta.
    await tocca(page, 'Impostazioni');
    for (const [apri, nome] of [['Informazioni', 'Informazioni'], ['Cambia punto di partenza', 'Da dove vuoi cominciare?']]) {
      await tocca(page, apri);
      await titolo(page, nome);
      await indietro();
      await titolo(page, 'Impostazioni');
    }
    await indietro();
    await home();

    // Avanti e indietro con i pulsanti a schermo: la cronologia non cresce.
    await tocca(page, /^Tutte le lezioni/);
    await tocca(page, 'Indietro');
    await home();
    const prima = (await voci())[0];
    for (let i = 0; i < 10; i += 1) {
      await tocca(page, /^Tutte le lezioni/);
      await tocca(page, 'Indietro');
      await home();
    }
    assert.deepEqual(await voci(), [prima, null]);
    await page.goForward(); // non deve riaprire niente
    await page.waitForFunction(() => history.state === null);
    await home();

    // Lezione: prima di rispondere si esce subito, dopo si chiede.
    await tocca(page, /^Tutte le lezioni/);
    await titolo(page, 'Tutte le lezioni');
    const riga = page.getByRole('button', { name: new RegExp(`^${levels[0].lessons[0].title.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')}`) });
    await riga.click();
    await page.locator('.teoria').waitFor();
    await indietro();
    await titolo(page, 'Tutte le lezioni');
    await indietro();
    await home();

    await tocca(page, 'Impostazioni');
    await tocca(page, 'Cambia punto di partenza');
    await tocca(page, /^So le basi/);
    await titolo(page, 'Impostazioni');
    await indietro();
    await home();
    const oggi = levels[4].lessons[0];
    await tocca(page, 'Inizia la lezione');
    await page.getByRole('button', { name: 'Inizia', exact: true }).click();
    await page.locator('.card p.en').filter({ hasText: oggi.items[0].en }).waitFor();
    await tocca(page, 'Avanti');
    await page.locator('button.option').first().waitFor();

    const schermo = await page.locator('#app').innerText();
    await indietro();
    await domanda.getByRole('heading', { name: 'Vuoi uscire dalla lezione?' }).waitFor();
    await entraNelloSchermo(page, 'domanda di uscita');
    await page.waitForFunction(() => history.state?.livello === 1);
    await indietro(); // con la domanda aperta vale «Continua»
    await domanda.waitFor({ state: 'detached' });
    await page.waitForFunction(() => history.state?.livello === 1);
    assert.equal(await page.locator('#app').innerText(), schermo, 'la lezione resta dov\'era');
    await tocca(page, 'Esci');
    await nellaDomanda('Continua');
    await domanda.waitFor({ state: 'detached' });
    await indietro();
    await nellaDomanda('Esci');
    await home();
    assert.deepEqual((await memorizzati(page)).completed, []);

    // Dopo la ricarica si è a casa, senza voci sotto.
    await tocca(page, /^Tutte le lezioni/);
    await page.reload();
    await home();
    await page.waitForFunction(() => history.state === null);
    assert.equal(page.url(), inizio, 'l\'indirizzo non cambia');

    // Da casa «indietro» lascia l'app.
    await page.goBack();
    assert.equal(page.url(), 'about:blank');
    await context.close();
  },

  'risposte sbagliate: «So già scriverle», suggerimento, confronto, apostrofo e aiuto': async () => {
    const { context, page } = await telefono();
    await nuovoUtente(page, /^Me la cavo/);
    const lezione = levels[6].lessons.find((l) => l.items.some((i) => i.en === 'I wasn\'t tired'));
    await tocca(page, /^Tutte le lezioni/);
    await tocca(page, new RegExp(`^${lezione.title.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')}`));
    await page.locator('.teoria').waitFor();
    await tocca(page, 'So già scriverle');
    const campo = page.locator('#risposta');
    const scrivi = async (testo) => { await campo.fill(testo); await tocca(page, 'Controlla'); };
    const [primo, secondo] = lezione.items;
    assert.equal(primo.en, 'I wasn\'t tired');

    await scrivi('I wasn\'t tred');
    await page.getByText('Quasi! Controlla come è scritto').waitFor();
    await scrivi('I was tired');
    await page.locator('.riga-confronto.giusta mark').filter({ hasText: 'wasn\'t' }).waitFor();
    await page.locator('.riga-confronto.tua mark').filter({ hasText: 'was' }).waitFor();
    await page.getByText('Le parole sottolineate sono diverse.').waitFor();
    assert.equal(await page.locator('#app').getByRole('button', { name: 'Ascolta' }).count() + await page.locator('.card .note').count(), 1);
    await entraNelloSchermo(page, 'confronto');
    await tocca(page, 'Avanti');

    await scrivi(secondo.en.replace(/'/g, ''));
    const chip = page.locator('.esito-prima');
    if (secondo.en.includes('\'')) await chip.filter({ hasText: `Giusto! Si scrive: ${secondo.en}` }).waitFor();
    else await chip.filter({ hasText: 'giusto!' }).waitFor();
    await tocca(page, 'Un aiuto');
    await scrivi(lezione.items[2].en.replace(/'/g, ''));
    await chip.filter({ hasText: 'con l\'aiuto' }).waitFor();
    assert.ok(await chip.evaluate((e) => e.getBoundingClientRect().top > document.querySelector('.prompt').getBoundingClientRect().bottom), 'la conferma non sta sopra la domanda nuova');
    await context.close();
  },

  'ritorno dopo 10 giorni: si ricomincia con 8 parole, e il codice sta su una riga': async () => {
    const giorno = (n) => new Date(Date.now() - n * 86_400_000).toLocaleDateString('sv-SE');
    const fatte = levels.slice(0, 4).flatMap((l) => l.lessons.map((x) => x.id));
    const parole = levels.slice(1, 4).flatMap((l) => l.lessons.flatMap((x) => x.items)).slice(0, 11);
    const { context, page } = await telefono({
      memoria: {
        'inglese-v1': JSON.stringify({ completed: fatte, cards: Object.fromEntries(parole.map((p) => [p.id, { box: 1, due: giorno(10) }])), topicsOpen: true }),
        'inglese-profilo': JSON.stringify({ nome: 'Luca', genere: 'm' }),
        'inglese-testo': 'enorme',
        'inglese-v1-codice': 'ABCD-EFGH-JKLM',
        'inglese-v1-ultimo': '1',
      },
    });
    await titolo(page, 'Bentornato, Luca!');
    await titolo(page, 'Ricominciamo con 8 parole');
    await page.getByRole('button', { name: /^Lezione di oggi/ }).waitFor();
    assert.equal(await page.getByRole('button', { name: /^Ripasso/ }).count(), 0);
    assert.ok(!(await page.locator('.hero, .azioni').allInnerTexts()).join().includes('11'), 'niente conto delle parole in attesa');
    await page.locator('.totali').filter({ hasText: '11 parole studiate' }).waitFor();
    const codice = page.locator('.codice');
    assert.ok(await codice.evaluate((e) => e.scrollWidth <= e.clientWidth && e.clientHeight < 2 * parseFloat(getComputedStyle(e).lineHeight)), 'il codice sta su una riga');
    assert.ok(await page.evaluate(() => document.querySelector('.hero').compareDocumentPosition(document.querySelector('.card-codice')) & Node.DOCUMENT_POSITION_FOLLOWING));
    await entraNelloSchermo(page, 'ritorno');
    await tocca(page, 'Inizia il ripasso');
    // Finito il giro di 8 restano 3 parole: si possono fare, ma la home non insiste.
    for (const parola of parole.slice(0, 8)) {
      await page.locator('#risposta').fill(parola.en);
      await tocca(page, 'Controlla');
      await page.locator('.esito-prima').filter({ hasText: comeScritta(parola.en) }).waitFor();
    }
    await page.locator('.card.fine').waitFor();
    await page.getByRole('button', { name: 'Altre 3 parole?' }).waitFor();
    assert.match(await page.getByRole('button', { name: 'Torna alla home' }).getAttribute('class') ?? '', /^$/, 'il pulsante principale resta la home');
    await entraNelloSchermo(page, 'fine ripasso');
    await tocca(page, 'Torna alla home');
    await page.getByRole('button', { name: /^Ripasso.*Altre 3 parole\? Solo se ti va\./ }).click();
    for (const parola of parole.slice(8)) {
      await page.locator('#risposta').fill(parola.en);
      await tocca(page, 'Controlla');
      await page.locator('.esito-prima').filter({ hasText: comeScritta(parola.en) }).waitFor();
    }
    await page.locator('.card.fine').getByText('Per oggi va bene così.').waitFor();
    assert.equal(await page.getByRole('button', { name: /^Altre|altra parola/ }).count(), 0);
    await context.close();
  },

  'accessibilità: fuoco sul titolo, esito annunciato, campo in vista con lo schermo basso': async () => {
    const { context, page } = await telefono({
      memoria: { 'inglese-profilo': JSON.stringify({ nome: 'Anna', genere: 'f' }), 'inglese-testo': 'enorme', 'inglese-v1-online': '0' },
    });
    await page.setViewportSize({ width: 360, height: 420 });
    const fuoco = (testo) => page.waitForFunction((t) => document.activeElement?.tagName === 'H1' && document.activeElement.textContent === t, testo);
    const annuncio = (testo) => page.locator('#annuncio').filter({ hasText: testo }).waitFor();
    const inVista = async (dove) => {
      const fuori = await page.evaluate(() => ['#risposta', 'form button[type="submit"]'].filter((s) => {
        const r = document.querySelector(s).getBoundingClientRect();
        return r.top < 0 || r.bottom > window.innerHeight + 1;
      }));
      assert.deepEqual(fuori, [], `${dove}: fuori dallo schermo`);
    };
    assert.equal(await page.evaluate(() => document.documentElement.getAttribute('data-testo')), 'enorme', 'la grandezza vale già all\'avvio');
    const lezione = levels[1].lessons[0]; // livello 1 già aperto: si parte dai numeri
    await tocca(page, /^Tutte le lezioni/);
    await fuoco('Tutte le lezioni');
    await tocca(page, 'Indietro');
    await tocca(page, /^Impostazioni/);
    await fuoco('Impostazioni');
    await tocca(page, /^Cambia punto di partenza/);
    await tocca(page, /^So le basi/);
    await tocca(page, 'Indietro');
    await tocca(page, /^Tutte le lezioni/);
    await tocca(page, new RegExp(`^${lezione.title}`));
    await fuoco(lezione.title);
    await page.getByRole('button', { name: 'Inizia', exact: true }).click();
    await fuoco('Ascolta e ripeti ad alta voce');
    await tocca(page, 'Avanti');
    await fuoco('Scegli la risposta giusta');
    const giusta = lezione.items[0].en;
    const testi = await page.locator('button.option').allInnerTexts();
    await page.getByRole('button', { name: testi.find((t) => t.trim() !== giusta).trim(), exact: true }).click();
    await annuncio(`Risposta giusta: ${giusta}`);
    await page.getByRole('button', { name: new RegExp(`^${giusta}\\s*\\(risposta giusta\\)`) }).waitFor();
    await tocca(page, 'Avanti');
    await page.waitForFunction(() => document.activeElement?.id === 'risposta');
    await page.locator('#risposta').fill('zzz');
    await page.locator('#risposta').press('Enter');
    await annuncio('Non ancora');
    await inVista('dopo un errore');
    await tocca(page, 'Un aiuto');
    await page.locator('.hint-text').waitFor();
    await inVista('dopo l\'aiuto');
    await context.close();
  },

  'copia in un file o codice dal benvenuto: si chiede solo nome e genere': async () => {
    const carta = { box: 2, due: '2099-01-01' };
    const dati = { completed: ['l1-01', 'l2-01'], cards: { [levels[1].lessons[0].items[0].id]: carta }, topicsOpen: false };
    const { context, page, chiamate } = await telefono();
    const scegli = () => page.locator('#file-copia').setInputFiles({
      name: 'copia.json', mimeType: 'application/json',
      buffer: Buffer.from(JSON.stringify({ formato: 'inglese-progressi', versione: 1, ...dati })),
    });
    await page.getByLabel('Come ti chiami? (se vuoi)').fill('Carla');
    await page.getByRole('button', { name: 'Ho una copia in un file' }).waitFor();
    await entraNelloSchermo(page, 'benvenuto con la copia');
    await scegli();
    await titolo(page, 'Riprendere questa copia?');
    await tocca(page, 'No, annulla');
    assert.equal(await page.getByLabel('Come ti chiami? (se vuoi)').inputValue(), 'Carla');
    await scegli();
    await tocca(page, 'Sì, riprendi');
    await soloProfilo(page);
    // Telefono nuovo: prima di mandare qualcosa online si chiede.
    await titolo(page, 'Vuoi salvare i progressi anche online?');
    assert.deepEqual(chiamate, []);
    await tocca(page, /^No, solo su questo telefono/);
    await page.locator('.hero').waitFor();
    assert.deepEqual((await memorizzati(page)).completed, dati.completed);
    await context.close();

    const altro = await telefono();
    await altro.context.route(`${BACKEND}/rest/v1/rpc/carica_progressi`, (route) => route.fulfill({
      status: 200, headers: { 'access-control-allow-origin': '*', 'access-control-allow-headers': '*' },
      contentType: 'application/json', body: route.request().method() === 'OPTIONS' ? '' : JSON.stringify(dati),
    }));
    await tocca(altro.page, 'Ho già un codice');
    await altro.page.locator('#codice').fill('ABCD-EFGH-JKLM');
    await tocca(altro.page, 'Recupera i progressi');
    await soloProfilo(altro.page);
    await altro.page.locator('.hero').waitFor();
    await altro.context.close();
  },

  'app lasciata aperta: tornando un altro giorno la home è quella di oggi': async () => {
    const carta = levels[1].lessons[0].items[0].id;
    const z = (n) => String(n).padStart(2, '0');
    const d = new Date();
    const oggi = `${d.getFullYear()}-${z(d.getMonth() + 1)}-${z(d.getDate())}`;
    const { context, page } = await telefono({
      memoria: {
        'inglese-v1': JSON.stringify({ completed: ['l1-01'], cards: { [carta]: { box: 1, due: '2000-01-01' } }, topicsOpen: false, ripasso: oggi, ripasso2: oggi }),
        'inglese-profilo': '{"nome":"Anna","genere":"f"}',
        'inglese-v1-online': '0',
      },
      // l'orologio della pagina si può spostare avanti
      prima: () => {
        const Vera = Date;
        window.scarto = 0;
        window.Date = class extends Vera {
          constructor(...a) { if (a.length) super(...a); else super(Vera.now() + window.scarto); }
          static now() { return Vera.now() + window.scarto; }
        };
      },
    });
    await page.getByText('Per oggi va bene così.').waitFor();
    await page.evaluate(() => {
      window.scarto = 5 * 86_400_000;
      document.dispatchEvent(new Event('visibilitychange'));
    });
    await page.getByText('1 parola pronta da ripassare.').waitFor();
    await context.close();
  },

  'fine lezione e tasto indietro: dall\'elenco e da un argomento; argomento a metà in home': async () => {
    const corta = (t) => t.lessons[0].items.length;
    const tema = [...topics].sort((a, b) => corta(a) - corta(b))[0];
    const { context, page } = await telefono({
      memoria: {
        'inglese-v1': JSON.stringify({ completed: [], cards: {}, topicsOpen: true, partenza: 'l7' }),
        'inglese-profilo': JSON.stringify({ nome: '', genere: 'f' }),
        'inglese-v1-online': '0',
      },
    });
    const esatto = (t) => new RegExp(`^${t.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')}`);
    // «Tutte le lezioni» si apre al livello di adesso, con il fuoco sul suo titolo.
    await tocca(page, /^Tutte le lezioni/);
    await page.waitForFunction(() => document.activeElement?.textContent.startsWith('Livello 7 ') && Math.abs(document.activeElement.getBoundingClientRect().top) < 80);
    await tocca(page, esatto(levels[0].lessons[0].title));
    await page.getByRole('button', { name: 'Inizia', exact: true }).click();
    await tocca(page, 'Ho finito');
    await page.locator('.card.fine').waitFor();
    await page.goBack();
    await titolo(page, 'Tutte le lezioni');
    await tocca(page, 'Indietro');

    // Argomenti: il pulsante di un gruppo porta lì il fuoco.
    await tocca(page, /^Argomenti/);
    const salto = page.locator('.salti button').last();
    const gruppo = await salto.innerText();
    await salto.click();
    await page.waitForFunction((g) => document.activeElement?.tagName === 'H2' && document.activeElement.textContent === g && document.activeElement.getBoundingClientRect().top < innerHeight / 2, gruppo);
    await tocca(page, esatto(tema.title));
    await tocca(page, esatto(tema.lessons[0].title));
    await tocca(page, 'So già scriverle');
    for (const item of tema.lessons[0].items) {
      await page.locator('#risposta').fill(item.en);
      await tocca(page, 'Controlla');
      await page.locator('.esito-prima').filter({ hasText: comeScritta(item.en) }).waitFor();
    }
    await page.getByRole('button', { name: 'Prossima lezione' }).waitFor();
    await entraNelloSchermo(page, 'fine lezione di un argomento');
    await page.goBack();
    await titolo(page, tema.title);
    await tocca(page, 'Indietro');
    await tocca(page, 'Indietro');
    await tocca(page, esatto(`Continua: ${tema.title}`));
    await titolo(page, tema.title);
    await context.close();
  },

  'la pagina della privacy si apre anche senza internet': async () => {
    const { context, page } = await telefono({ serviceWorker: true });
    await page.evaluate(() => navigator.serviceWorker.ready.then(() => true));
    await context.setOffline(true);
    await page.goto(`${base}privacy.html`);
    await titolo(page, 'Privacy di «Imparo l\'inglese»');
    await entraNelloSchermo(page, 'privacy');
    await context.close();
  },
};

let fallite = 0;
const inizio = Date.now();
try {
  for (const [nome, prova] of Object.entries(prove)) {
    const t = Date.now();
    errori.length = 0;
    try {
      await prova();
      assert.deepEqual(errori, [], 'errori nella console');
      console.log(`ok      ${nome}  (${((Date.now() - t) / 1000).toFixed(1)} s)`);
    } catch (e) {
      fallite += 1;
      console.error(`FALLITA ${nome}\n${e.stack ?? e}`);
      if (errori.length) console.error(errori.join('\n'));
      for (const c of browser.contexts()) await c.close();
    }
  }
} finally {
  await browser.close();
  server.close();
}
console.log(`${Object.keys(prove).length - fallite}/${Object.keys(prove).length} prove in ${((Date.now() - inizio) / 1000).toFixed(1)} s`);
process.exitCode = fallite ? 1 : 0;
