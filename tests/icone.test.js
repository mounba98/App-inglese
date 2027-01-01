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

test('icone degli argomenti: una per gruppo e una diversa per ogni argomento di oggi', () => {
  const topics = JSON.parse(readFileSync(new URL('../content/topics.json', import.meta.url), 'utf8'));
  for (const g of [...GRUPPI.map((x) => x.id), 'altri']) assert.ok(ICONE[`gruppo-${g}`]?.length, g);
  const disegni = new Map();
  for (const t of topics) {
    const n = iconaArgomento(t);
    assert.ok(ICONE[n]?.every((d) => /^M/.test(d)), t.id);
    disegni.set(ICONE[n].join(), [...(disegni.get(ICONE[n].join()) ?? []), t.id]);
  }
  // Un argomento nuovo senza icona propria usa quella del gruppo: è ammesso.
  const doppie = [...disegni.values()].filter((ids) => ids.length > 1 && ids.some((id) => ICONE[`arg-${id}`]));
  assert.deepEqual(doppie, []);
  assert.equal(iconaArgomento({ id: 'nuovo', gruppo: 'cibo' }), 'gruppo-cibo');
  assert.equal(iconaArgomento({ id: 'nuovo' }), 'gruppo-altri');
});
