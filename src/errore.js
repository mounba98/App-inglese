// Spiegare una risposta sbagliata: che tipo di errore è e dove sta la differenza. Logica pura, nessun DOM.
import { forma, tutteLeForme } from './lingua.js';

// La chiave di una parola per il confronto («x» davanti: così anche «8» diventa «eight»).
const chiave = (parola) => forma(`x ${parola}`).slice(2);

// La frase divisa in pezzi { testo, dopo, chiave }: il testo resta com'è scritto.
function pezzi(frase) {
  const parti = String(frase).trim().split(/(\s+|-)/);
  const out = [];
  for (let i = 0; i < parti.length; i += 2) {
    const testo = parti[i];
    const dopo = parti[i + 1] ?? '';
    const k = chiave(testo);
    if (k) out.push({ testo, dopo, chiave: k });
    else if (out.length) out[out.length - 1].dopo += testo + dopo; // un trattino da solo resta dov'era
  }
  return out;
}
const chiavi = (frase) => pezzi(frase).map((p) => p.chiave);

// Distanza tra due sequenze (testi o elenchi di parole); due vicini scambiati contano uno.
function tabella(a, b) {
  const d = Array.from({ length: a.length + 1 }, (_, i) => [i, ...Array(b.length).fill(0)]);
  for (let j = 0; j <= b.length; j++) d[0][j] = j;
  for (let i = 1; i <= a.length; i++) {
    for (let j = 1; j <= b.length; j++) {
      d[i][j] = Math.min(d[i - 1][j] + 1, d[i][j - 1] + 1, d[i - 1][j - 1] + (a[i - 1] === b[j - 1] ? 0 : 1));
      if (i > 1 && j > 1 && a[i - 1] === b[j - 2] && a[i - 2] === b[j - 1]) d[i][j] = Math.min(d[i][j], d[i - 2][j - 2] + 1);
    }
  }
  return d;
}
const distanza = (a, b) => tabella(a, b)[a.length][b.length];

// Vero se «lunga» senza una sola parola è «corta».
const unaInPiu = (lunga, corta) => lunga.length === corta.length + 1
  && lunga.some((_, i) => lunga.filter((__, j) => j !== i).join(' ') === corta.join(' '));

// Tutte le parole inglesi del corso: se chi scrive ne ha usata una vera, non è un errore di battitura.
export function vocabolario(groups) {
  // Le parole si ripetono tantissimo: ognuna si lavora una volta sola (all'avvio, su telefoni lenti, conta).
  const scritte = new Set();
  for (const g of groups) {
    for (const l of g.lessons) {
      for (const it of l.items) {
        for (const frase of it.accept ?? [it.en]) for (const w of String(frase).trim().split(/[\s-]+/)) scritte.add(w);
      }
    }
  }
  return new Set([...scritte].map(chiave).filter(Boolean));
}

function lettera(a, b, voc) {
  if (a.length !== b.length) return a.join('') === b.join(''); // parole attaccate o staccate
  const diversi = a.map((w, i) => [w, b[i]]).filter(([w, g]) => w !== g);
  if (diversi.length !== 1) return false;
  const [[scritta, giusta]] = diversi;
  return giusta.length >= 4 && !voc.has(scritta) && distanza(scritta, giusta) === 1;
}

// 'lettera' | 'manca' | 'inPiu' | 'altro': si dice il tipo solo quando è sicuro.
export function tipoErrore(risposta, accettate, voc = new Set()) {
  const a = chiavi(risposta);
  if (a.length === 0) return 'altro';
  const tutte = tutteLeForme(accettate).map(chiavi);
  if (tutte.some((b) => lettera(a, b, voc))) return 'lettera';
  if (tutte.some((b) => unaInPiu(b, a))) return 'manca';
  if (tutte.some((b) => unaInPiu(a, b))) return 'inPiu';
  return 'altro';
}

const MESSAGGI = {
  lettera: 'Quasi! Controlla come è scritto',
  manca: 'Manca una parola',
  inPiu: 'C\'è una parola in più',
  altro: 'Non ancora, riprova',
};
export const messaggioErrore = (tipo) => MESSAGGI[tipo] ?? MESSAGGI.altro;

// La risposta accettata più vicina e, parola per parola, cosa è diverso nelle due righe.
export function confronto(risposta, accettate) {
  const tue = pezzi(risposta);
  const a = tue.map((p) => p.chiave);
  let scelta = null;
  for (const frase of tutteLeForme(accettate)) {
    const b = chiavi(frase);
    const voto = distanza(a, b) * 1000 + distanza(a.join(' '), b.join(' '));
    if (!scelta || voto < scelta.voto) scelta = { frase, voto };
  }
  const giuste = pezzi(scelta.frase);
  const b = giuste.map((p) => p.chiave);
  // Parole uguali in comune (nello stesso ordine): tutte le altre sono «diverse».
  const lcs = Array.from({ length: a.length + 1 }, () => Array(b.length + 1).fill(0));
  for (let i = a.length - 1; i >= 0; i--) {
    for (let j = b.length - 1; j >= 0; j--) lcs[i][j] = a[i] === b[j] ? lcs[i + 1][j + 1] + 1 : Math.max(lcs[i + 1][j], lcs[i][j + 1]);
  }
  const segna = (lista) => lista.map(({ testo, dopo }) => ({ testo, dopo, diversa: true }));
  const out = { corretta: scelta.frase, tue: segna(tue), giuste: segna(giuste) };
  for (let i = 0, j = 0; i < a.length && j < b.length;) {
    if (a[i] === b[j]) { out.tue[i++].diversa = false; out.giuste[j++].diversa = false; } else if (lcs[i + 1][j] >= lcs[i][j + 1]) i++;
    else j++;
  }
  return out;
}
