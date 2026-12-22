import test from 'node:test';
import assert from 'node:assert/strict';
import { ICONE } from '../src/icone.js';

test('icone: ci sono tutte quelle usate nell\'interfaccia, con almeno un tracciato', () => {
  for (const n of ['lezione', 'ripasso', 'elenco', 'numeri', 'allenamento', 'argomenti', 'codice', 'impostazioni', 'indietro', 'avanti', 'info', 'ascolto', 'chiudi', 'spunta', 'lucchetto']) {
    assert.ok(Array.isArray(ICONE[n]) && ICONE[n].length > 0 && ICONE[n].every((d) => /^M/.test(d)), n);
  }
});
