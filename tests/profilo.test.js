import test from 'node:test';
import assert from 'node:assert/strict';
import {
  leggiProfilo, salvaProfilo, haProgressi, leggiTema, salvaTema, leggiTesto, salvaTesto,
  applicaTema, applicaTesto, CHIAVE_PROFILO, CHIAVE_TEMA, CHIAVE_TESTO,
} from '../src/profilo.js';

const memoria = () => {
  const m = new Map();
  return { getItem: (k) => (m.has(k) ? m.get(k) : null), setItem: (k, v) => m.set(k, String(v)), m };
};
const rotto = { getItem() { throw new Error('no'); }, setItem() { throw new Error('no'); } };

test('profilo: salva e rilegge nome e genere (chiave inglese-profilo)', () => {
  const s = memoria();
  assert.equal(leggiProfilo(s), null);
  assert.equal(salvaProfilo(s, { nome: '  Luca ', genere: 'm' }), true);
  assert.ok(s.m.has('inglese-profilo'));
  assert.equal(CHIAVE_PROFILO, 'inglese-profilo');
  assert.deepEqual(leggiProfilo(s), { nome: 'Luca', genere: 'm' });
});

test('profilo: dati rovinati o storage rotto non fanno errori', () => {
  const s = memoria();
  s.setItem(CHIAVE_PROFILO, '{non json');
  assert.equal(leggiProfilo(s), null);
  s.setItem(CHIAVE_PROFILO, JSON.stringify({ nome: 'A', genere: 'zz' }));
  assert.equal(leggiProfilo(s), null);
  s.setItem(CHIAVE_PROFILO, '[]');
  assert.equal(leggiProfilo(s), null);
  assert.equal(leggiProfilo(rotto), null);
  assert.equal(salvaProfilo(rotto, { nome: 'A', genere: 'f' }), false);
  assert.equal(leggiProfilo(null), null);
});

test('haProgressi: chi ha lezioni o carte non vede il benvenuto', () => {
  assert.equal(haProgressi({ completed: [], cards: {} }), false);
  assert.equal(haProgressi({ completed: ['l1-01'], cards: {} }), true);
  assert.equal(haProgressi({ completed: [], cards: { a: { box: 1, due: '2026-01-01' } } }), true);
  assert.equal(haProgressi(null), false);
});

test('tema e testo: valori validi, default se strani, chiavi giuste', () => {
  const s = memoria();
  assert.equal(leggiTema(s), 'auto');
  salvaTema(s, 'scuro');
  assert.equal(s.m.get(CHIAVE_TEMA), 'scuro');
  assert.equal(CHIAVE_TEMA, 'inglese-tema');
  assert.equal(leggiTema(s), 'scuro');
  s.setItem(CHIAVE_TEMA, 'viola');
  assert.equal(leggiTema(s), 'auto');
  assert.equal(leggiTesto(s), 'normale');
  salvaTesto(s, 'enorme');
  assert.equal(CHIAVE_TESTO, 'inglese-testo');
  assert.equal(leggiTesto(s), 'enorme');
  salvaTesto(s, '__proto__');
  assert.equal(leggiTesto(s), 'normale');
  assert.equal(leggiTema(rotto), 'auto');
});

test('applicaTema e applicaTesto scrivono sull\'elemento radice', () => {
  const attrs = {}; const props = {};
  const doc = { documentElement: {
    setAttribute: (k, v) => { attrs[k] = v; }, removeAttribute: (k) => { delete attrs[k]; },
    style: { setProperty: (k, v) => { props[k] = v; } },
  } };
  applicaTema(doc, 'scuro'); assert.equal(attrs['data-tema'], 'scuro');
  applicaTema(doc, 'auto'); assert.equal('data-tema' in attrs, false);
  applicaTesto(doc, 'grande'); assert.equal(props['--scala'], '1.125');
  applicaTesto(doc, 'boh'); assert.equal(props['--scala'], '1');
});
