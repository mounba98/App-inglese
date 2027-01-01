import { test } from 'node:test';
import assert from 'node:assert/strict';
import { creaAggiornamento } from '../src/aggiornamento.js';

function finto({ inAttesa = false, controllata = true } = {}) {
  const ascolti = {};
  const doc = {};
  const s = { messaggi: [], controlli: 0, ricariche: 0, novita: 0, ora: 0, doc: { visibilityState: 'visible', addEventListener: (n, f) => { doc[n] = f; } } };
  s.lavoratore = { state: 'installed', postMessage: (m) => s.messaggi.push(m), addEventListener: (n, f) => { s.cambiaStato = f; } };
  s.registrazione = { waiting: inAttesa ? s.lavoratore : null, installing: null, update: async () => { s.controlli += 1; }, addEventListener: (n, f) => { s.trovata = f; } };
  s.sw = { controller: controllata ? {} : null, register: async () => s.registrazione, addEventListener: (n, f) => { ascolti[n] = f; } };
  s.a = creaAggiornamento({ sw: s.sw, doc: s.doc, ricarica: () => { s.ricariche += 1; }, ora: () => s.ora, onNovita: () => { s.novita += 1; } });
  s.cambio = () => ascolti.controllerchange?.();
  s.torna = () => doc.visibilitychange();
  return s;
}

test('una versione in attesa si segnala; si applica solo a richiesta, poi si ricarica una volta', async () => {
  const s = finto({ inAttesa: true });
  await s.a.avvia();
  assert.equal(s.a.pronta(), true);
  assert.equal(s.novita, 1);
  s.cambio(); // un'altra scheda, o il primo controllo: non si ricarica da soli
  assert.equal(s.ricariche, 0);
  s.a.applica();
  assert.deepEqual(s.messaggi, ['aggiorna']);
  s.cambio();
  s.cambio();
  assert.equal(s.ricariche, 1);
});

test('versione scaricata mentre l\'app è aperta: si segnala quando è installata', async () => {
  const s = finto();
  await s.a.avvia();
  assert.equal(s.a.pronta(), false);
  s.registrazione.installing = s.lavoratore;
  s.trovata();
  s.registrazione.waiting = s.lavoratore;
  s.cambiaStato();
  assert.equal(s.novita, 1);
  assert.equal(s.a.pronta(), true);
});

test('la prima installazione non è una versione nuova', async () => {
  const s = finto({ inAttesa: true, controllata: false });
  await s.a.avvia();
  assert.equal(s.a.pronta(), false);
  assert.equal(s.novita, 0);
});

test('tornando in primo piano cerca una versione nuova, al massimo una volta l\'ora', async () => {
  const s = finto();
  await s.a.avvia();
  s.torna();
  assert.equal(s.controlli, 0);
  s.ora += 61 * 60 * 1000;
  s.doc.visibilityState = 'hidden';
  s.torna();
  assert.equal(s.controlli, 0);
  s.doc.visibilityState = 'visible';
  s.torna();
  s.torna();
  await Promise.resolve();
  assert.equal(s.controlli, 1);
});

test('senza service worker o con la registrazione che fallisce non succede niente', async () => {
  const a = creaAggiornamento({ sw: undefined });
  await a.avvia();
  assert.equal(a.pronta(), false);
  a.applica();
  const b = creaAggiornamento({ sw: { register: async () => { throw new Error('no'); }, addEventListener() {} }, doc: { addEventListener() {} } });
  await b.avvia();
  assert.equal(b.pronta(), false);
});
