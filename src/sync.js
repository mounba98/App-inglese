// Salvataggio online dei progressi con un codice personale (nessun account).
// Il codice è l'unica chiave: 12 caratteri su un alfabeto di 32 (senza I e O), 60 bit casuali.
// Tutto è «best effort»: nessuna funzione qui lancia mai un errore.
import { piuAvanti, campiPartenza } from './partenza.js';
import { campoRipasso } from './srs.js';

export const ALFABETO = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';
const RE_CODICE = /^[A-HJ-NP-Z2-9]{4}-[A-HJ-NP-Z2-9]{4}-[A-HJ-NP-Z2-9]{4}$/;

// randomBytesFn(n) → Uint8Array di n byte casuali (nell'app: crypto.getRandomValues).
export function generaCodice(randomBytesFn) {
  const bytes = randomBytesFn(12);
  let s = '';
  for (let i = 0; i < 12; i++) {
    s += ALFABETO[bytes[i] & 31]; // 32 simboli: nessuna distorsione
    if (i === 3 || i === 7) s += '-';
  }
  return s;
}

// Porta il codice scritto a mano alla forma standard, oppure null se non è valido.
export function normalizzaCodice(testo) {
  if (typeof testo !== 'string') return null;
  const pulito = testo.toUpperCase().replace(/[\s-]+/g, '');
  if (pulito.length !== 12) return null;
  const codice = `${pulito.slice(0, 4)}-${pulito.slice(4, 8)}-${pulito.slice(8)}`;
  return RE_CODICE.test(codice) ? codice : null;
}

const asArray = (x) => (Array.isArray(x) ? x : []);
const asCards = (x) => (x && typeof x === 'object' && !Array.isArray(x) ? x : {});

// Unione di due stati di progresso: non si perde mai nulla. Il risultato non dipende dall'ordine (nel contenuto).
export function unisciProgressi(a, b) {
  const completed = [...new Set([...asArray(a?.completed), ...asArray(b?.completed)])];
  const ca = asCards(a?.cards);
  const cb = asCards(b?.cards);
  const cards = {};
  for (const id of new Set([...Object.keys(ca), ...Object.keys(cb)])) {
    const x = ca[id];
    const y = cb[id];
    if (!x || !y) { cards[id] = { ...(x || y) }; continue; }
    let w;
    if (x.due !== y.due) w = x.due > y.due ? x : y; // le date YYYY-MM-DD si confrontano come testo
    else w = x.box >= y.box ? x : y;
    cards[id] = { ...w };
  }
  // Punto di partenza: vince il più avanzato; un valore sconosciuto vale come nessuno.
  const partenza = piuAvanti(a?.partenza, b?.partenza);
  const apertoFino = piuAvanti(partenza, a?.apertoFino, b?.apertoFino);
  return { completed, cards, topicsOpen: a?.topicsOpen === true || b?.topicsOpen === true, ...campiPartenza(partenza, apertoFino), ...campoRipasso(a?.ripasso, b?.ripasso) };
}

// carica → { ok: true, dati: oggetto|null } (null = codice sconosciuto), oppure { ok: false } se la rete/il server falliscono.
// salva, elimina → true|false.
export function createSync({ url, chiave, fetchFn = (...a) => fetch(...a), timeoutMs = 8000 }) {
  const base = String(url).replace(/\/+$/, '');

  async function rpc(nome, corpo) {
    const ctrl = typeof AbortController === 'function' ? new AbortController() : null;
    const timer = ctrl ? setTimeout(() => ctrl.abort(), timeoutMs) : null;
    try {
      return await fetchFn(`${base}/rest/v1/rpc/${nome}`, {
        method: 'POST',
        headers: { apikey: chiave, 'Content-Type': 'application/json' },
        body: JSON.stringify(corpo),
        signal: ctrl?.signal,
      });
    } finally {
      if (timer) clearTimeout(timer);
    }
  }

  return {
    async carica(codice) {
      try {
        const res = await rpc('carica_progressi', { p_codice: codice });
        if (!res || !res.ok) return { ok: false };
        const dati = await res.json();
        if (dati === null) return { ok: true, dati: null };
        if (typeof dati !== 'object' || Array.isArray(dati)) return { ok: false };
        return { ok: true, dati };
      } catch {
        return { ok: false };
      }
    },
    async salva(codice, dati) {
      try {
        const res = await rpc('salva_progressi', { p_codice: codice, p_dati: dati });
        return !!res && res.ok === true;
      } catch {
        return false;
      }
    },
    // Cancella la copia online di questo codice. Vero solo se il server ha risposto 200/204.
    async elimina(codice) {
      try {
        const res = await rpc('elimina_progressi', { p_codice: codice });
        return !!res && res.ok === true;
      } catch {
        return false;
      }
    },
  };
}
