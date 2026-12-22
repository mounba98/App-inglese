// Testi dell'interfaccia che dipendono da chi usa l'app: logica pura, nessun DOM.
// (I testi delle lezioni, campo «it», non passano di qui.)
export const GENERI = ['f', 'm'];

export const normalizzaGenere = (g) => (g === 'm' ? 'm' : 'f');

// «Bravissima!» / «Bravissimo!»
export const bravo = (genere) => (normalizzaGenere(genere) === 'm' ? 'Bravissimo!' : 'Bravissima!');

// «pronta» / «pronto»
export const pronto = (genere) => (normalizzaGenere(genere) === 'm' ? 'pronto' : 'pronta');

// Il nome scritto a mano: spazi ripuliti, al massimo 30 caratteri.
export function pulisciNome(nome) {
  if (typeof nome !== 'string') return '';
  return nome.replace(/\s+/g, ' ').trim().slice(0, 30).trim();
}

// «Ciao, Anna!» oppure «Ciao!»
export function saluto(nome) {
  const n = pulisciNome(nome);
  return n ? `Ciao, ${n}!` : 'Ciao!';
}

// «3 lezioni su 5», «1 lezione su 5»
export const lezioniSu = (fatte, totale) => `${fatte} ${fatte === 1 ? 'lezione' : 'lezioni'} su ${totale}`;

// Indicatore del passo dentro una lezione: indice da 0, totale di parole.
export function passo(indice, totale) {
  const i = Math.min(Math.max(indice, 0), Math.max(totale - 1, 0)) + 1;
  return `${i} di ${totale}`;
}

export const FRASE_FINE = {
  lezione: 'Lezione finita.',
  ripasso: 'Ripasso finito.',
  allenamento: 'Allenamento finito.',
  numeri: 'Numeri finiti.',
};
