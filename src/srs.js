// Ripasso a intervalli (Leitner a 5 box). Date locali YYYY-MM-DD.
const INTERVALS = [0, 1, 3, 7, 14]; // giorni per box 1..5

const pad = (n) => String(n).padStart(2, '0');
const fmt = (d) => `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;

function addDays(ymd, days) {
  const [y, m, d] = ymd.split('-').map(Number);
  return fmt(new Date(y, m - 1, d + days));
}

// Il campo facoltativo «ripasso» (giorno dell'ultimo ripasso finito): il più recente tra quelli validi.
export const campoRipasso = (...date) => piuRecente('ripasso', date);
// «ripasso2» (facoltativo): il giorno in cui si è finito anche il secondo giro. Le versioni vecchie lo ignorano.
export const campoRipasso2 = (...date) => piuRecente('ripasso2', date);
function piuRecente(nome, date) {
  const buone = date.filter((d) => typeof d === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(d)).sort();
  return buone.length ? { [nome]: buone[buone.length - 1] } : {};
}

// Quanti giri di ripasso sono stati finiti oggi (0, 1 o 2).
export const ripassiOggi = (stato, today) => (stato?.ripasso !== today ? 0 : stato.ripasso2 === today ? 2 : 1);

// Il giorno da tenere come ultimo ripasso: quello salvato, a meno che venga da una data sbagliata.
export const ripassoCredibile = (salvato, today) => (salvato && !dalFuturo(salvato, today) ? salvato : undefined);

export function todayLocal(now = new Date()) {
  return fmt(now);
}

export function nextReview(card, correct, today) {
  const box = correct ? Math.min(card.box + 1, 5) : 1;
  return { box, due: addDays(today, INTERVALS[box - 1]) };
}

// Il giorno in cui si è risposto: la scadenza meno l'intervallo del box.
const rispostaIl = (c) => addDays(c.due, -INTERVALS[c.box - 1]);

// Un giorno oltre domani non può essere: la data del telefono era sbagliata (un giorno in più
// può capitare viaggiando tra fusi orari).
const dalFuturo = (giorno, today) => giorno > addDays(today, 1);

// Ordina per due, poi box; a parità resta l'ordine di input (sort stabile). Una carta «risposta
// nel futuro» vale come dovuta oggi: altrimenti resterebbe nascosta per mesi o anni.
// Nel salvataggio non cambia niente: si corregge da sola alla prossima risposta.
export function dueCards(cards, today) {
  return Object.entries(cards)
    .map(([id, c]) => [id, { box: c.box, due: dalFuturo(rispostaIl(c), today) ? today : c.due }])
    .filter(([, c]) => c.due <= today)
    .sort(([, a], [, b]) => (a.due < b.due ? -1 : a.due > b.due ? 1 : a.box - b.box))
    .map(([id]) => id);
}

// La parola è da ripassare oggi (anche se la sua data viene da un telefono con l'ora sbagliata).
export const dovuta = (c, today) => c.due <= today || dalFuturo(rispostaIl(c), today);

// Le parole di un giro di ripasso. Quando ce ne sono più di quante ne entrano: fino a 2 sbagliate
// (chi aspetta da più tempo), fino a 4 nuove (le più recenti, box 2), il resto le più vecchie.
// Le sbagliate di oggi no: si sono appena viste. A parità di dati il giro è sempre lo stesso.
const SBAGLIATE_PER_GIRO = 2;
const NUOVE_PER_GIRO = 4;
export function scegliRipasso(cards, today, n = 8) {
  const attesa = dueCards(cards, today).filter((id) => !(cards[id].box === 1 && cards[id].due === today));
  const sbagliate = attesa.filter((id) => cards[id].box === 1).slice(0, SBAGLIATE_PER_GIRO);
  const nuove = attesa.filter((id) => cards[id].box === 2)
    .sort((a, b) => (cards[a].due > cards[b].due ? -1 : cards[a].due < cards[b].due ? 1 : 0))
    .slice(0, NUOVE_PER_GIRO);
  const scelte = new Set([...sbagliate, ...nuove].slice(0, n));
  for (const id of attesa) if (scelte.size < n) scelte.add(id);
  return attesa.filter((id) => scelte.has(id));
}

// Giorni passati dall'ultima risposta (null se non ce ne sono), ricavati dalle carte.
export function giorniFermi(cards, today) {
  const risposte = Object.values(cards).map(rispostaIl).filter((g) => !dalFuturo(g, today)).sort();
  if (risposte.length === 0) return null;
  const giorno = (ymd) => Date.UTC(...ymd.split('-').map((x, i) => Number(x) - (i === 1 ? 1 : 0)));
  return Math.round((giorno(today) - giorno(risposte[risposte.length - 1])) / 86_400_000);
}
