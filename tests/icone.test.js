import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { ICONE, iconaArgomento } from '../src/icone.js';
import { GRUPPI } from '../src/content.js';

test('icone: ci sono tutte quelle usate nell\'interfaccia, con almeno un tracciato', () => {
  for (const n of ['lezione', 'ripasso', 'elenco', 'numeri', 'allenamento', 'argomenti', 'codice', 'impostazioni', 'indietro', 'avanti', 'info', 'ascolto', 'chiudi', 'spunta', 'lucchetto']) {
    assert.ok(Array.isArray(ICONE[n]) && ICONE[n].length > 0 && ICONE[n].every((d) => /^M/.test(d)), n);
  }
});

const topics = JSON.parse(readFileSync(new URL('../content/topics.json', import.meta.url), 'utf8'));

test('icone degli argomenti: ognuno ha un disegno, il suo o quello del gruppo', () => {
  for (const g of [...GRUPPI.map((x) => x.id), 'altri']) assert.ok(ICONE[`gruppo-${g}`]?.length, g);
  for (const t of topics) assert.ok(ICONE[iconaArgomento(t)]?.every((d) => /^M/.test(d)), t.id);
});

test('icone degli argomenti: quelle proprie sono tutte diverse', () => {
  const disegni = new Map();
  for (const [nome, d] of Object.entries(ICONE)) {
    if (nome.startsWith('arg-')) disegni.set(d.join(), [...(disegni.get(d.join()) ?? []), nome]);
  }
  assert.deepEqual([...disegni.values()].filter((nomi) => nomi.length > 1), []);
});

// La sessione automatica aggiunge argomenti ma non può toccare src/: senza icona propria va bene quella del gruppo.
test('icone degli argomenti: un argomento nuovo usa l\'icona del gruppo', () => {
  for (const g of GRUPPI) assert.equal(iconaArgomento({ id: 'nuovo', gruppo: g.id }), `gruppo-${g.id}`);
  assert.equal(iconaArgomento({ id: 'nuovo' }), 'gruppo-altri');
});

test('icone degli argomenti: gli ultimi aggiunti e quelli in arrivo hanno un disegno proprio', () => {
  const ids = ['persone', 'colori', 'mezzi', 'soldi', 'trasloco', 'parrucchiere', 'giardino', 'notizie', 'farmacia', 'dentista', 'riparazioni', 'mercato', 'vicini', 'invito-cena', 'dormire', 'progetti',
    'cura', 'volontariato', 'mare', 'montagna', 'stagioni', 'palestra', 'comprare-online', 'valigia'];
  for (const id of ids) {
    const d = ICONE[`arg-${id}`];
    assert.ok(d?.length && d.every((x) => /^M/.test(x)), id);
  }
});
