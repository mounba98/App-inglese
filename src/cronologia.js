// Tasto «indietro» del telefono: ogni schermata dichiara il suo livello (casa = 0) e come si risale.
// La cronologia del browser tiene solo una voce per livello (nessun indirizzo, nessun dato),
// così i pulsanti a schermo e il tasto del telefono restano allineati.

const livelloDi = (stato) => (Number.isInteger(stato?.livello) && stato.livello > 0 ? stato.livello : 0);

export function createCronologia({ history, eventi }) {
  let reale = livelloDi(history.state); // dopo una ricarica le voci di prima ci sono ancora
  let voluto = reale;
  let indietro = null;
  let inViaggio = false; // history.go() chiesto e non ancora arrivato
  let risalendo = false;

  try { history.scrollRestoration = 'manual'; } catch { /* ignora */ }

  function vai(passi) {
    inViaggio = true;
    history.go(passi);
  }

  function allinea() {
    if (inViaggio || risalendo) return;
    if (voluto < reale) vai(voluto - reale);
    while (!inViaggio && reale < voluto) {
      reale += 1;
      history.pushState({ livello: reale }, '');
    }
  }

  eventi.addEventListener('popstate', (e) => {
    reale = livelloDi(e.state);
    if (inViaggio) { // lo spostamento chiesto da noi
      inViaggio = false;
      return allinea();
    }
    if (reale > voluto) return allinea(); // «avanti»: quella schermata non c'è più
    risalendo = true;
    while (voluto > reale && indietro) {
      const prima = voluto;
      if (indietro() === false || voluto >= prima) break;
    }
    risalendo = false;
    // Si resta dov'era: si torna sulla voce appena lasciata. Mai pushState qui: senza un tocco
    // Chrome salterebbe la voce al prossimo «indietro».
    if (voluto > reale) vai(voluto - reale);
    else allinea();
  });

  return {
    schermata(livello, tornaIndietro = null) {
      voluto = livello;
      indietro = tornaIndietro;
      allinea();
    },
  };
}
