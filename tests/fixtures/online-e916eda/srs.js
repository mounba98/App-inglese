// Ripasso a intervalli (Leitner a 5 box). Date locali YYYY-MM-DD.
const INTERVALS = [0, 1, 3, 7, 14]; // giorni per box 1..5

const pad = (n) => String(n).padStart(2, '0');
const fmt = (d) => `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;

function addDays(ymd, days) {
  const [y, m, d] = ymd.split('-').map(Number);
  return fmt(new Date(y, m - 1, d + days));
}

// Il campo facoltativo «ripasso» (giorno dell'ultimo ripasso finito): il più recente tra quelli validi.
export function campoRipasso(...date) {
  const buone = date.filter((d) => typeof d === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(d)).sort();
  return buone.length ? { ripasso: buone[buone.length - 1] } : {};
}

export function todayLocal(now = new Date()) {
  return fmt(now);
}

export function nextReview(card, correct, today) {
  const box = correct ? Math.min(card.box + 1, 5) : 1;
  return { box, due: addDays(today, INTERVALS[box - 1]) };
}

// Ordina per due, poi box; a parità resta l'ordine di input (sort stabile).
export function dueCards(cards, today) {
  return Object.entries(cards)
    .filter(([, c]) => c.due <= today)
    .sort(([, a], [, b]) => (a.due < b.due ? -1 : a.due > b.due ? 1 : a.box - b.box))
    .map(([id]) => id);
}

// Giorni passati dall'ultima risposta (null se non ce ne sono). Si ricavano dalle carte:
// la scadenza meno l'intervallo del suo box è il giorno in cui si è risposto.
export function giorniFermi(cards, today) {
  const risposte = Object.values(cards).map((c) => addDays(c.due, -INTERVALS[c.box - 1])).sort();
  if (risposte.length === 0) return null;
  const giorno = (ymd) => Date.UTC(...ymd.split('-').map((x, i) => Number(x) - (i === 1 ? 1 : 0)));
  return Math.round((giorno(today) - giorno(risposte[risposte.length - 1])) / 86_400_000);
}
