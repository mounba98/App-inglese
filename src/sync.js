// Salvataggio online dei progressi con un codice personale (nessun account).
// Il codice è l'unica chiave: 12 caratteri su un alfabeto di 32 (senza I e O), 60 bit casuali.
// Tutto è «best effort»: nessuna funzione qui lancia mai un errore.
import { piuAvanti, campiPartenza } from './partenza.js';
import { campoRipasso, campoRipasso2 } from './srs.js';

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

// --- Formato sul server ---
// Il server rifiuta dati che in jsonb pesano 100.000 byte o più. Finché il JSON di sempre sta sotto la soglia
// si manda quello (lo leggono anche le versioni vecchie dell'app); oltre, la forma compatta «v: 2»:
//   completed: "l1-01 l1-02"
//   cards:     "l1-01-:aBCDE b c;casa-01-:kitchenBCDF"  (gruppi per lezione; le quattro maiuscole dicono
//              box e scadenza, valgono finché non ne arrivano altre e fanno anche da separatore)
// La soglia: in jsonb la forma semplice pesa al massimo circa 1,8 volte il testo (45.000 → circa 81.000).
export const SOGLIA_COMPATTO = 45_000;
export const VERSIONE_ONLINE = 2;
const RE_ID = /^[a-z0-9][a-z0-9-]{0,99}$/;
const RE_GRUPPO = /^([a-z0-9][a-z0-9-]*)?$/;
const RE_BLOCCO = /^(?:[a-z0-9-]+[A-Z]{4})*(?:[a-z0-9-]+)?$/;
const RE_VOCE = /([a-z0-9-]+)([A-Z]{4})?/g;
const RE_LEZIONE = /^(.*?-\d+-)(.+)$/;
const GIORNO = 86_400_000;
const A = 'A'.charCodeAt(0);
const MAX_MARCA = 26 ** 4 - 1;

function marca({ box, due }) {
  const [y, m, d] = due.split('-').map(Number);
  let n = Math.min(Math.max(Math.round(Date.UTC(y, m - 1, d) / GIORNO) * 5 + box - 1, 0), MAX_MARCA);
  let s = '';
  for (let i = 0; i < 4; i++) { s = String.fromCharCode(A + (n % 26)) + s; n = Math.floor(n / 26); }
  return s;
}

function daMarca(s) {
  let n = 0;
  for (const c of s) n = n * 26 + c.charCodeAt(0) - A;
  return { box: (n % 5) + 1, due: new Date(Math.floor(n / 5) * GIORNO).toISOString().slice(0, 10) };
}

// Ciò che si manda al server.
export function perOnline(dati) {
  if (new TextEncoder().encode(JSON.stringify(dati)).length <= SOGLIA_COMPATTO) return dati;
  const gruppi = new Map();
  for (const [id, carta] of Object.entries(asCards(dati.cards))) {
    if (!RE_ID.test(id)) continue; // l'app non crea id così
    const [, gruppo = '', resto = id] = RE_LEZIONE.exec(id) ?? [];
    if (!gruppi.has(gruppo)) gruppi.set(gruppo, []);
    gruppi.get(gruppo).push([resto, marca(carta)]);
  }
  const cards = [...gruppi].map(([gruppo, voci]) => {
    let prima = '';
    let testo = `${gruppo}:`;
    let spazio = '';
    for (const [resto, m] of voci) {
      testo += spazio + resto;
      spazio = m === prima ? ' ' : ''; // le maiuscole chiudono già la voce
      if (m !== prima) testo += (prima = m);
    }
    return testo;
  }).join(';');
  return { ...dati, v: VERSIONE_ONLINE, completed: asArray(dati.completed).filter((x) => RE_ID.test(x)).join(' '), cards };
}

// Ciò che arriva dal server → { ok: true, dati } in forma semplice, oppure { ok: false, motivo }.
// Un contenuto che non si capisce non è «vuoto»: chi chiama non deve scriverci sopra.
export function daOnline(raw) {
  const NO = { ok: false, motivo: 'illeggibile' };
  const { v, ...resto } = raw;
  if (v === undefined || v === 1) {
    return typeof raw.cards === 'string' || typeof raw.completed === 'string' ? NO : { ok: true, dati: raw };
  }
  if (Number.isInteger(v) && v > VERSIONE_ONLINE) return { ok: false, motivo: 'nuovo' };
  if (v !== VERSIONE_ONLINE || typeof raw.cards !== 'string' || typeof raw.completed !== 'string') return NO;
  const completed = raw.completed.split(' ').filter((x) => RE_ID.test(x));
  const cards = {};
  for (const pezzo of raw.cards.split(';')) {
    const i = pezzo.indexOf(':');
    const gruppo = pezzo.slice(0, i);
    if (i < 0 || !RE_GRUPPO.test(gruppo)) continue;
    let carta = null;
    for (const blocco of pezzo.slice(i + 1).split(' ')) {
      if (!RE_BLOCCO.test(blocco)) { carta = null; continue; } // dopo un pezzo rovinato la data di prima non vale più
      for (const [, nome, m] of blocco.matchAll(RE_VOCE)) {
        if (m) carta = daMarca(m);
        if (carta && RE_ID.test(gruppo + nome)) cards[gruppo + nome] = { ...carta };
      }
    }
  }
  if ((raw.completed && !completed.length) || (raw.cards && !Object.keys(cards).length)) return NO;
  return { ok: true, dati: { ...resto, completed, cards } };
}

// Unione di due stati di progresso: non si perde mai nulla. Il risultato non dipende dall'ordine (nel contenuto).
export function unisciProgressi(a, b) {
  const completed = [...new Set([...asArray(a?.completed), ...asArray(b?.completed)])];
  const ca = asCards(a?.cards);
  const cb = asCards(b?.cards);
  const cards = {};
  for (const id of new Set([...Object.keys(ca), ...Object.keys(cb)])) {
    const x = Object.prototype.hasOwnProperty.call(ca, id) ? ca[id] : undefined;
    const y = Object.prototype.hasOwnProperty.call(cb, id) ? cb[id] : undefined;
    if (!x || !y) { cards[id] = { ...(x || y) }; continue; }
    let w;
    if (x.due !== y.due) w = x.due > y.due ? x : y; // le date YYYY-MM-DD si confrontano come testo
    else w = x.box >= y.box ? x : y;
    cards[id] = { ...w };
  }
  // Punto di partenza: vince il più avanzato; un valore sconosciuto vale come nessuno.
  const partenza = piuAvanti(a?.partenza, b?.partenza);
  const apertoFino = piuAvanti(partenza, a?.apertoFino, b?.apertoFino);
  return { completed, cards, topicsOpen: a?.topicsOpen === true || b?.topicsOpen === true, ...campiPartenza(partenza, apertoFino), ...campoRipasso(a?.ripasso, b?.ripasso), ...campoRipasso2(a?.ripasso2, b?.ripasso2) };
}

// carica → { ok: true, dati: oggetto|null } (null = codice sconosciuto), oppure { ok: false } se la rete/il server falliscono,
// con motivo 'nuovo' | 'illeggibile' se la copia c'è ma questa versione dell'app non la capisce.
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
        return daOnline(dati);
      } catch {
        return { ok: false };
      }
    },
    async salva(codice, dati) {
      try {
        const res = await rpc('salva_progressi', { p_codice: codice, p_dati: perOnline(dati) });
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
