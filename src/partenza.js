// Punto di partenza: chi sa già un po' d'inglese comincia più avanti. Logica pura, nessun DOM.
// Nei progressi ci sono due campi facoltativi (chi non li ha si comporta come sempre):
// «partenza» = il livello da cui parte la lezione di oggi;
// «apertoFino» = il livello più alto mai scelto (solo se è oltre la partenza): ciò che si è aperto non si richiude.

// Le tre scelte della schermata «Da dove vuoi cominciare?» → id del livello.
export const PARTENZE = { zero: 'l1', basi: 'l5', cavo: 'l7' };

const RE_LIVELLO = /^l([1-9]\d{0,2})$/;

// Posizione di un livello (l7 → 7); 0 se il valore non è un id di livello.
export function rango(id) {
  const m = typeof id === 'string' ? RE_LIVELLO.exec(id) : null;
  return m ? Number(m[1]) : 0;
}

// Il più avanzato tra gli id validi, oppure null.
export const piuAvanti = (...ids) => ids.reduce((best, id) => (rango(id) > rango(best) ? id : best), null);

// I campi da scrivere nello stato: solo quelli che servono.
export function campiPartenza(partenza, apertoFino) {
  const p = rango(partenza) ? partenza : null;
  const a = piuAvanti(p, apertoFino);
  const out = {};
  if (p) out.partenza = p;
  if (a && a !== p) out.apertoFino = a;
  return out;
}

// Il livello scelto se c'è nel corso, altrimenti quello esistente subito prima (o il primo).
export function livelloEsistente(levels, id) {
  if (!rango(id) || levels.length === 0) return null;
  const prima = levels.filter((l) => rango(l.id) <= rango(id));
  return (prima[prima.length - 1] ?? levels[0]).id;
}
