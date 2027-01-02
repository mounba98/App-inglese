// Copia di sicurezza dei progressi in un piccolo file, senza server (nessun DOM).
// Dentro ci sono solo lezioni fatte, carte di ripasso, argomenti aperti e punto di partenza: mai il nome, mai il codice.
import { sanitizzaProgressi } from './progress.js';
import { campiPartenza } from './partenza.js';
import { campoRipasso, campoRipasso2 } from './srs.js';

export const FORMATO_COPIA = 'inglese-progressi';
export const VERSIONE_COPIA = 1;
// Larghi: con tutto studiato oggi il file pesa circa 120 KB (2.236 carte), e il corso cresce.
export const MAX_BYTE_COPIA = 1_000_000;
export const MAX_ELEMENTI = 20_000;
const MAX_ID = 100;
const YMD = /^\d{4}-\d{2}-\d{2}$/;

export function creaCopia(stato) {
  const p = sanitizzaProgressi(stato);
  return { formato: FORMATO_COPIA, versione: VERSIONE_COPIA, completed: p.completed, cards: p.cards, topicsOpen: p.topicsOpen, ...campiPartenza(p.partenza, p.apertoFino), ...campoRipasso(p.ripasso), ...campoRipasso2(p.ripasso2) };
}

export function nomeFileCopia(data = new Date()) {
  const z = (n) => String(n).padStart(2, '0');
  return `progressi-inglese-${data.getFullYear()}-${z(data.getMonth() + 1)}-${z(data.getDate())}.json`;
}

const plurale = (n, uno, molti) => `${n} ${n === 1 ? uno : molti}`;
export function riassuntoCopia(stato) {
  const l = Array.isArray(stato?.completed) ? stato.completed.length : 0;
  const c = stato?.cards && typeof stato.cards === 'object' ? Object.keys(stato.cards).length : 0;
  return `${plurale(l, 'lezione', 'lezioni')} e ${plurale(c, 'parola', 'parole')} da ripassare`;
}

const NO = (motivo, messaggio) => ({ ok: false, motivo, messaggio });
const MSG = {
  grande: 'Questo file è troppo grande per essere una copia dei tuoi progressi.',
  formato: 'Questo file non è una copia dei progressi di quest\'app. Scegli il file che hai salvato con «Salva una copia».',
  versione: 'Questa copia è stata fatta con una versione più nuova dell\'app. Aggiorna l\'app e riprova.',
  invalido: 'Non riesco a leggere questo file: sembra rovinato. Prova con un\'altra copia.',
};

// Controllo rigoroso: o il file è perfetto o non si usa. → { ok: true, dati } | { ok: false, motivo, messaggio }
export function leggiCopia(testo) {
  if (typeof testo !== 'string') return NO('non-valido', MSG.invalido);
  if (new TextEncoder().encode(testo).length > MAX_BYTE_COPIA) return NO('troppo-grande', MSG.grande);
  let raw;
  try { raw = JSON.parse(testo); } catch { return NO('non-valido', MSG.invalido); }
  if (!raw || typeof raw !== 'object' || Array.isArray(raw)) return NO('non-valido', MSG.invalido);
  if (raw.formato !== FORMATO_COPIA) return NO('formato', MSG.formato);
  if (raw.versione !== VERSIONE_COPIA) return NO('versione', raw.versione > VERSIONE_COPIA ? MSG.versione : MSG.invalido);
  if (!Array.isArray(raw.completed) || raw.completed.length > MAX_ELEMENTI) return NO('non-valido', MSG.invalido);
  if (!raw.completed.every((x) => typeof x === 'string' && x.length > 0 && x.length <= MAX_ID)) return NO('non-valido', MSG.invalido);
  if (!raw.cards || typeof raw.cards !== 'object' || Array.isArray(raw.cards)) return NO('non-valido', MSG.invalido);
  const ids = Object.keys(raw.cards);
  if (ids.length > MAX_ELEMENTI) return NO('non-valido', MSG.invalido);
  for (const id of ids) {
    const c = raw.cards[id];
    const buona = id.length <= MAX_ID && c && typeof c === 'object' && Number.isInteger(c.box) && c.box >= 1 && c.box <= 5 &&
      typeof c.due === 'string' && YMD.test(c.due);
    if (!buona) return NO('non-valido', MSG.invalido);
  }
  if (raw.topicsOpen !== undefined && typeof raw.topicsOpen !== 'boolean') return NO('non-valido', MSG.invalido);
  return { ok: true, dati: sanitizzaProgressi(raw) };
}
