// Quanto è stato fatto e che cosa viene dopo: logica pura, nessun DOM.
import { reviewableItems } from './stato.js';

// Chi torna: dopo 3 giorni un bentornato; solo dopo 10 la home mette il ripasso davanti alla lezione
// (così chi studia una volta alla settimana trova la sua lezione). Con meno di un giro in attesa, niente.
const GIORNI_SALUTO = 3;
const GIORNI_PAUSA = 10;
export function ritorno(fermi, attesa, giro) {
  const via = (giorni) => fermi !== null && fermi >= giorni && attesa >= giro;
  return { saluto: via(GIORNI_SALUTO), conCalma: via(GIORNI_PAUSA) };
}

// Per la riga della home: parole con una carta e lezioni fatte, contando solo ciò che c'è ancora nel corso.
export function totali(stato, groups) {
  const fatte = new Set(stato.completed);
  const lezioni = groups.flatMap((g) => g.lessons).filter((l) => fatte.has(l.id)).length;
  return { parole: reviewableItems(Object.keys(stato.cards), groups).length, lezioni };
}

// L'argomento lasciato a metà da proporre in home. Le date non si salvano, ma «completed» è in ordine
// di arrivo: vince l'argomento con la lezione finita (la prima volta) più di recente. Dopo un'unione
// con il salvataggio online l'ordine può non essere quello del tempo, ma la scelta resta sempre la stessa.
export function argomentoDaContinuare(topics, completed) {
  let migliore = null;
  for (const topic of topics) {
    const posti = topic.lessons.map((l) => completed.indexOf(l.id)).filter((i) => i >= 0);
    const fatte = posti.length;
    const totale = topic.lessons.length;
    if (fatte === 0 || fatte === totale) continue;
    const ultimo = Math.max(...posti);
    if (!migliore || ultimo > migliore.ultimo) migliore = { topic, fatte, totale, ultimo };
  }
  return migliore && { topic: migliore.topic, fatte: migliore.fatte, totale: migliore.totale };
}

// La prossima lezione da fare dello stesso argomento: dopo questa, poi quelle rimaste prima.
export function prossimaLezione(topic, lessonId, completed) {
  const i = topic.lessons.findIndex((l) => l.id === lessonId);
  const giro = [...topic.lessons.slice(i + 1), ...topic.lessons.slice(0, Math.max(i, 0))];
  return giro.find((l) => !completed.includes(l.id)) ?? null;
}

export const argomentiRimasti = (topics, completed) =>
  topics.filter((t) => t.lessons.some((l) => !completed.includes(l.id))).length;
