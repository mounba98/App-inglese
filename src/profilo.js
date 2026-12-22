// Profilo e preferenze (solo sul telefono, mai nel salvataggio online): nome, genere, tema, grandezza del testo.
// Ogni accesso al localStorage è protetto: se manca o è pieno, l'app funziona lo stesso.
import { normalizzaGenere, pulisciNome } from './testi.js';

export const CHIAVE_PROFILO = 'inglese-profilo';
export const CHIAVE_TEMA = 'inglese-tema';
export const CHIAVE_TESTO = 'inglese-testo';

export const TEMI = ['auto', 'chiaro', 'scuro'];
// Grandezza del testo → fattore sul corpo di base (16px).
export const TESTI = { normale: 1, grande: 1.125, enorme: 1.25 };

function leggi(storage, chiave) {
  try { return storage ? storage.getItem(chiave) : null; } catch { return null; }
}
function scrivi(storage, chiave, valore) {
  try { if (!storage) return false; storage.setItem(chiave, valore); return true; } catch { return false; }
}

export function leggiProfilo(storage) {
  const raw = leggi(storage, CHIAVE_PROFILO);
  if (raw == null) return null;
  try {
    const p = JSON.parse(raw);
    if (!p || typeof p !== 'object' || Array.isArray(p)) return null;
    if (p.genere !== 'f' && p.genere !== 'm') return null;
    return { nome: pulisciNome(p.nome), genere: p.genere };
  } catch {
    return null;
  }
}

export function salvaProfilo(storage, profilo) {
  const p = { nome: pulisciNome(profilo?.nome), genere: normalizzaGenere(profilo?.genere) };
  return scrivi(storage, CHIAVE_PROFILO, JSON.stringify(p));
}

// Chi ha già fatto qualcosa (lezioni o carte) non vede la schermata di benvenuto.
export function haProgressi(stato) {
  return (Array.isArray(stato?.completed) && stato.completed.length > 0) ||
    (!!stato?.cards && typeof stato.cards === 'object' && Object.keys(stato.cards).length > 0);
}

export function leggiTema(storage) {
  const t = leggi(storage, CHIAVE_TEMA);
  return TEMI.includes(t) ? t : 'auto';
}
export const salvaTema = (storage, tema) => scrivi(storage, CHIAVE_TEMA, TEMI.includes(tema) ? tema : 'auto');

export function leggiTesto(storage) {
  const t = leggi(storage, CHIAVE_TESTO);
  return Object.hasOwn(TESTI, t) ? t : 'normale';
}
export const salvaTesto = (storage, testo) => scrivi(storage, CHIAVE_TESTO, Object.hasOwn(TESTI, testo) ? testo : 'normale');

// Applicano le preferenze alla pagina (doc = document).
export function applicaTema(doc, tema) {
  const r = doc.documentElement;
  if (tema === 'chiaro' || tema === 'scuro') r.setAttribute('data-tema', tema);
  else r.removeAttribute('data-tema');
}
export function applicaTesto(doc, testo) {
  const f = Object.hasOwn(TESTI, testo) ? TESTI[testo] : 1;
  doc.documentElement.style.setProperty('--scala', String(f));
  doc.documentElement.setAttribute('data-testo', Object.hasOwn(TESTI, testo) ? testo : 'normale');
}
