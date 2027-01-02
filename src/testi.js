// Testi dell'interfaccia che dipendono da chi usa l'app: logica pura, nessun DOM.
// (I testi delle lezioni, campo «it», non passano di qui.)
export const GENERI = ['f', 'm'];

export const normalizzaGenere = (g) => (g === 'm' ? 'm' : 'f');

// «Bravissima!» / «Bravissimo!»
export const bravo = (genere) => (normalizzaGenere(genere) === 'm' ? 'Bravissimo!' : 'Bravissima!');

// «pronta» / «pronto»
export const pronto = (genere) => (normalizzaGenere(genere) === 'm' ? 'pronto' : 'pronta');

// Il testo italiano di un elemento per chi usa l'app: con il genere maschile e un campo «it_m»
// valido si usa quello, altrimenti sempre «it». Non modifica l'elemento.
export function testoItaliano(item, genere) {
  if (!item) return '';
  const m = item.it_m;
  if (genere === 'm' && typeof m === 'string' && m.trim() !== '') return m;
  return item.it;
}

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

const MESI = ['gennaio', 'febbraio', 'marzo', 'aprile', 'maggio', 'giugno', 'luglio', 'agosto', 'settembre', 'ottobre', 'novembre', 'dicembre'];
// «22 dicembre alle 14:05» (l'anno solo se non è quello corrente). ms = millisecondi, adesso = data di confronto.
export function dataOra(ms, adesso = new Date()) {
  if (typeof ms !== 'number' || !Number.isFinite(ms)) return '';
  const d = new Date(ms);
  const z = (n) => String(n).padStart(2, '0');
  const anno = d.getFullYear() === adesso.getFullYear() ? '' : ` ${d.getFullYear()}`;
  return `${d.getDate()} ${MESI[d.getMonth()]}${anno} alle ${z(d.getHours())}:${z(d.getMinutes())}`;
}

// La maschera dell'aiuto detta a voce: «I g_ t_» → quante lettere mancano a ogni parola.
export function suggerimentoParlato(maschera) {
  const parole = String(maschera).split(/[\s-]+/).filter(Boolean).map((p) => {
    const mancano = (p.match(/_/g) ?? []).length;
    if (!mancano) return p;
    const inizio = p.slice(0, p.indexOf('_'));
    return `${inizio}, poi ${mancano} ${mancano === 1 ? 'lettera' : 'lettere'}`;
  });
  return `Aiuto, parola per parola: ${parole.join('; ')}.`;
}

// Per chi torna dopo qualche giorno: «Bentornata, Anna!»; senza genere, un saluto che va bene a chiunque.
export function bentornato(genere, nome) {
  const n = pulisciNome(nome);
  const frase = genere === 'f' ? 'Bentornata' : genere === 'm' ? 'Bentornato' : 'Che bello rivederti';
  return n ? `${frase}, ${n}!` : `${frase}!`;
}

// «204 parole studiate · 31 lezioni fatte»; a zero non si dice niente.
export function rigaTotali(parole, lezioni) {
  return [
    parole > 0 ? `${parole} ${parole === 1 ? 'parola studiata' : 'parole studiate'}` : null,
    lezioni > 0 ? `${lezioni} ${lezioni === 1 ? 'lezione fatta' : 'lezioni fatte'}` : null,
  ].filter(Boolean).join(' · ');
}

const altre = (n) => (n === 1 ? 'Un\'altra parola?' : `Altre ${n} parole?`);

// Il pulsante in fondo al primo ripasso del giorno: quante parole avrà il giro dopo (un invito, non un compito).
export const ripassaAltre = (inAttesa, massimo) => altre(Math.min(inAttesa, massimo));

// La riga «Ripasso» della home: n = parole del prossimo giro, giri = ripassi già finiti oggi.
export function testoRipasso(n, giri) {
  if (giri >= 2) return 'Per oggi va bene così. Le altre parole aspettano.';
  if (giri === 1) return `${altre(n)} Solo se ti va.`;
  return n === 1 ? '1 parola pronta da ripassare.' : `${n} parole pronte da ripassare.`;
}
