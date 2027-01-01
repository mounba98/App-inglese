// Formato compatto per il salvataggio online (solo per ciò che si manda, e solo quando è grande).
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { createSync, unisciProgressi, perOnline, daOnline, SOGLIA_COMPATTO } from '../src/sync.js';
import { createOnline } from '../src/online.js';
import { createProgress, sanitizzaProgressi } from '../src/progress.js';
import { creaCopia, leggiCopia, MAX_BYTE_COPIA } from '../src/copia.js';

const LIMITE_SERVER = 100_000; // docs/supabase-progressi.sql: pg_column_size(dati) < 100000
const leggi = (f) => JSON.parse(readFileSync(new URL(`../content/${f}`, import.meta.url), 'utf8'));
const lezioni = [...leggi('levels.json'), ...leggi('topics.json')].flatMap((g) => g.lessons);
const QUANTE = lezioni.reduce((n, l) => n + l.items.length, 0);
// Il margine promesso in docs/SALVATAGGIO.md: una quantità fissa, non un multiplo del contenuto,
// altrimenti ogni argomento nuovo lo stringerebbe senza motivo.
const CARTE_GARANTITE = 5590;
const byte = (x) => new TextEncoder().encode(x).length;

// Peso di un valore in jsonb (formato binario di PostgreSQL): 4 byte di intestazione, 4 di lunghezza
// del dato; per ogni contenitore 4 di conteggio e 4 per voce; contenitori e numeri allineati a 4.
function pesoJsonb(valore) {
  let n = 4; // intestazione varlena
  const scrivi = (x) => {
    const allinea = () => { n += (4 - (n % 4)) % 4; };
    if (typeof x === 'string') n += byte(x);
    else if (typeof x === 'number') { allinea(); n += 12; } // per eccesso
    else if (x && typeof x === 'object') {
      allinea();
      const voci = Array.isArray(x) ? x.map((v) => [null, v]) : Object.entries(x);
      n += 4 + voci.length * (Array.isArray(x) ? 4 : 8);
      for (const [k] of voci) if (k !== null) n += byte(k);
      for (const [, v] of voci) scrivi(v);
    }
  };
  scrivi(valore);
  return n;
}

const data = (giorni) => new Date(Date.UTC(2027, 0, 1) + giorni * 86_400_000).toISOString().slice(0, 10);

// «meta» carte studiate: gli id veri del corso, poi copie con id più lunghi.
// «dataDi(i)» decide scadenza di ogni carta: di norma tutte diverse il più possibile.
function tutto(meta, dataDi = (i) => ({ box: 1 + (i % 5), due: data(-((i * 7919) % 1500)) })) {
  const completed = [];
  const cards = {};
  let i = 0;
  for (let v = 0; i < meta; v++) {
    const pre = v ? `x${v}-` : '';
    for (const l of lezioni) {
      if (i >= meta) break;
      completed.push(pre + l.id);
      for (const it of l.items) cards[pre + it.id] = dataDi(i++);
    }
  }
  return { completed, cards, topicsOpen: true, partenza: 'l5', apertoFino: 'l7', ripasso: '2027-01-01' };
}

const piccolo = { completed: ['l1-01'], cards: { 'l1-01-a': { box: 2, due: '2027-01-02' } }, topicsOpen: false };
const giro = (x) => daOnline(JSON.parse(JSON.stringify(perOnline(x))));

test('sotto la soglia il formato è quello di sempre, identico', () => {
  assert.equal(perOnline(piccolo), piccolo);
  assert.deepEqual(daOnline(piccolo), { ok: true, dati: piccolo });
});

test('la soglia tiene la forma semplice ben sotto il limite anche in jsonb', () => {
  assert.ok(SOGLIA_COMPATTO <= 45_000);
  // Caso peggiore per il rapporto jsonb/testo: id cortissimi.
  const cards = {};
  let i = 0;
  while (byte(JSON.stringify({ completed: [], cards, topicsOpen: false })) <= SOGLIA_COMPATTO - 60) cards[(i++).toString(36)] = { box: 1, due: '2027-01-01' };
  const semplice = { completed: [], cards, topicsOpen: false };
  assert.equal(perOnline(semplice), semplice);
  assert.ok(pesoJsonb(semplice) < 90_000, String(pesoJsonb(semplice)));
});

test('sopra la soglia: compatto con v=2, e il giro completo non perde nulla', () => {
  const x = tutto(QUANTE);
  const c = perOnline(x);
  assert.equal(c.v, 2);
  assert.equal(typeof c.cards, 'string');
  assert.equal(typeof c.completed, 'string');
  const r = giro(x);
  assert.equal(r.ok, true);
  assert.deepEqual(r.dati, x);
  assert.ok(!('v' in r.dati));
});

test('tutto il contenuto di oggi, e 5.590 carte, con date sparse: sotto il limite del server', () => {
  const sparse = {
    'tutte diverse': undefined,
    'un giorno solo': () => ({ box: 5, due: data(0) }),
    'una data per carta': (i) => ({ box: 1 + (i % 5), due: data(-i) }),
    'uso quotidiano': (i) => ({ box: 1 + (i % 5), due: data(Math.floor(i / 10) - 200) }),
  };
  for (const meta of [QUANTE, CARTE_GARANTITE]) {
    for (const [nome, f] of Object.entries(sparse)) {
      const x = tutto(meta, f);
      assert.ok(Object.keys(x.cards).length >= meta);
      const peso = pesoJsonb(perOnline(x));
      assert.ok(peso < LIMITE_SERVER, `${meta} carte, ${nome}: ${peso}`);
      assert.deepEqual(giro(x).dati, x, `${meta} carte, ${nome}`);
    }
  }
});

test('unione tra un telefono col formato vecchio e una copia compatta', () => {
  const grande = tutto(QUANTE);
  const vecchio = { completed: ['solo-mio'], cards: { 'l1-01-a': { box: 5, due: '2099-01-01' }, 'mio-01-x': { box: 1, due: '2027-01-01' } }, topicsOpen: false };
  const u = unisciProgressi(vecchio, giro(grande).dati);
  assert.deepEqual(u.cards['l1-01-a'], { box: 5, due: '2099-01-01' });
  assert.ok(u.cards['mio-01-x']);
  assert.ok(u.completed.includes('solo-mio'));
  assert.equal(Object.keys(u.cards).length, Object.keys(grande.cards).length + 1);
});

const compatto = (cards, completed = '') => ({ v: 2, completed, cards, topicsOpen: false });

test('pezzi rovinati si ignorano, gli altri restano; chiavi del prototipo innocue', () => {
  const buono = perOnline(tutto(QUANTE));
  const r = daOnline({ ...buono, cards: `senza-due-punti;CATTIVO:x;${buono.cards};zz-01-:a@@@ b;__proto__:xAAAA`, completed: `${buono.completed} __proto__ <x>` });
  assert.equal(r.ok, true);
  assert.deepEqual(r.dati.cards, tutto(QUANTE).cards);
  assert.deepEqual(r.dati.completed, tutto(QUANTE).completed);
  // Dopo un pezzo rovinato la data di prima non passa alle carte seguenti.
  const s = daOnline(compatto('l1-01-:aZZZZ b!!!! c'));
  assert.deepEqual(Object.keys(s.dati.cards), ['l1-01-a']);
  const p = daOnline(compatto(':constructorZZZZ', 'constructor'));
  assert.equal(p.ok, true);
  assert.deepEqual(Object.keys(unisciProgressi(piccolo, p.dati).cards).sort(), ['constructor', 'l1-01-a']);
  assert.equal({}.box, undefined);
});

test('compatto illeggibile o versione sconosciuta: mai scambiato per vuoto', () => {
  const illeggibili = [
    compatto('roba a caso'), compatto('', '!!! ???'), compatto(5), compatto({}), compatto('', []),
    { v: 2 }, { completed: 'a b', cards: 'x' }, { v: 'tre', completed: [], cards: {} }, { v: 0 },
  ];
  for (const x of illeggibili) assert.deepEqual(daOnline(x), { ok: false, motivo: 'illeggibile' }, JSON.stringify(x));
  assert.deepEqual(daOnline({ v: 3, qualcosa: 1 }), { ok: false, motivo: 'nuovo' });
  assert.equal(daOnline({ v: 1, completed: [], cards: {} }).ok, true);
  assert.equal(daOnline(compatto('', '')).ok, true);
});

const resp = (status, body) => ({ ok: status < 300, status, json: async () => body });
const memoria = (m = new Map()) => ({ getItem: (k) => m.get(k) ?? null, setItem: (k, v) => m.set(k, String(v)), removeItem: (k) => m.delete(k) });

// Un telefono che ha già il codice, con il vero createSync e un server finto.
function telefono({ remoto, stato, rifiuta = false, ultimo }) {
  const inviati = [];
  const storage = memoria();
  storage.setItem('p-codice', 'K7M2-9QXA-RT4P');
  if (ultimo) storage.setItem('p-ultimo', String(ultimo));
  let locale = stato;
  const sync = createSync({
    url: 'https://finto', chiave: 'k',
    fetchFn: async (u, o) => {
      if (u.endsWith('carica_progressi')) return resp(200, remoto);
      inviati.push(JSON.parse(o.body).p_dati);
      return resp(rifiuta ? 400 : 204, null);
    },
  });
  const o = createOnline({ sync, storage, chiave: 'p', leggi: () => locale, applica: (x) => { locale = x; }, random: (n) => new Uint8Array(n), setT: () => 1, clearT: () => {} });
  return { o, inviati, locale: () => locale };
}

test('createSync: manda compatto solo se serve e rilegge entrambi i formati', async () => {
  const grande = tutto(QUANTE);
  const f = telefono({ remoto: perOnline(grande), stato: piccolo });
  await f.o.avvia();
  assert.equal(f.inviati.length, 1);
  assert.equal(f.inviati[0].v, 2);
  assert.equal(Object.keys(f.locale().cards).length, Object.keys(grande.cards).length);
  const g = telefono({ remoto: piccolo, stato: piccolo });
  await g.o.avvia();
  assert.deepEqual(g.inviati, [piccolo]);
});

for (const [nome, remoto, motivo] of [['più nuovo', { v: 9 }, 'nuovo'], ['illeggibile', compatto('boh'), 'illeggibile']]) {
  test(`formato ${nome} online: non si scrive sopra e risulta non salvato`, async () => {
    const f = telefono({ remoto, stato: piccolo });
    await f.o.avvia();
    await f.o.salvaOra();
    assert.deepEqual(f.inviati, []);
    assert.equal(f.o.ultimo(), null);
    assert.equal(f.o.problema(), motivo);
    assert.equal(f.o.mostraCardCodice(), false);
    assert.equal(await f.o.recupera('AAAA-BBBB-CCCC'), motivo);
    assert.equal(f.o.codice(), 'K7M2-9QXA-RT4P');
    assert.deepEqual(f.locale(), piccolo);
  });
}

test('salvataggio rifiutato dal server (troppo grande): nessun successo, e si vede', async () => {
  const f = telefono({ remoto: null, stato: piccolo, rifiuta: true, ultimo: 123 });
  await f.o.avvia();
  assert.equal(f.o.ultimo(), 123); // la data dell'ultimo riuscito non avanza
  assert.equal(f.o.problema(), 'rete');
  const g = telefono({ remoto: null, stato: piccolo });
  await g.o.avvia();
  assert.equal(g.o.problema(), null);
});

test('5.590 carte: telefono, copia in un file e tempi', () => {
  const x = tutto(CARTE_GARANTITE);
  const m = new Map();
  const p = createProgress(memoria(m), 'p');
  p.sostituisci(x);
  assert.deepEqual(createProgress(memoria(m), 'p').get(), sanitizzaProgressi(x));
  assert.ok(byte(m.get('p')) < 1_000_000); // localStorage: circa 5 MB a disposizione
  const testo = JSON.stringify(creaCopia(x));
  assert.ok(byte(testo) * 2 < MAX_BYTE_COPIA, String(byte(testo)));
  assert.equal(leggiCopia(testo).ok, true);
  const t = performance.now();
  giro(unisciProgressi(x, x));
  assert.ok(performance.now() - t < 500);
});
