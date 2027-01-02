// Punto di partenza: chi sa già un po' d'inglese non deve rifare l'alfabeto.
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { PARTENZE, rango, livelloEsistente } from '../src/partenza.js';
import { createProgress, sanitizzaProgressi, TOPICS_AFTER_LEVELS } from '../src/progress.js';
import { unisciProgressi } from '../src/sync.js';
import { creaCopia, leggiCopia, FORMATO_COPIA } from '../src/copia.js';

const mk = (n, per = 2) => Array.from({ length: n }, (_, i) => ({
  id: `l${i + 1}`, title: `L${i + 1}`,
  lessons: Array.from({ length: per }, (_, k) => ({ id: `l${i + 1}-0${k + 1}`, title: 't', items: [] })),
}));
const levels = mk(9);
const oggi = (p, lv = levels) => p.lezioneDiOggi(lv)?.lesson.id ?? null;
const memStore = (raw) => {
  const m = new Map(raw ? [['inglese-v1', raw]] : []);
  return { getItem: (k) => (m.has(k) ? m.get(k) : null), setItem: (k, v) => void m.set(k, v), m };
};

test('le tre scelte puntano a livelli che esistono nel corso vero, in ordine di numero', () => {
  const veri = JSON.parse(readFileSync(new URL('../content/levels.json', import.meta.url), 'utf8'));
  const elenco = veri.levels ?? veri;
  const ids = elenco.map((l) => l.id);
  assert.deepEqual(ids.map(rango), ids.map((_, i) => i + 1));
  assert.deepEqual(PARTENZE, { zero: 'l1', basi: 'l5', cavo: 'l7' });
  assert.match(elenco.find((l) => l.id === PARTENZE.basi).title, /Verbi di tutti i giorni/);
  assert.match(elenco.find((l) => l.id === PARTENZE.cavo).title, /passato/);
});

test('un livello che manca: si usa quello esistente subito prima', () => {
  assert.equal(livelloEsistente(mk(4), 'l7'), 'l4');
  assert.equal(livelloEsistente(mk(4).filter((l) => l.id !== 'l3'), 'l3'), 'l2');
  assert.equal(livelloEsistente(levels, 'l5'), 'l5');
  assert.equal(livelloEsistente(levels, 'boh'), null);
  assert.equal(livelloEsistente([], 'l5'), null);
});

test('stato vecchio: nessun campo nuovo, stessa lezione di oggi di sempre', () => {
  const s = memStore(JSON.stringify({ completed: ['l1-01', 'l2-01'], cards: {} }));
  const p = createProgress(s);
  assert.deepEqual(p.get(), { completed: ['l1-01', 'l2-01'], cards: {}, topicsOpen: false });
  assert.equal(oggi(p), 'l1-02');
  assert.equal(p.isLessonUnlocked('l5-01', levels), false);
});

test('partenza: tutto fino a quel livello è aperto, la lezione di oggi parte da lì, i saltati non sono «fatti»', () => {
  const p = createProgress(null);
  p.impostaPartenza('l5');
  for (const id of ['l1-01', 'l3-02', 'l5-01', 'l5-02']) assert.equal(p.isLessonUnlocked(id, levels), true, id);
  assert.equal(p.isLessonUnlocked('l6-01', levels), false);
  assert.equal(oggi(p), 'l5-01');
  assert.deepEqual(p.get().completed, []);
  p.completeLesson('l5-01');
  p.completeLesson('l5-02');
  assert.equal(oggi(p), 'l6-01');
});

test('finito tutto dalla partenza in poi, si offrono le lezioni saltate', () => {
  const p = createProgress(null);
  p.impostaPartenza('l8');
  ['l8-01', 'l8-02', 'l9-01', 'l9-02'].forEach((id) => p.completeLesson(id));
  assert.equal(oggi(p), 'l1-01');
  levels.flatMap((l) => l.lessons).forEach((l) => p.completeLesson(l.id));
  assert.equal(oggi(p), null);
});

test('partenza oltre l\'ultimo livello (contenuti più vecchi): niente si blocca', () => {
  const p = createProgress(null);
  p.impostaPartenza('l12');
  assert.equal(p.isLessonUnlocked('l3-02', mk(3)), true);
  assert.equal(oggi(p, mk(3)), 'l1-01');
});

test('abbassare la partenza non blocca e non cancella nulla', () => {
  const s = memStore();
  const p = createProgress(s);
  p.impostaPartenza('l7');
  p.completeLesson('l7-01');
  p.recordAnswer('c1', true, '2027-01-01');
  p.impostaPartenza('l3');
  assert.equal(oggi(p), 'l3-01');
  assert.equal(p.isLessonUnlocked('l7-02', levels), true);
  assert.deepEqual(p.get().completed, ['l7-01']);
  assert.ok(p.get().cards.c1);
  assert.equal(createProgress(s).isLessonUnlocked('l6-02', levels), true);
  p.impostaPartenza('sbagliato');
  assert.equal(p.get().partenza, 'l3');
});

test('valori sconosciuti diventano «nessuno»', () => {
  for (const x of ['zzz', 'l0', 'casa', 5, null, ['l5'], {}]) {
    const s = sanitizzaProgressi({ completed: [], cards: {}, partenza: x, apertoFino: x });
    assert.deepEqual(s, { completed: [], cards: {}, topicsOpen: false }, String(x));
  }
});

test('unione: vince la partenza più avanzata, in qualsiasi ordine; un lato vecchio non la toglie', () => {
  const a = { completed: [], cards: {}, partenza: 'l3', apertoFino: 'l10' };
  const b = { completed: [], cards: {}, partenza: 'l5' };
  for (const u of [unisciProgressi(a, b), unisciProgressi(b, a)]) {
    assert.equal(u.partenza, 'l5');
    assert.equal(u.apertoFino, 'l10');
  }
  const vecchio = { completed: ['l1-01'], cards: {} };
  assert.equal(unisciProgressi(vecchio, b).partenza, 'l5');
  assert.ok(!('partenza' in unisciProgressi(vecchio, { ...vecchio, partenza: 'boh' })));
  assert.ok(!('apertoFino' in unisciProgressi(vecchio, b)));
});

test('copia in un file: porta la partenza; versione invariata; valore strano ignorato', () => {
  const c = creaCopia({ completed: [], cards: {}, partenza: 'l3', apertoFino: 'l7' });
  assert.equal(c.versione, 1);
  const r = leggiCopia(JSON.stringify(c));
  assert.equal(r.dati.partenza, 'l3');
  assert.equal(r.dati.apertoFino, 'l7');
  const strano = leggiCopia(JSON.stringify({ formato: FORMATO_COPIA, versione: 1, completed: [], cards: {}, partenza: 'xx' }));
  assert.equal(strano.ok, true);
  assert.ok(!('partenza' in strano.dati));
});

test('argomenti: dopo il livello 3, oppure subito se si parte oltre il 3', () => {
  assert.equal(TOPICS_AFTER_LEVELS, 3);
  const a = createProgress(null);
  a.impostaPartenza('l3');
  assert.equal(a.topicsUnlocked(levels), false);
  const b = createProgress(null);
  b.impostaPartenza('l5');
  assert.equal(b.topicsUnlocked(levels), true);
  b.impostaPartenza('l1');
  assert.equal(b.topicsUnlocked(levels), true);
});

test('chi è partito più avanti: finiti gli ultimi livelli, le lezioni saltate si possono non proporre', () => {
  const p = createProgress(null);
  p.impostaPartenza(PARTENZE.cavo);
  for (const lv of levels.slice(6)) for (const l of lv.lessons) p.completeLesson(l.id);
  assert.equal(p.lezioneDiOggi(levels).lesson.id, levels[0].lessons[0].id);
  assert.equal(p.lezioneDiOggi(levels, { saltate: false }), null);
  assert.equal(p.isLessonUnlocked(levels[0].lessons[0].id, levels), true, 'nell\'elenco restano aperte');
  const daZero = createProgress(null);
  assert.equal(daZero.lezioneDiOggi(levels, { saltate: false }).lesson.id, levels[0].lessons[0].id);
});
