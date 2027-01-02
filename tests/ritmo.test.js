// Il ritmo del ripasso: quali parole entrano in un giro, due giri al giorno, allenamento, ritorno.
import test from 'node:test';
import assert from 'node:assert/strict';
import { scegliRipasso, ripassiOggi } from '../src/srs.js';
import { createProgress, sanitizzaProgressi } from '../src/progress.js';
import { unisciProgressi, perOnline, daOnline } from '../src/sync.js';
import { creaCopia, leggiCopia } from '../src/copia.js';
import { testoRipasso, ripassaAltre } from '../src/testi.js';
import { ritorno } from '../src/riepilogo.js';

const OGGI = '2027-01-20';
const memoria = (dati) => {
  const m = new Map(dati ? [['inglese-v1', JSON.stringify(dati)]] : []);
  return { getItem: (k) => m.get(k) ?? null, setItem: (k, v) => void m.set(k, v) };
};
// n carte nello stesso box con la stessa scadenza
const gruppo = (nome, n, box, due) => Object.fromEntries(Array.from({ length: n }, (_, i) => [`${nome}${i}`, { box, due }]));
const conta = (ids, nome) => ids.filter((id) => id.startsWith(nome)).length;

test('un giro: fino a 2 sbagliate, fino a 4 nuove, il resto le più vecchie', () => {
  const cards = {
    ...gruppo('vecchia', 20, 3, '2027-01-02'),
    ...gruppo('sbagliata', 5, 1, '2027-01-18'),
    ...gruppo('nuova', 9, 2, '2027-01-20'),
  };
  const giro = scegliRipasso(cards, OGGI, 8);
  assert.equal(giro.length, 8);
  assert.equal(conta(giro, 'sbagliata'), 2);
  assert.equal(conta(giro, 'nuova'), 4);
  assert.equal(conta(giro, 'vecchia'), 2);
  assert.deepEqual(scegliRipasso(cards, OGGI, 8), giro, 'sempre lo stesso');
});

test('tra le sbagliate vince chi aspetta da più tempo, tra le nuove chi è più recente', () => {
  const cards = {
    ...gruppo('vecchia', 10, 4, '2027-01-01'),
    sNuova: { box: 1, due: '2027-01-19' }, sVecchia: { box: 1, due: '2027-01-03' }, sMedia: { box: 1, due: '2027-01-10' },
    ...gruppo('ieri', 4, 2, '2027-01-20'), ...gruppo('prima', 4, 2, '2027-01-08'),
  };
  const giro = scegliRipasso(cards, OGGI, 8);
  assert.ok(giro.includes('sVecchia') && giro.includes('sMedia') && !giro.includes('sNuova'));
  assert.equal(conta(giro, 'ieri'), 4);
  assert.equal(conta(giro, 'prima'), 0);
});

test('se mancano sbagliate o nuove, i posti vanno alle altre', () => {
  assert.equal(scegliRipasso(gruppo('vecchia', 12, 5, '2027-01-02'), OGGI, 8).length, 8);
  assert.equal(scegliRipasso(gruppo('nuova', 12, 2, '2027-01-20'), OGGI, 8).length, 8);
  assert.equal(scegliRipasso(gruppo('sbagliata', 3, 1, '2027-01-19'), OGGI, 8).length, 3);
});

test('le parole sbagliate oggi non si ripropongono subito; domani sì', () => {
  const cards = { appena: { box: 1, due: OGGI }, altra: { box: 3, due: '2027-01-02' }, domani: { box: 2, due: '2027-01-21' } };
  assert.deepEqual(scegliRipasso(cards, OGGI), ['altra']);
  assert.ok(scegliRipasso(cards, '2027-01-21').includes('appena'));
});

test('dopo un ripasso, le parole del giro non tornano nel successivo', () => {
  const p = createProgress(memoria({ completed: [], cards: gruppo('x', 12, 2, '2027-01-19'), topicsOpen: false }));
  const primo = scegliRipasso(p.get().cards, OGGI);
  primo.forEach((id, i) => p.recordAnswer(id, i % 2 === 0, OGGI));
  const secondo = scegliRipasso(p.get().cards, OGGI);
  assert.equal(secondo.length, 4);
  assert.deepEqual(secondo.filter((id) => primo.includes(id)), []);
});

test('due giri al giorno: si contano con «ripasso» e «ripasso2»', () => {
  const st = memoria();
  const p = createProgress(st);
  assert.equal(ripassiOggi(p.get(), OGGI), 0);
  p.segnaRipasso(OGGI);
  assert.equal(ripassiOggi(p.get(), OGGI), 1);
  p.segnaRipasso(OGGI);
  p.segnaRipasso(OGGI);
  assert.equal(ripassiOggi(createProgress(st).get(), OGGI), 2);
  assert.equal(ripassiOggi(createProgress(st).get(), '2027-01-21'), 0);
  createProgress(st).segnaRipasso('2027-01-21');
  assert.equal(ripassiOggi(createProgress(st).get(), '2027-01-21'), 1);
});

test('«ripasso2» resta in unione, copia online e file; se non è valido si scarta', () => {
  const uno = { completed: ['l1-01'], cards: { a: { box: 2, due: '2027-01-21' } }, topicsOpen: false, ripasso: OGGI };
  const due = { ...uno, ripasso2: OGGI };
  assert.equal(unisciProgressi(uno, due).ripasso2, OGGI);
  assert.equal(unisciProgressi(due, uno).ripasso2, OGGI);
  assert.equal(leggiCopia(JSON.stringify(creaCopia(due))).dati.ripasso2, OGGI);
  assert.equal(daOnline(perOnline(due)).dati.ripasso2, OGGI);
  assert.equal('ripasso2' in sanitizzaProgressi({ ...uno, ripasso2: 'ieri' }), false);
  assert.equal('ripasso2' in sanitizzaProgressi(uno), false);
});

// La versione in uso oggi (copiata com'è da 1ec2f8a, in tests/fixtures) deve leggere i dati nuovi senza perdere niente.
test('la versione online legge i progressi nuovi: niente si perde, «ripasso2» viene solo ignorato', async () => {
  const vecchio = await import('./fixtures/online-1ec2f8a/progress.js');
  const vecchioSync = await import('./fixtures/online-1ec2f8a/sync.js');
  const nuovo = { completed: ['l1-01'], cards: { a: { box: 3, due: '2027-01-23' } }, topicsOpen: true, partenza: 'l5', ripasso: OGGI, ripasso2: OGGI };
  const { ripasso2, ...atteso } = nuovo;
  const st = memoria(nuovo);
  const p = vecchio.createProgress(st);
  assert.deepEqual(p.get(), atteso);
  p.recordAnswer('a', true, OGGI); // la scheda vecchia risalva: perde solo il secondo giro
  assert.equal(createProgress(st).get().ripasso, OGGI);
  assert.equal(ripassiOggi(createProgress(st).get(), OGGI), 1);
  assert.deepEqual(vecchioSync.unisciProgressi(nuovo, nuovo), atteso);
  const online = vecchioSync.daOnline(vecchioSync.perOnline(nuovo));
  assert.equal(online.ok, true);
  assert.deepEqual(vecchio.sanitizzaProgressi(online.dati), atteso);
  assert.deepEqual(vecchio.sanitizzaProgressi(vecchioSync.daOnline(perOnline(nuovo)).dati), atteso);
});

test('allenamento libero: una risposta giusta alza il livello solo se la parola è da ripassare', () => {
  const p = createProgress(memoria({ completed: [], cards: { presto: { box: 2, due: '2027-01-21' }, ora: { box: 2, due: OGGI }, futura: { box: 2, due: '2030-01-01' } }, topicsOpen: false }));
  for (const id of ['presto', 'ora', 'futura']) p.recordAnswer(id, true, OGGI, { soloSeDovuta: true });
  const c = p.get().cards;
  assert.deepEqual(c.presto, { box: 2, due: '2027-01-21' });
  assert.equal(c.ora.box, 3);
  assert.equal(c.futura.box, 3);
  p.recordAnswer('presto', false, OGGI, { soloSeDovuta: true });
  assert.deepEqual(p.get().cards.presto, { box: 1, due: OGGI });
});

test('home: dopo un giro si offre il secondo, senza dovere; «per oggi» solo dopo due', () => {
  assert.equal(testoRipasso(8, 0), '8 parole pronte da ripassare.');
  assert.equal(testoRipasso(1, 0), '1 parola pronta da ripassare.');
  assert.equal(testoRipasso(8, 1), 'Altre 8 parole? Solo se ti va.');
  assert.equal(testoRipasso(1, 1), 'Un\'altra parola? Solo se ti va.');
  assert.equal(testoRipasso(8, 2), 'Per oggi va bene così. Le altre parole aspettano.');
  assert.equal(ripassaAltre(30, 8), 'Altre 8 parole?');
  assert.equal(ripassaAltre(1, 8), 'Un\'altra parola?');
});

test('ritorno: «Bentornata» dopo 3 giorni, si ricomincia dal ripasso solo dopo 10', () => {
  assert.deepEqual(ritorno(null, 20, 8), { saluto: false, conCalma: false });
  assert.deepEqual(ritorno(2, 20, 8), { saluto: false, conCalma: false });
  assert.deepEqual(ritorno(7, 20, 8), { saluto: true, conCalma: false });
  assert.deepEqual(ritorno(10, 20, 8), { saluto: true, conCalma: true });
  assert.deepEqual(ritorno(30, 3, 8), { saluto: false, conCalma: false });
});
