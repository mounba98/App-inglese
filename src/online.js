// Salvataggio online dei progressi: coordinamento (nessun DOM, nessuna rete diretta: usa l'oggetto «sync»).
// Regole:
// - prima di avvia() non parte mai nessuna chiamata (l'utente nuovo non ha ancora premuto «Iniziamo»);
// - se il salvataggio è spento (chiave «-online» = 0; assente = acceso) non parte mai nessuna chiamata;
// - le chiamate al server sono in fila, una alla volta: una cancellazione aspetta il salvataggio già partito
//   e dopo di lei non ne parte nessun altro;
// - il codice e la data dell'ultimo salvataggio riuscito stanno sul telefono: finché non c'è stato
//   nemmeno un salvataggio riuscito non si promette che il codice serva a ritrovare i progressi.
import { generaCodice, normalizzaCodice, unisciProgressi } from './sync.js';

export function createOnline({
  sync, storage, chiave, leggi, applica, random, ora = () => Date.now(),
  ritardoMs = 2000, riprovaMs = 5 * 60 * 1000,
  setT = (f, ms) => setTimeout(f, ms), clearT = (t) => clearTimeout(t), onCambio = () => {},
}) {
  const k = (nome) => `${chiave}-${nome}`;
  const get = (nome) => { try { return storage ? storage.getItem(k(nome)) : null; } catch { return null; } };
  const set = (nome, v) => { try { storage?.setItem(k(nome), v); } catch { /* ignora */ } };
  const del = (nome) => { try { storage?.removeItem(k(nome)); } catch { /* ignora */ } };
  const avvisa = () => { try { onCambio(); } catch { /* ignora */ } };

  let codice = normalizzaCodice(get('codice') || '');
  let avviato = false;
  let sincronizzato = false; // vero solo dopo aver letto (o creato) lo stato online: prima non si scrive mai
  let timer = null;
  let coda = Promise.resolve();
  let eliminando = false;
  let ultimoTentativo = 0;
  let ultimoEsito = null; // null = nessun tentativo, true/false = esito dell'ultimo
  let motivo = 'rete'; // perché l'ultimo è fallito: 'rete' | 'nuovo' | 'illeggibile'

  // La scelta si tiene anche in memoria: se il telefono non lascia scrivere, un «no» resta un «no».
  let scelta = null;
  let domanda = null;
  const acceso = () => scelta ?? get('online') !== '0';
  const daChiedere = () => domanda ?? get('online-domanda') === '1';
  const scegli = (si) => {
    scelta = si;
    domanda = false;
    del('online-domanda');
    if (si) del('online'); else set('online', '0');
  };
  const attivo = () => !!sync && avviato && acceso() && !eliminando;
  const inCoda = (fn) => { const p = coda.then(fn); coda = p.then(() => {}, () => {}); return p; };
  const fermaTimer = () => { if (timer) { clearT(timer); timer = null; } };

  function ultimo() {
    const n = Number(get('ultimo'));
    return Number.isFinite(n) && n > 0 ? n : null;
  }
  function registra() {
    const primo = ultimo() === null;
    set('ultimo', String(ora()));
    if (primo) avvisa(); // la scheda del codice può comparire solo adesso
  }
  function tentativo(ok, perche = 'rete') { ultimoTentativo = ora(); ultimoEsito = ok; motivo = perche; return ok; }

  // Legge lo stato online e lo unisce a quello locale. Vero se la lettura è riuscita.
  async function riconcilia() {
    const c = codice;
    const r = await sync.carica(c);
    if (!r.ok) return tentativo(false, r.motivo);
    if (!attivo() || codice !== c) return false;
    sincronizzato = true;
    if (r.dati) {
      const prima = JSON.stringify(leggi());
      const unito = unisciProgressi(leggi(), r.dati);
      if (JSON.stringify(unito) !== prima) { applica(unito); avvisa(); }
    }
    return true;
  }

  async function scrivi() {
    if (!attivo() || !codice) return false;
    const c = codice;
    if (!sincronizzato && !(await riconcilia())) return false; // prima di scrivere si legge
    if (!attivo() || codice !== c) return false;
    const ok = await sync.salva(c, leggi());
    if (ok) registra();
    return tentativo(ok);
  }

  async function partenza() {
    if (!attivo()) return;
    if (!codice) {
      codice = generaCodice(random);
      set('codice', codice);
      sincronizzato = true; // codice nuovo: online non c'è nulla da unire
      avvisa();
    } else if (!sincronizzato && !(await riconcilia())) return;
    await scrivi();
  }

  return {
    acceso,
    daChiedere,
    // Utente nuovo: spento, e nessun codice, finché non risponde alla domanda. Chi ha già un codice non si tocca.
    sospendi() {
      if (codice) return;
      scelta = false;
      domanda = true;
      set('online', '0');
      set('online-domanda', '1');
    },
    codice: () => codice,
    ultimo,
    // null se non c'è nulla da segnalare, altrimenti perché l'ultimo tentativo è fallito.
    problema: () => (ultimoEsito === false ? motivo : null),
    confermato: () => get('codice-ok') === '1',
    setConfermato() { set('codice-ok', '1'); },
    inAttesa: () => timer !== null,

    // Regole di cosa mostrare.
    mostraCardCodice() { return acceso() && !!codice && ultimo() !== null && get('codice-ok') !== '1'; },
    mostraCambioTelefono() { return acceso() && !!codice && get('codice-ok') === '1'; },
    codiceInImpostazioni() { return acceso() && !!codice && (ultimo() !== null || get('codice-ok') === '1'); },

    avvia() { avviato = true; return inCoda(partenza); },
    programma() {
      if (!attivo() || !codice) return;
      fermaTimer();
      timer = setT(() => { timer = null; inCoda(scrivi); }, ritardoMs);
    },
    salvaOra() { fermaTimer(); return inCoda(scrivi); },
    // Al ritorno in primo piano: un nuovo tentativo solo se l'ultimo è fallito, al massimo ogni 5 minuti.
    riprova() {
      if (!attivo() || ultimoEsito === true || ora() - ultimoTentativo < riprovaMs) return Promise.resolve(false);
      return inCoda(scrivi);
    },

    async imposta(vuole) {
      scegli(!!vuole);
      if (!vuole) {
        fermaTimer();
        sincronizzato = false; // riaccendendo si rilegge e si unisce
        return;
      }
      if (avviato) await inCoda(partenza);
    },

    // Cancella la copia online. Vero solo se il server ha confermato; mai un'eccezione.
    async elimina() {
      if (!sync || !codice || eliminando) return false;
      const c = codice;
      eliminando = true;
      fermaTimer();
      let ok = false;
      try { ok = await inCoda(() => sync.elimina(c)); } catch { ok = false; }
      if (ok === true) {
        scegli(false);
        del('codice'); del('codice-ok'); del('ultimo');
        codice = null;
        sincronizzato = false;
        eliminando = false;
        avvisa();
        return true;
      }
      eliminando = false;
      this.programma();
      return false;
    },

    // «Ho già un codice»: 'ok' | 'rete' | 'sconosciuto' | 'nuovo' | 'illeggibile'.
    recupera(nuovo) {
      return inCoda(async () => {
        const r = await sync.carica(nuovo);
        if (!r.ok) return r.motivo ?? 'rete';
        if (r.dati === null) return 'sconosciuto';
        applica(unisciProgressi(leggi(), r.dati));
        codice = nuovo;
        set('codice', nuovo);
        set('codice-ok', '1');
        sincronizzato = true;
        scegli(true);
        sync.salva(nuovo, leggi()).then((ok) => { if (ok) registra(); }, () => {});
        return 'ok';
      });
    },
  };
}
