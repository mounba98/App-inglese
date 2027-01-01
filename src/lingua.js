// Regole della lingua: come si confronta una risposta e come si fa l'aiuto.
// Il corso (content/corso.json) sceglie il gruppo di regole con il campo «regole».
// Oggi esiste solo «latino».

import { numberToWords } from './numbers.js';

// Normalizza una risposta per il confronto: maiuscole, spazi, punteggiatura sparsa e tipo di apostrofo non contano
// (i trattini si pareggiano in forma()).
// I due punti restano solo dentro un orario («4:30»).
export function normalize(s) {
  return String(s)
    .toLowerCase()
    .replace(/[’‘´`ʼ′]/g, "'")
    .replace(/:(?!\d)|(?<!\d):/g, ' ')
    .replace(/[,.!?;"“”«»…()]/g, ' ')
    .replace(/\s+/g, ' ')
    .trim();
}

const soloNumero = (s) => /^\d{1,4}$/.test(s);

// La forma usata per dire se due risposte sono uguali: trattini come spazi («twenty-one» = «twenty one»)
// e, dentro una frase, i numeri in cifre come in lettere («at 8» = «at eight»).
export function forma(s) {
  const parole = normalize(s).replace(/[-–—]/g, ' ').replace(/\s+/g, ' ').trim().split(' ');
  if (parole.length < 2) return parole.join(' ');
  return parole.map((w) => (soloNumero(w) ? numberToWords(Number(w)).replace(/-/g, ' ') : w)).join(' ');
}

// Vero se la risposta è solo il numero in cifre di un elemento che è un numero («21» per «twenty-one»).
// Non basta da sola per dire «giusta»: se le cifre sono già nella domanda, vanno scritte a parole.
export function numeroInCifre(answer, accepted) {
  const a = normalize(answer);
  if (!soloNumero(a)) return false;
  const parole = forma(numberToWords(Number(a)));
  return accepted.some((x) => forma(x) === parole);
}

// Senza apostrofo queste diventano un'altra parola e cambiano la frase: l'apostrofo è obbligatorio.
export const APOSTROFO_OBBLIGATORIO = Object.freeze(['its', 'were', 'well', 'ill', 'wed', 'shed', 'shell', 'hell', 'lets']);
// Con «'s» si perdona solo dopo queste: dopo un nome («the dog's») senza apostrofo è un plurale.
const S_PERDONATA = new Set(['he', 'she', 'that', 'what', 'where', 'who', 'how', 'here', 'there']);

// La parola come si può scrivere dimenticando l'apostrofo; se non si perdona resta com'è.
function apostrofoFacoltativo(w) {
  const i = w.indexOf("'");
  if (i < 0) return w;
  const senza = w.replace(/'/g, '');
  if (APOSTROFO_OBBLIGATORIO.includes(senza)) return w;
  if (w.slice(i) === "'s" && !S_PERDONATA.has(w.slice(0, i))) return w;
  return senza;
}

const uguale = (answer, accepted) => {
  const a = forma(answer);
  return a !== '' && accepted.some((x) => forma(x) === a);
};

// La risposta accettata che si è scritta dimenticando l'apostrofo, oppure null.
export function senzaApostrofo(answer, accepted) {
  if (uguale(answer, accepted)) return null;
  const parole = forma(answer).split(' ');
  return accepted.find((x) => {
    const giuste = forma(x).split(' ');
    return giuste.length === parole.length
      && giuste.every((g, i) => parole[i] === g || parole[i] === apostrofoFacoltativo(g));
  }) ?? null;
}

export function isCorrect(answer, accepted) {
  return uguale(answer, accepted) || senzaApostrofo(answer, accepted) !== null;
}

// Aiuto: prima lettera di ogni parola, '_' per le altre lettere/cifre;
// spazi, apostrofi, trattini e punteggiatura restano.
export function maskAnswer(text) {
  return String(text).replace(/[\p{L}\p{N}]+(?:['’][\p{L}\p{N}]+)*/gu, (w) => {
    const [first, ...rest] = Array.from(w);
    return first + rest.map((c) => (/[\p{L}\p{N}]/u.test(c) ? '_' : c)).join('');
  });
}

const LATINO = Object.freeze({ normalize, isCorrect, maskAnswer });

const REGOLE = { latino: LATINO };

// Nome sconosciuto o mancante: regole «latino».
export function regoleLingua(nome) {
  return Object.hasOwn(REGOLE, nome) ? REGOLE[nome] : LATINO;
}
