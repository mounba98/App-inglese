// Controllo dei contrasti (WCAG 2.x) tra i colori principali di styles.css, per il tema chiaro e quello scuro.
// Testo normale ≥ 4,5:1; testo grande e bordi dei campi/controlli ≥ 3:1.
// Uso: node scripts/contrasto.mjs   (stampa la tabella; esce con errore se qualcosa è sotto soglia)
import { readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';

const css = readFileSync(new URL('../styles.css', import.meta.url), 'utf8');

// Le variabili di un blocco `selettore { --x: #abc; ... }`.
function variabili(selettore) {
  const i = css.indexOf(selettore);
  if (i < 0) throw new Error(`blocco non trovato: ${selettore}`);
  const fine = css.indexOf('}', i);
  const out = {};
  for (const m of css.slice(i, fine).matchAll(/--([\w-]+)\s*:\s*(#[0-9a-fA-F]{3,8})\s*;/g)) out[m[1]] = m[2];
  return out;
}
export function temi() {
  const chiaro = variabili(':root {');
  const scuro = { ...chiaro, ...variabili(':root[data-tema="scuro"] {') };
  const scuroAuto = { ...chiaro, ...variabili(':root:not([data-tema="chiaro"]) {') };
  return { chiaro, scuro, 'scuro (automatico)': scuroAuto };
}

const rgb = (hex) => {
  let h = hex.replace('#', '');
  if (h.length === 3) h = [...h].map((c) => c + c).join('');
  return [0, 2, 4].map((i) => parseInt(h.slice(i, i + 2), 16));
};
const lum = ([r, g, b]) => {
  const f = (v) => { v /= 255; return v <= 0.03928 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4; };
  return 0.2126 * f(r) + 0.7152 * f(g) + 0.0722 * f(b);
};
export const rapporto = (a, b) => {
  const [x, y] = [lum(rgb(a)), lum(rgb(b))].sort((p, q) => q - p);
  return (x + 0.05) / (y + 0.05);
};
// colore `fg` con opacità `alfa` sopra `bg`
export const sopra = (fg, bg, alfa) => {
  const c = rgb(fg).map((v, i) => Math.round(v * alfa + rgb(bg)[i] * (1 - alfa)));
  return `#${c.map((v) => v.toString(16).padStart(2, '0')).join('')}`;
};

// [nome, primo piano, sfondo, soglia]. Un nome di variabile oppure una funzione (tema) => colore.
export const COPPIE = [
  ['testo / sfondo', 'ink', 'bg', 4.5],
  ['testo / scheda', 'ink', 'surface', 4.5],
  ['testo secondario / sfondo', 'muted', 'bg', 4.5],
  ['testo secondario / scheda', 'muted', 'surface', 4.5],
  ['testo secondario / scheda 2 (lezione bloccata)', 'muted', 'surface-2', 4.5],
  ['testo secondario / sfondo 2 (nota, etichetta)', 'muted', 'bg-2', 4.5],
  ['pulsante principale: testo / fondo', 'primary-ink', 'primary', 4.5],
  ['pulsante secondario: testo / scheda', 'primary', 'surface', 4.5],
  ['pulsante secondario al passaggio: testo / fondo', 'primary', 'primary-soft', 4.5],
  ['inglese (grande) / scheda', 'primary-strong', 'surface', 4.5],
  ['etichetta e icona: scuro / verde chiaro', 'primary-strong', 'primary-soft', 4.5],
  ['bottone sul sole: testo / sole', 'sun-ink', 'sun', 4.5],
  ['eroe: testo bianco / sfondo A', 'hero-ink', 'hero-a', 4.5],
  ['eroe: testo bianco / sfondo B', 'hero-ink', 'hero-b', 4.5],
  ['eroe: etichetta (95%) / sfondo B', (t) => sopra(t['hero-ink'], t['hero-b'], 0.95), 'hero-b', 4.5],
  ['eroe: paragrafo e barra (92%) / sfondo B', (t) => sopra(t['hero-ink'], t['hero-b'], 0.92), 'hero-b', 4.5],
  ['giusto: testo / fondo', 'ok', 'ok-bg', 4.5],
  ['giusto: testo / scheda', 'ok', 'surface', 4.5],
  ['sbagliato: testo / fondo', 'err', 'err-bg', 4.5],
  ['errore: testo / sfondo', 'err', 'bg', 4.5],
  ['errore: testo / scheda', 'err', 'surface', 4.5],
  ['pulsante di cancellazione: testo / fondo', 'primary-ink', 'err', 4.5],
  ['pulsante di cancellazione secondario: testo / scheda', 'err', 'surface', 4.5],
  ['«Non ancora»: testo / scheda', 'warn', 'surface', 4.5],
  ['aiuto: testo / fondo', 'warn', 'warn-bg', 4.5],
  ['segnaposto del campo / campo', 'muted', 'surface', 4.5],
  // Elementi dell'interfaccia (bordi dei campi, dei controlli, indicatore di focus): 3:1
  ['bordo del campo di testo / scheda', 'ink', 'surface', 3],
  ['bordo dei controlli (scelta, opzioni) / scheda', 'bordo-ui', 'surface', 3],
  ['bordo dei controlli (scelta, opzioni) / sfondo', 'bordo-ui', 'bg', 3],
  ['cerchietto della scelta / scheda', 'muted', 'surface', 3],
  ['bordo e riempimento del pulsante / sfondo', 'primary', 'bg', 3],
  ['bordo e riempimento del pulsante / scheda', 'primary', 'surface', 3],
  ['anello di focus / sfondo', 'focus', 'bg', 3],
  ['anello di focus / scheda', 'focus', 'surface', 3],
  ['barra di avanzamento / pista', 'primary', 'bg-2', 3],
];

export function controlla() {
  const righe = [];
  for (const [tema, t] of Object.entries(temi())) {
    for (const [nome, fg, bg, soglia] of COPPIE) {
      const a = typeof fg === 'function' ? fg(t) : t[fg];
      const b = typeof bg === 'function' ? bg(t) : t[bg];
      if (!a || !b) throw new Error(`variabile mancante per «${nome}» (${tema})`);
      const r = rapporto(a, b);
      righe.push({ tema, nome, rapporto: r, soglia, ok: r >= soglia });
    }
  }
  return righe;
}

if (process.argv[1] === fileURLToPath(import.meta.url)) {
  const righe = controlla();
  for (const r of righe) console.log(`${r.ok ? 'ok  ' : 'MALE'} ${r.rapporto.toFixed(2).padStart(5)} (≥${r.soglia})  ${r.tema.padEnd(18)} ${r.nome}`);
  const male = righe.filter((r) => !r.ok);
  console.log(`\n${righe.length - male.length}/${righe.length} coppie sopra soglia`);
  process.exit(male.length ? 1 : 0);
}
