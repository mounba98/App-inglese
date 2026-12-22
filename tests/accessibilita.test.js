// Accessibilità: contrasti dei colori e grandezza del testo (vedi scripts/contrasto.mjs).
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { controlla } from '../scripts/contrasto.mjs';

test('contrasti: ogni coppia di colori è sopra soglia (4,5:1 testo, 3:1 grande/bordi) nei due temi', () => {
  const male = controlla().filter((r) => !r.ok).map((r) => `${r.tema}: ${r.nome} = ${r.rapporto.toFixed(2)} (serve ${r.soglia})`);
  assert.deepEqual(male, []);
});

const css = readFileSync(new URL('../styles.css', import.meta.url), 'utf8');
const regole = [...css.matchAll(/([^{}]+)\{([^{}]*)\}/g)].map((m) => ({ selettori: m[1].split(',').map((x) => x.trim()), corpo: m[2] }));
const grandezza = (corpo) => { const m = corpo.match(/font-size:\s*([\d.]+)rem/); return m ? Number(m[1]) : null; };

test('nessun testo sotto i 16px (1rem)', () => {
  const male = regole.filter((r) => grandezza(r.corpo) !== null && grandezza(r.corpo) < 1).map((r) => r.selettori.join(', '));
  assert.deepEqual(male, []);
});

test('il testo che legge chi studia è almeno 20px (1,25rem)', () => {
  const studio = ['.en', '.it', '.prompt', '.feedback', '.solution', '.note', '.hint', '.hint-text', '.teoria-text p',
    'button.option', '.weak li', '.weak li span', '.ascolto-riga .en', '.ascolto-riga .it', '.ascolto-riga .note', '.ascolto-riga button', 'p'];
  const trovati = new Set();
  const male = [];
  for (const r of regole) {
    const g = grandezza(r.corpo);
    if (g === null) continue;
    for (const sel of r.selettori) if (studio.includes(sel)) { trovati.add(sel); if (g < 1.25) male.push(`${sel}: ${g}rem`); }
  }
  assert.deepEqual(male, []);
  // .solution e .hint-text ecc. possono non avere una dimensione propria; i principali sì
  for (const sel of ['.en', '.it', '.prompt', '.note', '.hint', 'p']) assert.ok(trovati.has(sel), `regola mancante: ${sel}`);
});
