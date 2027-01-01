import test from 'node:test';
import assert from 'node:assert/strict';
import { createOnline } from '../src/online.js';

const CHIAVE = 'inglese-v1';
const memoria = (iniziale = {}) => {
  const m = new Map(Object.entries(iniziale));
  return { getItem: (k) => (m.has(k) ? m.get(k) : null), setItem: (k, v) => m.set(k, String(v)), removeItem: (k) => m.delete(k), m };
};
const attesa = () => { let ok; const p = new Promise((r) => { ok = r; }); return { p, ok }; };
const CODICE = 'K7M2-9QXA-RT4P';

// Sync finto: registra le chiamate; ogni metodo si può sostituire.
function fabbrica({ storage = memoria(), sync = {}, progressi = { completed: [], cards: {}, topicsOpen: false } } = {}) {
  const chiamate = [];
  const s = {
    carica: async (c) => { chiamate.push(['carica', c]); return { ok: true, dati: null }; },
    salva: async (c) => { chiamate.push(['salva', c]); return true; },
    elimina: async (c) => { chiamate.push(['elimina', c]); return true; },
    ...sync,
  };
  const timers = [];
  let t = 1_000_000;
  const cambi = [];
  const o = createOnline({
    sync: s, storage, chiave: CHIAVE,
    leggi: () => progressi,
    applica: (x) => { progressi = x; },
    random: (n) => new Uint8Array(n),
    ora: () => t,
    setT: (fn, ms) => { const id = { fn, ms, annullato: false }; timers.push(id); return id; },
    clearT: (id) => { if (id) id.annullato = true; },
    onCambio: () => cambi.push(1),
  });
  return { o, chiamate, storage, timers, cambi, avanza: (ms) => { t += ms; }, progressi: () => progressi };
}
const scatta = async (timers) => { for (const t of timers) if (!t.annullato) { t.annullato = true; await t.fn(); } };

test('prima di avvia() non parte nessuna chiamata (utente nuovo sulla schermata di benvenuto)', async () => {
  const f = fabbrica();
  f.o.programma();
  await f.o.salvaOra();
  assert.deepEqual(f.chiamate, []);
  assert.equal(f.timers.length, 0);
});

test('avvia() con codice nuovo: genera il codice e salva; la scheda del codice compare solo dopo un salvataggio riuscito', async () => {
  const f = fabbrica();
  await f.o.avvia();
  assert.equal(f.o.codice(), 'AAAA-AAAA-AAAA');
  assert.deepEqual(f.chiamate, [['salva', 'AAAA-AAAA-AAAA']]);
  assert.equal(typeof f.o.ultimo(), 'number');
  assert.equal(f.o.mostraCardCodice(), true);
  f.o.setConfermato();
  assert.equal(f.o.mostraCardCodice(), false);
  assert.equal(f.o.mostraCambioTelefono(), true);
});

test('server che non risponde: nessun salvataggio registrato, nessuna scheda del codice, nessun codice in Impostazioni', async () => {
  const f = fabbrica({ sync: { salva: async () => false, carica: async () => ({ ok: false }) } });
  await f.o.avvia();
  assert.equal(f.o.ultimo(), null);
  assert.equal(f.o.mostraCardCodice(), false);
  assert.equal(f.o.mostraCambioTelefono(), false);
  assert.equal(f.o.codiceInImpostazioni(), false);
});

test('chi aveva già confermato il codice ma non ha un salvataggio registrato lo vede ancora in Impostazioni', async () => {
  const st = memoria({ [`${CHIAVE}-codice`]: CODICE, [`${CHIAVE}-codice-ok`]: '1' });
  const f = fabbrica({ storage: st, sync: { carica: async () => ({ ok: false }) } });
  await f.o.avvia();
  assert.equal(f.o.ultimo(), null);
  assert.equal(f.o.codiceInImpostazioni(), true);
  assert.equal(f.o.mostraCambioTelefono(), true);
  assert.equal(f.o.mostraCardCodice(), false);
});

test('un salvataggio riuscito più tardi fa comparire la scheda del codice (e avvisa la pagina)', async () => {
  let su = false;
  const f = fabbrica({ sync: { salva: async () => su, carica: async () => ({ ok: true, dati: null }) } });
  await f.o.avvia();
  assert.equal(f.o.mostraCardCodice(), false);
  su = true;
  f.o.programma();
  await scatta(f.timers);
  assert.equal(f.o.mostraCardCodice(), true);
  assert.ok(f.cambi.length > 0);
});

test('salvataggio spento: nessuna chiamata, mai; assente = acceso', async () => {
  const st = memoria({ [`${CHIAVE}-codice`]: CODICE, [`${CHIAVE}-online`]: '0' });
  const f = fabbrica({ storage: st });
  assert.equal(f.o.acceso(), false);
  await f.o.avvia();
  f.o.programma();
  await f.o.salvaOra();
  await f.o.riprova();
  assert.deepEqual(f.chiamate, []);
  assert.equal(f.timers.length, 0);
  assert.equal(f.o.mostraCambioTelefono(), false);
  assert.equal(f.o.mostraCardCodice(), false);
  assert.equal(f.o.codiceInImpostazioni(), false);
  assert.equal(fabbrica().o.acceso(), true);
});

test('spegnere annulla il salvataggio in attesa; riaccendere legge e unisce, poi salva', async () => {
  const st = memoria({ [`${CHIAVE}-codice`]: CODICE });
  const f = fabbrica({ storage: st });
  await f.o.avvia();
  f.chiamate.length = 0;
  f.o.programma();
  assert.equal(f.timers.filter((t) => !t.annullato).length, 1);
  await f.o.imposta(false);
  await scatta(f.timers);
  assert.deepEqual(f.chiamate, []);
  assert.equal(st.getItem(`${CHIAVE}-online`), '0');
  await f.o.imposta(true);
  assert.deepEqual(f.chiamate.map((c) => c[0]), ['carica', 'salva']);
  assert.equal(f.o.acceso(), true);
});

test('elimina(): chiama il server, spegne, dimentica il codice; poi nessun salvataggio', async () => {
  const st = memoria({ [`${CHIAVE}-codice`]: CODICE, [`${CHIAVE}-codice-ok`]: '1', [`${CHIAVE}-ultimo`]: '5' });
  const f = fabbrica({ storage: st });
  await f.o.avvia();
  f.chiamate.length = 0;
  assert.equal(await f.o.elimina(), true);
  assert.deepEqual(f.chiamate, [['elimina', CODICE]]);
  assert.equal(f.o.acceso(), false);
  assert.equal(f.o.codice(), null);
  for (const k of ['codice', 'codice-ok', 'ultimo']) assert.equal(st.getItem(`${CHIAVE}-${k}`), null, k);
  f.o.programma();
  await f.o.salvaOra();
  assert.deepEqual(f.chiamate, [['elimina', CODICE]]);
  // riaccesa: codice nuovo
  await f.o.imposta(true);
  assert.equal(f.o.codice(), 'AAAA-AAAA-AAAA');
  assert.notEqual(f.o.codice(), CODICE);
});

test('elimina() fallita: non cambia niente e il salvataggio riprende', async () => {
  const st = memoria({ [`${CHIAVE}-codice`]: CODICE, [`${CHIAVE}-codice-ok`]: '1' });
  const f = fabbrica({ storage: st, sync: { elimina: async () => false } });
  await f.o.avvia();
  assert.equal(await f.o.elimina(), false);
  assert.equal(f.o.acceso(), true);
  assert.equal(f.o.codice(), CODICE);
  assert.equal(st.getItem(`${CHIAVE}-codice-ok`), '1');
  assert.ok(f.timers.some((t) => !t.annullato), 'il salvataggio viene riprogrammato');
});

test('corsa: un salvataggio già partito finisce PRIMA della cancellazione; nessun salvataggio dopo', async () => {
  const st = memoria({ [`${CHIAVE}-codice`]: CODICE });
  const via = attesa();
  const ordine = [];
  const f = fabbrica({
    storage: st,
    sync: {
      carica: async () => ({ ok: true, dati: null }),
      salva: async () => { ordine.push('salva-inizio'); await via.p; ordine.push('salva-fine'); return true; },
      elimina: async () => { ordine.push('elimina'); return true; },
    },
  });
  // il primo salvataggio (avvio) resta «in volo»
  const avvio = f.o.avvia();
  await new Promise((r) => setImmediate(r));
  assert.deepEqual(ordine, ['salva-inizio']);
  // nel frattempo l'utente cancella e, in più, arrivano altri salvataggi
  const el = f.o.elimina();
  f.o.programma();
  const altro = f.o.salvaOra();
  await new Promise((r) => setImmediate(r));
  assert.deepEqual(ordine, ['salva-inizio'], 'la cancellazione aspetta il salvataggio in volo');
  via.ok();
  assert.equal(await el, true);
  await avvio; await altro;
  assert.deepEqual(ordine, ['salva-inizio', 'salva-fine', 'elimina'], 'dopo «elimina» non parte nessun salvataggio');
  await scatta(f.timers);
  assert.deepEqual(ordine, ['salva-inizio', 'salva-fine', 'elimina']);
});

test('corsa: il timer di salvataggio in attesa viene annullato dalla cancellazione', async () => {
  const st = memoria({ [`${CHIAVE}-codice`]: CODICE });
  const f = fabbrica({ storage: st });
  await f.o.avvia();
  f.o.programma();
  const el = f.o.elimina();
  await el;
  await scatta(f.timers);
  assert.equal(f.chiamate.filter((c) => c[0] === 'salva').length, 1, 'solo il salvataggio dell\'avvio, prima di cancellare');
});

test('riprova(): al massimo un tentativo ogni 5 minuti, e solo se l\'ultimo non è riuscito', async () => {
  const st = memoria({ [`${CHIAVE}-codice`]: CODICE });
  const f = fabbrica({ storage: st, sync: { carica: async () => { f.chiamate.push(['carica']); return { ok: false }; } } });
  await f.o.avvia();
  assert.equal(f.chiamate.length, 1);
  await f.o.riprova();
  assert.equal(f.chiamate.length, 1, 'troppo presto');
  f.avanza(5 * 60 * 1000 + 1);
  await f.o.riprova();
  assert.equal(f.chiamate.length, 2);
  await f.o.riprova();
  assert.equal(f.chiamate.length, 2);
});

test('recupera(): codice sconosciuto, rete assente, riuscito (unisce, conferma il codice)', async () => {
  const f = fabbrica({ sync: { carica: async (c) => (c === 'AAAA-AAAA-AAAA' ? { ok: true, dati: null } : c === CODICE ? { ok: true, dati: { completed: ['l1-01'], cards: {}, topicsOpen: false } } : { ok: false }) } });
  await f.o.avvia();
  assert.equal(await f.o.recupera('BBBB-BBBB-BBBB'), 'rete');
  const f2 = fabbrica();
  assert.equal(await f2.o.recupera(CODICE), 'sconosciuto');
  const f3 = fabbrica({ sync: { carica: async () => ({ ok: true, dati: { completed: ['l1-01'], cards: {}, topicsOpen: false } }) } });
  assert.equal(await f3.o.recupera(CODICE), 'ok');
  assert.deepEqual(f3.progressi().completed, ['l1-01']);
  assert.equal(f3.o.codice(), CODICE);
  assert.equal(f3.o.confermato(), true);
});

// Utente nuovo: niente online (né codice né chiamate) finché non dice «Sì».
test('sospendi(): in attesa della risposta non parte nulla, nemmeno dopo un riavvio', async () => {
  const f = fabbrica();
  f.o.sospendi();
  await f.o.avvia();
  f.o.programma();
  await f.o.salvaOra();
  await f.o.riprova();
  assert.deepEqual(f.chiamate, []);
  assert.equal(f.o.codice(), null);
  assert.equal(f.o.daChiedere(), true);
  const dopo = fabbrica({ storage: f.storage });
  await dopo.o.avvia();
  assert.deepEqual(dopo.chiamate, []);
  assert.equal(dopo.o.daChiedere(), true);
});

test('risposta «Sì»: nasce il codice e si salva; «No»: resta tutto sul telefono', async () => {
  const si = fabbrica();
  si.o.sospendi();
  await si.o.avvia();
  await si.o.imposta(true);
  assert.equal(si.o.daChiedere(), false);
  assert.deepEqual(si.chiamate, [['salva', 'AAAA-AAAA-AAAA']]);

  const no = fabbrica();
  no.o.sospendi();
  await no.o.avvia();
  await no.o.imposta(false);
  assert.equal(no.o.daChiedere(), false);
  assert.equal(no.o.acceso(), false);
  assert.equal(no.o.codice(), null);
  assert.deepEqual(no.chiamate, []);
});

test('chi ha già un codice non viene sospeso; «Ho già un codice» vale come sì', async () => {
  const vecchio = fabbrica({ storage: memoria({ [`${CHIAVE}-codice`]: CODICE }) });
  vecchio.o.sospendi();
  assert.equal(vecchio.o.daChiedere(), false);
  assert.equal(vecchio.o.acceso(), true);

  const nuovo = fabbrica({ sync: { carica: async () => ({ ok: true, dati: { completed: ['l1-01'], cards: {} } }) } });
  nuovo.o.sospendi();
  assert.equal(await nuovo.o.recupera(CODICE), 'ok');
  assert.equal(nuovo.o.daChiedere(), false);
  assert.equal(nuovo.o.acceso(), true);
});

test('telefono che non lascia scrivere: la sospensione vale lo stesso e non si carica nulla', async () => {
  const chiuso = { getItem: () => null, setItem() { throw new Error('pieno'); }, removeItem() {} };
  for (const storage of [chiuso, null]) {
    const f = fabbrica({ storage });
    f.o.sospendi();
    await f.o.avvia();
    assert.deepEqual(f.chiamate, []);
    assert.equal(f.o.daChiedere(), true);
    await f.o.imposta(false);
    assert.deepEqual(f.chiamate, []);
    assert.equal(f.o.acceso(), false);
  }
});
