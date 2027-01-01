import { test } from 'node:test';
import assert from 'node:assert/strict';
import { createCronologia } from '../src/cronologia.js';

// Cronologia finta: come quella del browser, go() arriva dopo (con consegna()) e avvisa con «popstate».
function finta({ voci = [null], qui = voci.length - 1 } = {}) {
  let ascolto = null;
  const coda = [];
  const f = {
    voci: [...voci], qui, aggiunte: 0, scrollRestoration: 'auto',
    get state() { return f.voci[f.qui]; },
    pushState(stato, titolo, url) {
      assert.equal(url, undefined, 'l\'indirizzo non cambia');
      f.voci.splice(f.qui + 1, Infinity, stato);
      f.qui += 1;
      f.aggiunte += 1;
    },
    go(n) { coda.push(n); },
    addEventListener(nome, fn) { assert.equal(nome, 'popstate'); ascolto = fn; },
    consegna() {
      while (coda.length) {
        const a = f.qui + coda.shift();
        if (a < 0 || a >= f.voci.length) continue;
        f.qui = a;
        ascolto({ state: f.state });
      }
    },
    // Il tasto del telefono. Falso = si è usciti dall'app.
    indietro() { if (f.qui === 0) return false; f.go(-1); f.consegna(); return true; },
    avanti() { f.go(1); f.consegna(); },
  };
  return f;
}

// Un'app finta: ogni schermata dichiara il suo livello e come si torna indietro.
function app(opzioni) {
  const h = finta(opzioni);
  const nav = createCronologia({ history: h, eventi: h });
  const a = { h, schermo: null };
  const apri = (nome, livello, indietro) => { a.schermo = nome; nav.schermata(livello, indietro); h.consegna(); };
  a.home = () => apri('home', 0);
  a.argomenti = () => apri('argomenti', 1, a.home);
  a.argomento = () => apri('argomento', 2, a.argomenti);
  a.impostazioni = () => apri('impostazioni', 1, a.home);
  a.lezione = (indietro) => apri('lezione', 3, indietro);
  a.fine = () => apri('fine', 1, a.home);
  a.home();
  return a;
}

test('ogni schermata aggiunge una voce; il tasto indietro risale e da casa si esce', () => {
  const a = app();
  a.argomenti();
  a.argomento();
  assert.equal(a.h.aggiunte, 2);
  a.h.indietro();
  assert.equal(a.schermo, 'argomenti');
  a.h.indietro();
  assert.equal(a.schermo, 'home');
  assert.equal(a.h.indietro(), false);
});

test('ridisegnare la stessa schermata non aggiunge voci', () => {
  const a = app();
  a.argomenti();
  a.argomenti();
  a.impostazioni();
  assert.equal(a.h.aggiunte, 1);
});

test('i pulsanti a schermo tengono la cronologia allineata: venti giri non la fanno crescere', () => {
  const a = app();
  for (let i = 0; i < 20; i += 1) {
    a.argomenti();
    a.argomento();
    a.argomenti();
    a.home();
  }
  assert.equal(a.h.voci.length, 3);
  assert.equal(a.h.qui, 0);
  assert.equal(a.h.indietro(), false);
});

test('«avanti» non riporta a una schermata vecchia: si torna dove si era', () => {
  const a = app();
  a.argomenti();
  a.h.indietro();
  a.h.avanti();
  assert.equal(a.schermo, 'home');
  assert.equal(a.h.qui, 0);
});

test('chi resta (conferma) torna sulla sua voce senza aggiungerne di nuove', () => {
  const a = app();
  a.argomenti();
  a.argomento();
  let chieste = 0;
  a.lezione(() => { chieste += 1; return false; });
  const aggiunte = a.h.aggiunte;
  for (let i = 0; i < 3; i += 1) a.h.indietro();
  assert.equal(chieste, 3);
  assert.equal(a.schermo, 'lezione');
  assert.equal(a.h.qui, 3);
  assert.equal(a.h.aggiunte, aggiunte, 'senza un tocco il browser non conta le voci nuove');
});

test('un salto indietro di più voci risale una schermata alla volta', () => {
  const a = app();
  a.argomenti();
  a.argomento();
  a.h.go(-2);
  a.h.consegna();
  assert.equal(a.schermo, 'home');
  assert.equal(a.h.qui, 0);
});

test('una schermata meno profonda (fine lezione) toglie le voci in più: poi si va a casa', () => {
  const a = app();
  a.argomenti();
  a.argomento();
  a.lezione(() => false);
  a.fine();
  assert.equal(a.h.qui, 1);
  a.h.indietro();
  assert.equal(a.schermo, 'home');
  assert.equal(a.h.indietro(), false);
});

test('un cambio di schermata mentre la cronologia si sta ancora spostando si allinea dopo', () => {
  const h = finta();
  const nav = createCronologia({ history: h, eventi: h });
  nav.schermata(0);
  nav.schermata(1);
  nav.schermata(2);
  nav.schermata(0);
  nav.schermata(1);
  h.consegna();
  assert.equal(h.qui, 1);
  assert.deepEqual(h.state, { livello: 1 });
});

test('dopo una ricarica si parte da casa, senza voci avanzate sotto', () => {
  const a = app({ voci: [null, { livello: 1 }, { livello: 2 }] });
  assert.equal(a.h.qui, 0);
  assert.equal(a.schermo, 'home');
  assert.equal(a.h.indietro(), false);
});

test('nella cronologia c\'è solo il livello; lo scorrimento lo gestisce l\'app', () => {
  const a = app();
  a.argomenti();
  a.argomento();
  assert.deepEqual(a.h.voci.slice(1), [{ livello: 1 }, { livello: 2 }]);
  assert.equal(a.h.scrollRestoration, 'manual');
});
