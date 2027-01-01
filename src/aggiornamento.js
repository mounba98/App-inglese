// Versioni nuove: il service worker nuovo si scarica e resta in attesa. Parte quando l'app viene chiusa,
// oppure quando la persona tocca «Aggiorna»: mai da solo a metà di un esercizio, e così una pagina
// aperta non mescola mai i file di due pubblicazioni.

export function creaAggiornamento({
  sw, doc = globalThis.document, ricarica = () => globalThis.location.reload(),
  ora = () => Date.now(), onNovita = () => {}, intervallo = 60 * 60 * 1000,
} = {}) {
  let registrazione = null;
  let chiesto = false;
  let ricaricato = false;
  let ultimoControllo = ora();
  // «controller»: senza una versione in uso è la prima installazione, non una novità.
  const pronta = () => !!(registrazione?.waiting && sw.controller);
  const novita = () => { if (pronta()) onNovita(); };
  const segui = (nuovo) => nuovo?.addEventListener('statechange', () => { if (nuovo.state === 'installed') novita(); });

  return {
    pronta,
    // Falso se non c'è niente in attesa (per esempio ha già aggiornato un'altra scheda).
    applica() {
      if (!pronta()) return false;
      chiesto = true;
      registrazione.waiting.postMessage('aggiorna');
      return true;
    },
    async avvia() {
      if (!sw) return;
      try {
        sw.addEventListener('controllerchange', () => {
          if (!chiesto || ricaricato) return; // si ricarica solo la scheda dove si è toccato «Aggiorna»
          ricaricato = true;
          ricarica();
        });
        registrazione = await sw.register('./sw.js');
        registrazione.addEventListener('updatefound', () => segui(registrazione.installing));
        segui(registrazione.installing);
        // App rimasta aperta: al ritorno in primo piano cerca una versione nuova.
        doc.addEventListener('visibilitychange', () => {
          if (doc.visibilityState !== 'visible' || ora() - ultimoControllo < intervallo) return;
          ultimoControllo = ora();
          registrazione.update().catch(() => {});
        });
        novita();
      } catch { /* senza service worker l'app funziona lo stesso */ }
    },
  };
}
