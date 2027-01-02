// Interfaccia: Home, Lezione, Fine lezione.
import { loadContent, CORSO_DEFAULT, gruppiDiArgomenti } from './content.js';
import { createProgress, TOPICS_AFTER_LEVELS } from './progress.js';
import { PARTENZE, livelloEsistente } from './partenza.js';
import { createLessonFlow, clearFeedback } from './lesson.js';
import { scegliRipasso, ripassiOggi, todayLocal, giorniFermi } from './srs.js';
import { numberItems } from './numbers.js';
import { pickPractice, nextMode } from './practice.js';
import { hasSpeech, whenVoicesReady, speak } from './speech.js';
import { loadAudioIndex, createPlayer } from './audio.js';
import { CACHE_AUDIO, chiaveAudio, testoPeso, idLivello, valoriDi, statoScaricati, scaricaAudio, cancellaScaricati } from './scarica.js';
import { normalizzaCodice, unisciProgressi, createSync } from './sync.js';
import { createOnline } from './online.js';
import { tipoErrore, messaggioErrore, confronto, vocabolario } from './errore.js';
import { forma, senzaApostrofo } from './lingua.js';
import { rango } from './partenza.js';
import { createCronologia } from './cronologia.js';
import { creaAggiornamento } from './aggiornamento.js';
import { creaCopia, leggiCopia, nomeFileCopia, riassuntoCopia, MAX_BYTE_COPIA } from './copia.js';
import { lessonStatus, STATUS_LABEL, paragrafiTeoria, distractorPool, choiceMode, isAscolto, reviewableItems } from './stato.js';
import { icona, iconaArgomento, marchio, festa } from './icone.js';
import { bravo, saluto, pulisciNome, lezioniSu, passo, FRASE_FINE, testoItaliano, dataOra, bentornato, suggerimentoParlato, rigaTotali, ripassaAltre, testoRipasso } from './testi.js';
import { totali, argomentoDaContinuare, prossimaLezione, argomentiRimasti, ritorno } from './riepilogo.js';
import {
  leggiProfilo, salvaProfilo, haProgressi, leggiTema, salvaTema, leggiTesto, salvaTesto, applicaTema, applicaTesto, TEMI,
} from './profilo.js';

const REVIEW_MAX = 8;
// Blocco dei pulsanti dopo ogni cambio schermata: è questa la guardia anti doppio tocco
// che conta nell'app (quella in lesson.js è solo una difesa in più). Non portarlo a 0.
const LOCK_MS = 300;

const root = document.getElementById('app');
// Tasto «indietro» del telefono (vedi cronologia.js): ogni schermata dice a che livello sta e come si risale.
const cronologia = createCronologia({ history: window.history, eventi: window });
const schermata = (livello, indietro) => cronologia.schermata(livello, indietro);
let inizio = false; // dal benvenuto fino alla prima volta in home
let levels = [];
let topics = [];
let corso = CORSO_DEFAULT; // impostazioni del corso (content/corso.json), sostituite dopo il caricamento
let progress;
let audioOk = hasSpeech(window);
const audioIndex = {}; // riempito in place dopo l'avvio: il player lo legge a ogni chiamata
const player = createPlayer({
  index: audioIndex,
  env: window,
  speakFn: (text) => speak(text, window, corso.lingua),
  hasSpeechFn: () => audioOk,
  onMancante: (item, valore) => { avvisaAudioMancante(item, valore).catch(() => {}); },
});
let lastSlot = true; // alterna: prima una sessione scritta, poi una a dettato (vedi nextMode)
let session = null; // { lesson, flow, feedback, recorded }
let paroleCorso = new Set(); // tutte le parole inglesi del corso (per spiegare gli errori)
let profilo = null; // { nome, genere } — resta solo sul telefono, non entra mai nel salvataggio online
// Testo italiano di un elemento, al maschile o al femminile secondo il profilo (letto a ogni disegno: il cambio vale subito).
const itT = (item) => testoItaliano(item, profilo?.genere);

// Salvataggio online con codice personale (attivo solo se corso.json ha «salvataggio»): vedi online.js.
let sync = null;
let online = null;
let inHome = false;
let giornoHome = null; // il giorno per cui è stata disegnata la home

// Versione nuova (aggiornamento.js): si offre solo nella home.
const conServiceWorker = 'serviceWorker' in navigator && (window.isSecureContext || location.hostname === 'localhost');
const aggiornamento = creaAggiornamento({ sw: conServiceWorker ? navigator.serviceWorker : undefined, onNovita: () => offriAggiornamento() });

// Memoria del telefono piena o negata (navigazione privata): l'app va, ma va detto.
let memoriaOk = true;
function provaMemoria() {
  try {
    window.localStorage.setItem('inglese-prova', '1');
    window.localStorage.removeItem('inglese-prova');
    return true;
  } catch {
    return false;
  }
}
const avvisoMemoria = () => (memoriaOk ? null : h('p', { class: 'card avviso-memoria' },
  'Su questo telefono non riesco a salvare: se chiudi l\'app, i progressi si perdono. Succede se lo spazio è finito o con la navigazione privata.'));

// Se la memoria non va, ricaricare farebbe perdere i progressi: l'aggiornamento non si offre.
function cartaAggiornamento() {
  if (!memoriaOk || !aggiornamento.pronta()) return null;
  const btn = h('button', {
    class: 'secondary',
    onclick: () => {
      btn.disabled = true;
      btn.textContent = 'Aggiorno…';
      if (!aggiornamento.applica()) location.reload();
    },
  }, 'Aggiorna');
  return h('div', { class: 'card versione-nuova' }, h('p', {}, 'C\'è una versione nuova.'), btn);
}

// La versione arriva con la home già aperta: si aggiunge senza ridisegnare, così il fuoco non si muove.
function offriAggiornamento() {
  if (!inHome || root.querySelector('.versione-nuova')) return;
  const carta = cartaAggiornamento();
  if (!carta) return;
  const btn = carta.querySelector('button');
  btn.disabled = true;
  btn.setAttribute('data-blocco', '');
  setTimeout(() => { btn.removeAttribute('data-blocco'); btn.disabled = false; }, LOCK_MS);
  root.querySelector('.testata').after(carta);
  annuncia('C\'è una versione nuova.');
}

// Codice breve della lingua per gli attributi lang (es. «en-US» → «en»).
const langCode = () => String(corso.lingua).split('-')[0];

function safeStorage() {
  try {
    const s = window.localStorage;
    s.getItem(corso.chiave_progressi);
    return s;
  } catch {
    return null;
  }
}

function h(tag, props = {}, ...kids) {
  const el = document.createElement(tag);
  for (const [k, v] of Object.entries(props)) {
    if (k === 'class') el.className = v;
    else if (k === 'onclick') el.addEventListener('click', v);
    else if (k === 'onsubmit') el.addEventListener('submit', v);
    else if (k === 'onkeydown') el.addEventListener('keydown', v);
    else if (k === 'onchange') el.addEventListener('change', v);
    else if (v === true) el.setAttribute(k, '');
    else if (v !== false && v != null) el.setAttribute(k, v);
  }
  for (const kid of kids.flat()) {
    if (kid == null || kid === false) continue;
    el.append(kid.nodeType ? kid : document.createTextNode(kid));
  }
  return el;
}

// Un solo punto che parla al lettore di schermo: dice solo l'esito, non tutta la schermata.
// Si scrive con un attimo di ritardo, dopo l'annuncio del titolo o del campo che ha preso il fuoco.
let timerAnnuncio = null;
function annuncia(...parti) {
  const zona = document.getElementById('annuncio');
  if (!zona) return;
  clearTimeout(timerAnnuncio);
  zona.replaceChildren();
  timerAnnuncio = setTimeout(() => {
    zona.replaceChildren(...parti.filter(Boolean));
    timerAnnuncio = setTimeout(() => zona.replaceChildren(), 8000); // non resta in giro una frase vecchia
  }, LOCK_MS + 50);
}
const inglese = (testo) => h('span', { lang: langCode() }, testo);

// Ridisegno della stessa schermata: il fuoco resta sul pulsante dov'era, non salta al titolo.
let stessaSchermata = false;
const chiaveFuoco = (el) => (el && root.contains(el) && el.tagName === 'BUTTON' ? el.dataset.chiave ?? el.textContent : null);
function ridisegna(disegna) {
  stessaSchermata = true;
  try { disegna(); } finally { stessaSchermata = false; }
}

// Schermata nuova: il fuoco va al titolo (senza scorrere). Dove c'è un campo da scrivere se lo prende il campo.
function mettiFuoco() {
  if (root.querySelector('#risposta, #codice')) return;
  const meta = root.querySelector('[data-fuoco]') ?? root.querySelector('h1');
  if (!meta) return;
  meta.tabIndex = -1;
  meta.focus({ preventScroll: true });
}

function show(...nodes) {
  const prima = stessaSchermata ? chiaveFuoco(document.activeElement) : null;
  const ridisegno = stessaSchermata;
  const avvio = !document.body.hasAttribute('data-pronta');
  inHome = false;
  document.body.setAttribute('data-pronta', ''); // dice a index.html che l'app è partita
  chiudiConferma();
  root.replaceChildren(...nodes.flat().filter((n) => n));
  // Niente doppi tocchi durante la transizione.
  const buttons = [...root.querySelectorAll('button')].filter((b) => !b.disabled); // quelli già spenti (es. lezione bloccata) restano spenti
  // data-blocco: il blocco è solo tecnico, lo stile «spento» (sbiadito) non si applica; i pulsanti davvero spenti restano sbiaditi.
  buttons.forEach((b) => { b.disabled = true; b.setAttribute('data-blocco', ''); });
  setTimeout(() => {
    buttons.forEach((b) => { b.removeAttribute('data-blocco'); if (b.isConnected) b.disabled = false; });
    if (prima && document.activeElement === document.body) buttons.find((b) => b.isConnected && chiaveFuoco(b) === prima)?.focus({ preventScroll: true });
  }, LOCK_MS);
  window.scrollTo(0, 0);
  const titolo = root.querySelector('h1');
  document.title = titolo && !titolo.classList.contains('saluto') && titolo.textContent !== corso.titolo
    ? `${titolo.textContent} — ${corso.titolo}` : corso.titolo;
  if (!avvio && !ridisegno) mettiFuoco();
}

// Le parole del prossimo giro di ripasso (solo quelle che nel corso ci sono ancora).
function reviewItems() {
  const { cards } = progress.get();
  const gruppi = [...levels, ...topics];
  const valide = Object.fromEntries(reviewableItems(Object.keys(cards), gruppi).map((it) => [it.id, cards[it.id]]));
  return reviewableItems(scegliRipasso(valide, todayLocal(), REVIEW_MAX), gruppi);
}

// La lezione da proporre: a chi è partito avanti, finiti i livelli, prima gli argomenti delle lezioni saltate.
function lezioneProposta() {
  const prima = progress.topicsUnlocked(levels) && argomentiRimasti(topics, progress.get().completed) > 0;
  return progress.lezioneDiOggi(levels, { saltate: !prima });
}

// Una riga-pulsante della home: icona, titolo, sottotitolo.
function azione({ ico, titolo, testo, onclick, evidenza = false }) {
  return h('button', { class: `azione${evidenza ? ' evidenza' : ''}`, onclick },
    h('span', { class: 'ico' }, icona(ico, { size: 28 })),
    h('span', { class: 'testi' }, h('span', { class: 'titolo' }, titolo), testo ? h('span', { class: 'sotto' }, testo) : null),
    icona('avanti', { size: 22, classe: 'vai' }));
}

// Barra di avanzamento («3 lezioni su 5»).
function barra(fatte, totale) {
  const pct = totale > 0 ? Math.round((fatte / totale) * 100) : 0;
  const testo = lezioniSu(fatte, totale);
  return h('div', { class: 'barra-wrap' },
    h('div', { class: 'barra', role: 'progressbar', 'aria-valuemin': '0', 'aria-valuemax': String(totale), 'aria-valuenow': String(fatte), 'aria-valuetext': testo, 'aria-label': 'Lezioni fatte in questo livello' },
      h('span', { style: `width:${pct}%` })),
    h('span', { class: 'barra-testo' }, testo));
}

const fatteIn = (lv, done) => lv.lessons.filter((l) => done.includes(l.id)).length;

function testata() {
  return h('header', { class: 'testata' },
    h('div', { class: 'marchio' }, marchio(40), h('span', {}, corso.titolo)),
    h('button', { class: 'icon-btn', 'aria-label': 'Impostazioni', onclick: renderImpostazioni }, icona('impostazioni', { size: 26 })));
}

function renderHome() {
  if (!profilo) return haProgressi(progress.get()) ? renderRitrovato() : renderBenvenuto();
  if (online?.daChiedere()) return renderDomandaOnline();
  session = null;
  stopAudio();
  schermata(0);
  inizio = false;
  const today = lezioneProposta();
  const review = reviewItems();
  const done = progress.get().completed;
  const fermi = giorniFermi(progress.get().cards, todayLocal());
  const { saluto: bentornata, conCalma: rientro } = ritorno(fermi, review.length, REVIEW_MAX);
  const giri = ripassiOggi(progress.get(), todayLocal());
  const nodes = [testata(), cartaAggiornamento(), avvisoMemoria(), h('h1', { class: 'saluto' }, bentornata ? bentornato(profilo.genere, profilo.nome) : saluto(profilo.nome))];
  const { parole, lezioni } = totali(progress.get(), [...levels, ...topics]);
  if (rigaTotali(parole, lezioni)) nodes.push(h('p', { class: 'muted totali' }, rigaTotali(parole, lezioni)));
  const allenabile = pickPractice(progress.get(), { levels, topics }, Math.random, 1).length > 0; // ci sono parole studiate (l'alfabeto da ascoltare non conta)
  const total = levels.length;

  if (rientro) {
    nodes.push(h('section', { class: 'hero', 'aria-label': 'Ripasso' },
      h('p', { class: 'etichetta' }, 'Con calma'),
      h('h2', {}, `Ricominciamo con ${REVIEW_MAX} parole`),
      h('button', { onclick: startReview }, 'Inizia il ripasso'),
    ));
  } else if (today) {
    const levelNo = levels.indexOf(today.lv) + 1;
    nodes.push(h('section', { class: 'hero', 'aria-label': 'Lezione di oggi' },
      h('p', { class: 'etichetta' }, 'Lezione di oggi'),
      h('h2', {}, today.lesson.title),
      h('p', {}, `Livello ${levelNo} di ${total} · ${today.lv.title}`),
      barra(fatteIn(today.lv, done), today.lv.lessons.length),
      h('button', { onclick: () => startLesson(today.lesson) }, `Inizia la lezione`),
    ));
  } else {
    nodes.push(corsoFinito(review, giri, allenabile));
  }
  // Il codice si mostra dopo la prima lezione finita, sotto la lezione del giorno.
  if (done.length > 0 && online?.mostraCardCodice()) nodes.push(codiceCard());

  const azioni = [];
  if (rientro && today) {
    azioni.push(azione({ ico: 'lezione', titolo: 'Lezione di oggi', testo: today.lesson.title, onclick: () => startLesson(today.lesson) }));
  }
  if (!rientro && review.length > 0) {
    // In evidenza solo il primo giro del giorno: il secondo è un invito, poi non si insiste.
    azioni.push(azione({ ico: 'ripasso', titolo: 'Ripasso', evidenza: giri === 0, testo: testoRipasso(review.length, giri), onclick: startReview }));
  }
  const argomentiAperti = progress.topicsUnlocked(levels) && topics.length > 0;
  const aMeta = argomentiAperti ? argomentoDaContinuare(topics, done) : null;
  if (aMeta) {
    azioni.push(azione({
      ico: iconaArgomento(aMeta.topic), titolo: `Continua: ${aMeta.topic.title}`,
      testo: `Hai fatto ${lezioniSu(aMeta.fatte, aMeta.totale)}.`, onclick: () => renderTopic(aMeta.topic),
    }));
  }
  if (allenabile) {
    azioni.push(azione({ ico: 'allenamento', titolo: 'Allenamento libero', testo: '8 parole già studiate, scelte a caso.', onclick: startTraining }));
  }
  if (numeriAperti()) {
    azioni.push(azione({ ico: 'numeri', titolo: 'Numeri senza fine', testo: `Scrivi in ${corso.nome} numeri sempre nuovi.`, onclick: startNumbers }));
  }
  azioni.push(azione({ ico: 'elenco', titolo: 'Tutte le lezioni', testo: 'Rivedi o ripeti qualsiasi lezione.', onclick: () => renderAll() }));
  if (argomentiAperti) {
    azioni.push(azione({ ico: 'argomenti', titolo: 'Argomenti', testo: `Casa, cibo, viaggi e altro: ${topics.length} in tutto.`, onclick: () => renderTopics() }));
  }
  nodes.push(h('div', { class: 'azioni' }, azioni));
  if (!argomentiAperti) {
    nodes.push(h('p', { class: 'muted topics-locked' }, `Argomenti: si sbloccano quando finisci il livello ${Math.min(TOPICS_AFTER_LEVELS, levels.length)}`));
  }
  if (online?.mostraCambioTelefono()) {
    nodes.push(h('div', { class: 'azioni' }, azione({ ico: 'codice', titolo: 'Cambi telefono?', testo: online.ultimo() ? 'Il tuo codice per ritrovare i progressi.' : 'Il tuo codice personale.', onclick: () => renderImpostazioni() })));
  }
  if (!isStandalone() && memoriaOk) {
    nodes.push(h('p', { class: 'hint' }, 'Consiglio: aggiungi l\'app alla schermata Home, così i progressi restano salvati.'));
  }
  show(...nodes);
  inHome = true;
  giornoHome = todayLocal();
}

// Livelli finiti (tutti, o tutti quelli dalla partenza in poi): complimenti, e che cosa resta da fare.
function corsoFinito(review, giri, allenabile) {
  const restano = argomentiRimasti(topics, progress.get().completed);
  const saltate = progress.lezioneDiOggi(levels) !== null;
  const n = review.length;
  let dopo;
  if (restano > 0) {
    dopo = [
      h('p', {}, restano === 1 ? 'Ti resta 1 argomento da scoprire.' : `Ti restano ${restano} argomenti da scoprire.`),
      h('button', { onclick: () => renderTopics() }, 'Argomenti'),
      saltate ? h('p', {}, 'Le lezioni che hai saltato sono in «Tutte le lezioni».') : null,
    ];
  } else {
    dopo = [
      h('p', {}, 'Hai fatto anche tutti gli argomenti. Per non dimenticare, ogni tanto ripassa.'),
      n > 0 && giri === 0
        ? h('button', { onclick: startReview }, n === 1 ? 'Ripassa 1 parola' : `Ripassa ${n} parole`)
        : allenabile ? h('button', { onclick: startTraining }, 'Allenamento libero') : null,
    ];
  }
  return h('section', { class: 'hero' },
    h('h2', {}, saltate ? 'Sei in fondo ai livelli!' : 'Hai finito il corso!'),
    h('p', {}, `${bravo(profilo.genere)} ${saltate ? `Hai fatto le lezioni dal livello ${numeroLivello(livelloDiPartenza())} in poi.` : 'Hai fatto tutte le lezioni.'}`),
    ...dopo);
}

function startReview() {
  const items = reviewItems().slice(0, REVIEW_MAX);
  if (items.length === 0) return renderHome();
  startLesson({ id: 'ripasso', title: 'Ripasso', isReview: true, items });
}

function codiceCard() {
  return h('div', { class: 'card card-codice' },
    h('h2', {}, 'Il tuo codice personale'),
    h('p', { class: 'codice' }, online.codice()),
    h('p', {}, 'Scrivilo su un foglietto: se cambi telefono, con questo codice ritrovi i progressi che sono stati salvati online.'),
    h('button', { onclick: () => { online.setConfermato(); renderHome(); } }, 'L\'ho scritto'),
  );
}

// Scelta tra poche opzioni (genere, tema, grandezza del testo, salvataggio online): gruppo «radio» che si aggiorna da solo.
// Da tastiera: frecce (e Home/Fine) spostano la scelta; solo l'opzione scelta sta nell'ordine del Tab (tabindex a rotazione).
function gruppoScelta(titolo, opzioni, valore, onPick, { inRiga = false, compatto = false } = {}) {
  let corrente = valore;
  const scegli = (i, focus = false) => {
    corrente = opzioni[i].valore;
    aggiorna();
    if (focus) bottoni[i].focus();
    onPick(corrente);
  };
  const tastiera = (e, i) => {
    const n = opzioni.length;
    const mosse = { ArrowRight: (i + 1) % n, ArrowDown: (i + 1) % n, ArrowLeft: (i - 1 + n) % n, ArrowUp: (i - 1 + n) % n, Home: 0, End: n - 1 };
    if (!Object.hasOwn(mosse, e.key)) return;
    e.preventDefault();
    scegli(mosse[e.key], true);
  };
  const bottoni = opzioni.map((o, i) => h('button', {
    type: 'button', role: 'radio', class: 'secondary scelta', 'aria-checked': 'false', 'aria-label': o.aria ?? null,
    onclick: () => scegli(i), onkeydown: (e) => tastiera(e, i),
  }, h('span', { class: 'spia', 'aria-hidden': 'true' }, icona('spunta', { size: 16 })), o.etichetta));
  function aggiorna() {
    const scelta = opzioni.findIndex((o) => o.valore === corrente);
    bottoni.forEach((b, i) => {
      b.setAttribute('aria-checked', String(i === scelta));
      b.tabIndex = i === (scelta < 0 ? 0 : scelta) ? 0 : -1;
    });
  }
  aggiorna();
  const box = h('div', { class: `segmenti${inRiga ? ' in-riga' : ''}${compatto ? ' compatto' : ''}${compatto && opzioni.length === 2 ? ' due' : ''}`, role: 'radiogroup', 'aria-label': titolo }, bottoni);
  return { box, set: (v) => { corrente = v; aggiorna(); } };
}

const SCELTE_GENERE = [
  { valore: 'f', etichetta: 'Al femminile' },
  { valore: 'm', etichetta: 'Al maschile' },
];

// Nome e «al femminile / al maschile»: uguali nel benvenuto e per chi ha ritrovato i progressi.
function campiProfilo(errore, stato) {
  let genere = stato.genere ?? null;
  const nome = h('input', {
    type: 'text', id: 'nome', maxlength: '30', autocomplete: 'given-name', autocapitalize: 'words', spellcheck: 'false',
    placeholder: 'Il tuo nome',
  });
  nome.value = stato.nome ?? '';
  const msg = h('p', { class: 'errore', 'data-fuoco': errore }, errore ? 'Scegli come preferisci che l\'app ti parli.' : '');
  const g = gruppoScelta('Come preferisci che l\'app ti parli?', SCELTE_GENERE, genere, (v) => { genere = v; msg.textContent = ''; }, { compatto: true });
  return {
    nodi: [
      h('label', { class: 'campo', for: 'nome' }, 'Come ti chiami? (se vuoi)', nome),
      h('fieldset', { class: 'gruppo' }, h('legend', {}, 'Come preferisci che l\'app ti parli?'), g.box, msg),
    ],
    scritto: () => ({ nome: nome.value, genere }),
    // Salva il profilo; falso se manca ancora la scelta.
    salva() {
      if (!genere) return false;
      profilo = { nome: pulisciNome(nome.value), genere };
      salvaProfilo(safeStorage(), profilo);
      return true;
    },
  };
}

function renderBenvenuto(errore = false, stato = {}) {
  session = null;
  stopAudio();
  schermata(0);
  const campi = campiProfilo(errore, stato);
  // Chi torna con la copia in un file: si sceglie il file qui, senza passare dalle Impostazioni.
  const avviso = h('p', { class: 'muted', role: 'status', id: 'stato-copia' });
  const dica = (t) => { avviso.textContent = t; avviso.className = 'feedback retry'; };
  const file = campoFileCopia(dica, (dati) => {
    const scritto = campi.scritto();
    renderConfermaCopia(dati, { livello: 1, indietro: () => renderBenvenuto(false, scritto), benvenuto: true });
  });
  show(
    h('div', { class: 'stack benvenuto' },
      marchio(72),
      h('h1', {}, corso.titolo),
      avvisoMemoria(),
      h('div', { class: 'intro' },
        h('p', {}, 'Lezioni brevi, un po\' alla volta: ascolti, ripeti e scrivi.'),
        memoriaOk && h('p', { class: 'intro-piccolo' }, sync
          ? 'I progressi si salvano sul telefono e, se vuoi, anche online con un codice personale. Il tuo nome resta sul telefono.'
          : 'I tuoi progressi si salvano sul tuo telefono. Il tuo nome resta solo sul telefono.'),
        h('button', {
          type: 'button', class: 'link-btn',
          onclick: () => { const scritto = campi.scritto(); renderInfo(() => renderBenvenuto(false, scritto), 1); },
        }, 'Come usiamo i dati'),
      ),
      campi.nodi,
      h('button', {
        onclick: () => {
          const scritto = campi.scritto();
          if (!campi.salva()) return renderBenvenuto(true, scritto);
          const nuovo = !haProgressi(progress.get());
          if (nuovo) online?.sospendi(); // chi è nuovo decide prima che parta qualsiasi cosa (chi ha un codice resta com'è)
          inizio = nuovo;
          if (nuovo) renderPartenza();
          else renderHome();
          iniziaOnline(); // solo adesso, dopo «Iniziamo», può partire il salvataggio online
        },
      }, 'Iniziamo'),
      h('div', { class: 'link-riga' },
        // Anche tornando qui con «indietro», quando la risposta sul salvataggio manca ancora.
        online && (online.acceso() || online.daChiedere()) ? h('button', {
          class: 'link-btn',
          onclick: () => {
            const scritto = campi.scritto();
            renderRecupero(null, false, '', { livello: 1, indietro: () => renderBenvenuto(false, scritto), benvenuto: true });
          },
        }, 'Ho già un codice') : null,
        h('button', { class: 'link-btn', onclick: () => file.click() }, 'Ho una copia in un file'),
      ),
      file,
      avviso,
    ),
  );
}

// Ci sono i progressi (ritrovati con il codice o con il file) ma non il profilo: si chiede solo quello.
function renderRitrovato(errore = false, stato = {}) {
  session = null;
  stopAudio();
  schermata(0);
  inizio = false;
  const campi = campiProfilo(errore, stato);
  show(
    h('div', { class: 'stack benvenuto' },
      marchio(72),
      h('h1', { class: 'prompt' }, 'Ho ritrovato i tuoi progressi. Ancora una domanda'),
      campi.nodi,
      h('button', {
        onclick: () => {
          const scritto = campi.scritto();
          if (!campi.salva()) return renderRitrovato(true, scritto);
          renderHome();
          iniziaOnline();
        },
      }, 'Vai alla home'),
    ),
  );
}

// Per chi è nuovo, una volta sola: due risposte uguali, nessuna già scelta.
function renderDomandaOnline() {
  session = null;
  stopAudio();
  // All'inizio si può tornare al punto di partenza (la domanda torna dopo); riaprendo l'app è la prima schermata.
  const livello = inizio ? 2 : 0;
  schermata(livello, inizio ? () => renderPartenza() : null);
  const rispondi = (si) => {
    online.imposta(si).catch(() => {}); // prima la risposta (subito registrata), poi la home
    renderHome();
  };
  show(
    h('h1', {}, 'Vuoi salvare i progressi anche online?'),
    h('div', { class: 'azioni domanda' },
      azione({ ico: 'codice', titolo: 'Sì, con un codice personale', testo: 'Se cambi telefono li ritrovi. Si salvano solo il codice e i progressi.', onclick: () => rispondi(true) }),
      azione({ ico: 'lucchetto', titolo: 'No, solo su questo telefono', testo: 'Puoi cambiare idea quando vuoi, da Impostazioni.', onclick: () => rispondi(false) }),
    ),
    h('button', { class: 'link-btn', onclick: () => renderInfo(renderDomandaOnline, livello + 1) }, 'Come usiamo i dati'),
  );
}

const SCELTE_PARTENZA = [
  { id: PARTENZE.zero, ico: 'ascolto', titolo: 'Da zero', testo: 'Comincio dall\'alfabeto.' },
  { id: PARTENZE.basi, ico: 'allenamento', titolo: 'So le basi', testo: 'So numeri, saluti, essere e avere.' },
  { id: PARTENZE.cavo, ico: 'elenco', titolo: 'Me la cavo', testo: 'Comincio dal passato.' },
];

const numeroLivello = (id) => levels.findIndex((l) => l.id === id) + 1;
const nomeLivello = (id) => `livello ${numeroLivello(id)} · ${levels[numeroLivello(id) - 1].title}`;
const livelloDiPartenza = () => livelloEsistente(levels, progress.get().partenza);

// «Da dove vuoi cominciare?»: dopo il benvenuto, oppure da Impostazioni (con «Indietro»).
function renderPartenza(daImpostazioni = false) {
  session = null;
  stopAudio();
  if (daImpostazioni) schermata(2, () => renderImpostazioni());
  else schermata(1, () => renderBenvenuto(false, { nome: profilo.nome, genere: profilo.genere }));
  const scelta = daImpostazioni ? livelloDiPartenza() : null;
  show(
    h('h1', {}, 'Da dove vuoi cominciare?'),
    h('p', { class: 'muted' }, daImpostazioni
      ? 'Le lezioni fatte e le parole da ripassare restano.'
      : 'Puoi cambiare quando vuoi, da Impostazioni.'),
    h('div', { class: 'azioni partenze' }, SCELTE_PARTENZA.map((o) => {
      const id = livelloEsistente(levels, o.id);
      const attuale = id !== null && id === scelta;
      return azione({
        ico: o.ico, titolo: o.titolo, evidenza: attuale,
        testo: `${o.testo}${attuale ? ' È la tua scelta di adesso.' : ''}`,
        onclick: () => {
          progress.impostaPartenza(id);
          if (!daImpostazioni) return renderHome();
          renderImpostazioni(`Fatto: ora cominci dal ${nomeLivello(id)}.`);
        },
      });
    })),
    daImpostazioni ? h('button', { class: 'secondary', onclick: () => renderImpostazioni() }, 'Indietro') : null,
  );
}

function sezionePartenza() {
  const id = livelloDiPartenza();
  return h('div', { class: 'card', id: 'sez-partenza' },
    h('p', { class: 'gruppo-titolo' }, 'Punto di partenza'),
    h('p', { class: 'muted' }, id ? `Adesso: ${nomeLivello(id)}.` : 'Adesso: dall\'inizio.'),
    h('button', { class: 'secondary', onclick: () => renderPartenza(true) }, 'Cambia punto di partenza'),
  );
}

// Lezione bloccata toccata in «Tutte le lezioni»: si può spostare lì il punto di partenza.
function renderConfermaPartenza(lv) {
  session = null;
  stopAudio();
  const y = window.scrollY;
  schermata(2, () => renderAll(y));
  show(
    h('h1', {}, 'Vuoi cominciare da qui?'),
    h('div', { class: 'card testo-lungo' },
      h('p', {}, `Si aprono il ${nomeLivello(lv.id)} e tutti quelli prima.`),
      h('p', {}, 'Le lezioni fatte e le parole da ripassare restano. Quelle che salti le puoi fare quando vuoi.'),
    ),
    h('button', { onclick: () => { progress.impostaPartenza(lv.id); renderHome(); } }, 'Sì, comincio da qui'),
    h('button', { class: 'secondary', onclick: () => renderAll(y) }, 'No, torna indietro'),
  );
}

// «Indietro» anche in cima, per le pagine lunghe.
function indietroInAlto(onclick) {
  return h('button', { class: 'exit secondary', onclick }, icona('indietro', { size: 22 }), 'Indietro');
}

function renderImpostazioni(messaggio = null, errore = false) {
  if (typeof messaggio !== 'string') messaggio = null;
  session = null;
  stopAudio();
  schermata(1, renderHome);
  const st = safeStorage();
  applicaTesto(document, leggiTesto(st)); // anche all'avvio: lo schema delle scelte compatte dipende dalla grandezza
  const nome = h('input', { type: 'text', id: 'nome', maxlength: '30', autocomplete: 'given-name', autocapitalize: 'words', spellcheck: 'false', placeholder: 'Il tuo nome' });
  nome.value = profilo?.nome ?? '';
  nome.addEventListener('input', () => {
    profilo = { ...profilo, nome: pulisciNome(nome.value) };
    salvaProfilo(st, profilo);
  });
  const gen = gruppoScelta('Come preferisci che l\'app ti parli?', SCELTE_GENERE, profilo?.genere ?? 'f', (v) => {
    profilo = { ...profilo, genere: v };
    salvaProfilo(st, profilo);
  });
  const testo = gruppoScelta('Grandezza del testo', [
    { valore: 'normale', etichetta: 'Normale' }, { valore: 'grande', etichetta: 'Grande' }, { valore: 'enorme', etichetta: 'Molto grande' },
  ], leggiTesto(st), (v) => { salvaTesto(st, v); applicaTesto(document, v); }, { compatto: true });
  const tema = gruppoScelta('Tema', [
    { valore: 'auto', etichetta: 'Auto', aria: 'Automatico' }, { valore: 'chiaro', etichetta: 'Chiaro' }, { valore: 'scuro', etichetta: 'Scuro' },
  ], leggiTema(st), (v) => { salvaTema(st, v); applicaTema(document, v); coloreBarra(v); }, { compatto: true });
  show(
    indietroInAlto(renderHome),
    h('h1', {}, 'Impostazioni'),
    messaggio ? h('div', { class: 'card' }, h('p', { class: errore ? 'feedback retry' : 'feedback ok', 'data-fuoco': true }, messaggio)) : null,
    h('div', { class: 'card' }, h('label', { class: 'campo', for: 'nome' }, 'Il tuo nome', nome)),
    sezionePartenza(),
    h('div', { class: 'card' }, h('p', { class: 'gruppo-titolo' }, 'Come preferisci che l\'app ti parli?'), gen.box),
    h('div', { class: 'card' }, h('p', { class: 'gruppo-titolo' }, 'Grandezza del testo'), testo.box),
    h('div', { class: 'card' }, h('p', { class: 'gruppo-titolo' }, 'Tema'), tema.box),
    sezioneOffline(),
    sezioneOnline(),
    sezioneCopia(),
    h('button', { class: 'secondary', onclick: () => renderInfo() }, icona('info', { size: 26 }), 'Informazioni'),
    h('button', { onclick: renderHome }, 'Indietro'),
  );
}

// «Usare l'app senza internet»: scarica gli audio (solo se lo si chiede) o li cancella.
// Lo scaricamento continua anche uscendo da Impostazioni; tornando si ritrova l'avanzamento.
let scaricamento = null; // { ferma, fatti, totale, mostra }
let esitoScarico = null; // { testo, errore }

const BASE_AUDIO = () => new URL('audio/', document.baseURI).href;

const ESITI_SCARICO = {
  ok: { testo: 'Fatto: gli audio sono sul telefono.' },
  annullato: { testo: 'Fermato. Gli audio già scaricati restano sul telefono.' },
  rete: { testo: 'La connessione si è interrotta. Gli audio già scaricati restano: riprova quando hai internet.', errore: true },
  spazio: { testo: 'Non riesco a salvare altri audio: forse sul telefono non c\'è più spazio. Quelli già scaricati restano.', errore: true },
  incompleto: { testo: 'Qualche audio non è arrivato. Riprova più tardi: quelli già scaricati restano.', errore: true },
};

async function avviaScarico(valori) {
  if (scaricamento) return;
  const stato = { ferma: new AbortController(), fatti: 0, totale: valori.length, mostra: null };
  scaricamento = stato;
  esitoScarico = null;
  stato.mostra?.();
  let esito = 'spazio';
  try {
    const cache = await window.caches.open(CACHE_AUDIO);
    // Anche l'elenco: senza, gli audio non si ritrovano quando manca la rete.
    await cache.put(`${BASE_AUDIO()}index.json`, new Response(JSON.stringify(audioIndex), { headers: { 'Content-Type': 'application/json' } }));
    ({ esito } = await scaricaAudio({
      valori, cache, base: BASE_AUDIO(), segnale: stato.ferma.signal,
      onAvanzamento: (fatti) => { stato.fatti = fatti; stato.aggiorna?.(); },
    }));
  } catch { /* memoria non disponibile: «spazio» */ }
  scaricamento = null;
  esitoScarico = ESITI_SCARICO[esito];
  if (document.getElementById('sez-offline')) annuncia(esito === 'ok' ? 'Scaricamento degli audio finito.' : 'Scaricamento degli audio non completato.');
  document.getElementById('sez-offline')?.disegna();
}

function sezioneOffline() {
  if (!window.caches) return null;
  const corpo = h('div', { class: 'stack' });
  const scheda = h('div', { class: 'card', id: 'sez-offline' },
    h('p', { class: 'gruppo-titolo' }, 'Usare l\'app senza internet'),
    h('p', { class: 'muted' }, 'Gli audio che ascolti restano sul telefono. Qui puoi scaricarne altri prima, per averli anche senza internet. Meglio con il Wi-Fi.'),
    corpo);

  const messaggio = () => (esitoScarico
    ? h('p', { class: esitoScarico.errore ? 'feedback-piccolo retry' : 'feedback-piccolo ok' }, esitoScarico.testo) : null);

  function disegnaAvanzamento(stato) {
    const pieno = h('span', {});
    const testo = h('span', { class: 'barra-testo' });
    const barraEl = h('div', { class: 'barra', role: 'progressbar', 'aria-label': 'Scaricamento degli audio', 'aria-valuemin': '0', 'aria-valuemax': String(stato.totale) }, pieno);
    stato.aggiorna = () => {
      pieno.setAttribute('style', `width:${stato.totale ? Math.round((stato.fatti / stato.totale) * 100) : 0}%`);
      testo.textContent = `${stato.fatti} di ${stato.totale} audio`;
      barraEl.setAttribute('aria-valuenow', String(stato.fatti));
    };
    stato.aggiorna();
    corpo.replaceChildren(h('div', { class: 'barra-wrap' }, barraEl, testo),
      h('button', { class: 'secondary', onclick: () => stato.ferma.abort() }, 'Annulla'));
  }

  scheda.disegna = async () => {
    if (scaricamento) {
      scaricamento.mostra = scheda.disegna;
      return disegnaAvanzamento(scaricamento);
    }
    const tutti = valoriDi(audioIndex);
    if (tutti.length === 0) {
      return corpo.replaceChildren(h('p', { class: 'note' }, 'L\'elenco degli audio non è ancora arrivato. Torna qui quando hai internet.'));
    }
    let cache;
    let tuttiStato;
    try {
      cache = await window.caches.open(CACHE_AUDIO);
      tuttiStato = await statoScaricati(cache, BASE_AUDIO(), tutti);
    } catch {
      return corpo.replaceChildren(h('p', { class: 'note' }, 'Su questo telefono non riesco a salvare gli audio.'));
    }
    const scelta = (titolo, valori, stato, prima, classe = 'secondary') => {
      const completo = stato.presenti === stato.totale;
      const peso = testoPeso(stato.byteMancanti);
      return h('div', { class: 'scarico' },
        h('button', { class: classe, disabled: completo, onclick: () => { avviaScarico(valori); scheda.disegna(); } }, titolo),
        h('p', { class: 'muted' }, `${prima}${completo ? 'già sul telefono' : peso || `${stato.totale - stato.presenti} audio`}`));
    };
    const nodi = [];
    const oggi = progress.lezioneDiOggi(levels);
    if (oggi) {
      const valori = valoriDi(audioIndex, idLivello(oggi.lv));
      if (valori.length) {
        nodi.push(scelta('Scarica gli audio di questo livello', valori, await statoScaricati(cache, BASE_AUDIO(), valori),
          `Livello ${levels.indexOf(oggi.lv) + 1}: `));
      }
    }
    nodi.push(scelta('Scarica tutti gli audio', tutti, tuttiStato, 'Livelli e argomenti: '));
    if (tuttiStato.presenti > 0) {
      nodi.push(h('button', {
        class: 'secondary pericolo',
        onclick: async () => {
          await cancellaScaricati(cache).catch(() => {});
          esitoScarico = { testo: 'Fatto: ho tolto gli audio dal telefono. I progressi restano.' };
          annuncia('Audio cancellati.');
          scheda.disegna();
        },
      }, 'Cancella gli audio scaricati'));
    }
    if (!scaricamento && corpo.isConnected) corpo.replaceChildren(...nodi, ...[messaggio()].filter(Boolean));
  };
  scheda.disegna();
  return scheda;
}

const MSG_VERSIONE_NUOVA = 'I progressi online vengono da una versione più nuova dell\'app: chiudila e riaprila per aggiornarla.';
// Riga in Impostazioni quando l'ultimo tentativo non è andato a buon fine.
function testoNonSalvato(ultimo) {
  if (online.problema() === 'nuovo') return MSG_VERSIONE_NUOVA;
  return ultimo ? 'L\'ultimo salvataggio online non è riuscito: l\'app riprova da sola.' : 'Il salvataggio online non è ancora riuscito: l\'app riprova da sola.';
}

// Salvataggio online: acceso/spento, codice e data dell'ultimo salvataggio, cancellazione della copia.
function sezioneOnline() {
  if (!online) return null;
  const dettagli = h('div', { class: 'stack' });
  const disegna = () => {
    const ultimo = online.ultimo();
    const nodi = [];
    if (online.acceso()) {
      if (online.codiceInImpostazioni()) {
        nodi.push(
          h('h2', {}, 'Cambi telefono?'),
          h('p', {}, 'Il tuo codice personale:'),
          h('p', { class: 'codice codice-piccolo' }, online.codice()),
          h('p', { class: 'muted' }, ultimo ? 'Con questo codice ritrovi i progressi su un altro telefono.' : 'Tienilo da parte: serve per ritrovare i progressi su un altro telefono.'),
          h('p', { class: 'muted', id: 'ultimo-salvataggio' }, `Ultimo salvataggio online: ${ultimo ? dataOra(ultimo) : 'non ancora verificato'}`),
        );
        if (online.problema()) nodi.push(h('p', { class: 'muted', id: 'non-salvato' }, testoNonSalvato(ultimo)));
      } else {
        nodi.push(h('p', { class: 'muted', id: 'ultimo-salvataggio' }, testoNonSalvato(ultimo)));
      }
      nodi.push(h('button', { class: 'secondary', onclick: () => renderRecupero() }, 'Ho già un codice'));
    }
    if (online.codice() && (ultimo || online.confermato())) {
      nodi.push(h('button', { class: 'secondary pericolo', onclick: renderCancellaCopia }, 'Cancella la copia online'));
    }
    dettagli.replaceChildren(...nodi);
  };
  const scelta = gruppoScelta('Salvataggio online', [
    { valore: 'on', etichetta: 'Acceso' }, { valore: 'off', etichetta: 'Spento' },
  ], online.acceso() ? 'on' : 'off', (v) => {
    disegna();
    online.imposta(v === 'on').catch(() => {}).finally(() => { if (dettagli.isConnected) disegna(); });
  }, { compatto: true });
  disegna();
  // Un salvataggio riuscito mentre la pagina è aperta aggiorna la riga della data.
  return h('div', { class: 'card', id: 'sez-online' },
    h('p', { class: 'gruppo-titolo' }, 'Salvataggio online'),
    h('p', { class: 'muted' }, 'Una copia dei progressi (non il nome) viene salvata online con il tuo codice, così li ritrovi su un altro telefono.'),
    scelta.box,
    dettagli,
  );
}

function renderCancellaCopia() {
  session = null;
  stopAudio();
  schermata(2, () => renderImpostazioni());
  const btn = h('button', { class: 'pericolo' }, 'Sì, cancella la copia online');
  const msg = h('p', { class: 'feedback retry', role: 'alert' });
  btn.addEventListener('click', async () => {
    btn.disabled = true;
    msg.textContent = '';
    const ok = await online.elimina();
    if (!btn.isConnected) return; // nel frattempo si è tornati indietro
    if (ok) return renderImpostazioni('Fatto: la copia online è cancellata.');
    btn.disabled = false;
    msg.textContent = 'Per cancellare la copia serve internet. Non è cambiato niente: riprova più tardi.';
  });
  show(
    h('h1', {}, 'Cancellare la copia online?'),
    h('div', { class: 'card testo-lungo' },
      h('p', {}, 'I tuoi progressi restano sul telefono, non li perdi.'),
      h('p', {}, `Il codice ${online.codice()} smette di funzionare: non potrai più usarlo per ritrovare i progressi su un altro telefono.`),
      h('p', {}, 'Il salvataggio online viene spento. Lo puoi riaccendere quando vuoi, con un codice nuovo.'),
      msg,
    ),
    btn,
    h('button', { class: 'secondary', onclick: () => renderImpostazioni() }, 'No, torna indietro'),
  );
}

// Il campo (nascosto) per scegliere il file di una copia: lo controlla e passa i dati buoni.
function campoFileCopia(dica, suDati) {
  const file = h('input', { type: 'file', id: 'file-copia', class: 'nascosto', accept: '.json,application/json', 'aria-label': 'Scegli il file della copia' });
  file.addEventListener('change', async () => {
    const f = file.files?.[0];
    file.value = '';
    if (!f) return;
    if (f.size > MAX_BYTE_COPIA) return dica('Questo file è troppo grande per essere una copia dei tuoi progressi.', true);
    let testo;
    try { testo = await f.text(); } catch { return dica('Non riesco a leggere questo file. Prova con un altro.', true); }
    const r = leggiCopia(testo);
    if (!file.isConnected) return; // nel frattempo si è cambiata schermata
    if (!r.ok) return dica(r.messaggio, true);
    suDati(r.dati);
  });
  return file;
}

// Copia dei progressi in un file, senza server né codice.
function sezioneCopia() {
  const stato = h('p', { class: 'muted', role: 'status', id: 'stato-copia' });
  const dica = (t, errore = false) => { stato.textContent = t; stato.className = errore ? 'feedback retry' : 'muted'; };
  const file = campoFileCopia(dica, (dati) => renderConfermaCopia(dati));
  return h('div', { class: 'card', id: 'sez-copia' },
    h('p', { class: 'gruppo-titolo' }, 'Copia dei progressi'),
    h('p', { class: 'muted' }, 'Un piccolo file con i tuoi progressi (senza nome e senza codice), senza internet. Se cambi telefono o perdi i dati, lo riprendi da qui.'),
    h('button', { class: 'secondary', onclick: () => salvaCopia(dica) }, 'Salva una copia'),
    h('button', { class: 'secondary', onclick: () => file.click() }, 'Riprendi da una copia'),
    file,
    stato,
  );
}

async function salvaCopia(dica) {
  const nomeFile = nomeFileCopia();
  const testo = JSON.stringify(creaCopia(progress.get()));
  try {
    const f = new File([testo], nomeFile, { type: 'application/json' });
    if (navigator.canShare?.({ files: [f] })) {
      await navigator.share({ files: [f], title: 'Copia dei progressi' });
      return dica('Fatto: la copia è pronta.');
    }
  } catch (e) {
    if (e && e.name === 'AbortError') return; // l'utente ha chiuso il foglio di condivisione
    // altro errore: si ripiega sullo scaricamento
  }
  try {
    const url = URL.createObjectURL(new Blob([testo], { type: 'application/json' }));
    const a = h('a', { href: url, download: nomeFile, class: 'nascosto' });
    document.body.append(a);
    a.click();
    a.remove();
    setTimeout(() => URL.revokeObjectURL(url), 10_000);
    dica(`Fatto: il file «${nomeFile}» è stato scaricato. Tienilo da parte.`);
  } catch {
    dica('Non sono riuscita a salvare il file su questo telefono.', true);
  }
}

// «da» = la schermata da cui si è scelto il file: benvenuto oppure (di norma) Impostazioni.
function renderConfermaCopia(dati, da = { livello: 2, indietro: () => renderImpostazioni() }) {
  session = null;
  stopAudio();
  schermata(da.livello, da.indietro);
  show(
    h('h1', {}, 'Riprendere questa copia?'),
    h('div', { class: 'card testo-lungo' },
      h('p', {}, `Nella copia ci sono ${riassuntoCopia(dati)}.`),
      h('p', {}, haProgressi(progress.get()) ? 'Li unisco ai progressi che hai già sul telefono: non perdi niente.' : 'Li metto su questo telefono.'),
    ),
    h('button', {
      onclick: () => {
        // Dal benvenuto: niente va online finché non si risponde alla domanda (chi ha un codice resta com'è).
        if (da.benvenuto) online?.sospendi();
        progress.sostituisci(unisciProgressi(progress.get(), dati));
        if (da.benvenuto) return renderHome(); // chiede nome e genere, poi la home
        schermata(da.livello, renderHome);
        show(
          h('div', { class: 'card' }, h('h1', { class: 'feedback ok' }, 'Fatto: ho ripreso i progressi dalla copia.')),
          h('button', { onclick: renderHome }, 'Vai alla home'),
        );
      },
    }, 'Sì, riprendi'),
    h('button', { class: 'secondary', onclick: () => da.indietro() }, 'No, annulla'),
  );
}

function renderInfo(indietro = null, livello = 2) {
  if (typeof indietro !== 'function') indietro = () => renderImpostazioni();
  session = null;
  stopAudio();
  schermata(livello, indietro);
  const nLez = levels.reduce((n, l) => n + l.lessons.length, 0);
  show(
    indietroInAlto(indietro),
    h('h1', {}, 'Informazioni'),
    h('div', { class: 'card testo-lungo' },
      h('h2', {}, `Che cos'è`),
      h('p', {}, `Lezioni brevi di ${corso.nome}: ascolti, ripeti e scrivi. Ci sono ${levels.length} livelli e ${nLez} lezioni, più gli argomenti e il ripasso.`),
      h('h2', {}, 'I tuoi dati'),
      h('p', {}, 'I progressi stanno sul tuo telefono. Il tuo nome resta solo qui e non viene mai mandato.'),
      sync ? h('p', {}, 'Il salvataggio online è facoltativo. Se è acceso, il codice personale e i progressi vanno a un server di Supabase, in Europa. In Impostazioni lo spegni e cancelli la copia.') : null,
      h('a', { class: 'link-privacy', href: './privacy.html' }, 'Informativa sulla privacy completa'),
      h('h2', {}, 'Senza internet'),
      h('p', {}, 'L\'app funziona anche senza internet. Per avere tutti gli audio, scaricali da Impostazioni.'),
      h('h2', {}, 'La voce'),
      h('p', {}, 'Le parole in inglese sono lette con Piper, un programma libero, con la voce «LJSpeech», di pubblico dominio. Dove l\'audio manca si usa la voce del telefono.'),
      h('h2', {}, 'Può sbagliare'),
      h('p', {}, 'I contenuti sono preparati e controllati in modo automatico: qualche errore è possibile.'),
    ),
    h('button', { onclick: indietro }, 'Indietro'),
  );
}

// Colore della barra del browser quando il tema è scelto a mano.
function coloreBarra(tema) {
  const colore = tema === 'scuro' ? '#0e1a1b' : tema === 'chiaro' ? '#f1f5f0' : null;
  document.querySelectorAll('meta[name="theme-color"]').forEach((m) => {
    if (!m.dataset.auto) m.dataset.auto = m.getAttribute('content');
    m.setAttribute('content', colore ?? m.dataset.auto);
  });
}

// «da» = la schermata da cui si è arrivati: benvenuto oppure (di norma) Impostazioni.
function renderRecupero(messaggio = null, errore = false, valore = '', da = { livello: 2, indietro: () => renderImpostazioni() }) {
  if (typeof messaggio !== 'string') messaggio = null;
  session = null;
  stopAudio();
  schermata(da.livello, da.indietro);
  const input = h('input', {
    type: 'text', id: 'codice', class: 'codice-input', autocapitalize: 'characters', autocorrect: 'off',
    spellcheck: 'false', autocomplete: 'off', enterkeyhint: 'go', 'aria-label': 'Il tuo codice',
  });
  input.value = typeof valore === 'string' ? valore : '';
  const btn = h('button', { type: 'submit' }, 'Recupera i progressi');
  const form = h('form', {
    class: 'stack',
    onsubmit: async (e) => {
      e.preventDefault();
      const nuovo = normalizzaCodice(input.value);
      if (!nuovo) return renderRecupero('Il codice non è giusto: controlla le lettere.', true, input.value, da);
      btn.disabled = true;
      const esito = await online.recupera(nuovo);
      if (!form.isConnected) return; // nel frattempo si è tornati indietro
      if (esito === 'rete') return renderRecupero('Serve internet per recuperare i progressi.', true, input.value, da);
      if (esito === 'nuovo') return renderRecupero(MSG_VERSIONE_NUOVA, true, input.value, da);
      if (esito === 'illeggibile') return renderRecupero('Non riesco a leggere i progressi salvati con questo codice. Non ho cambiato niente.', true, input.value, da);
      if (esito === 'sconosciuto') return renderRecupero('Non trovo questo codice. Controlla di averlo scritto bene.', true, input.value, da);
      // Dal benvenuto la schermata dopo dice già che i progressi sono tornati.
      if (da.benvenuto && haProgressi(progress.get())) return renderHome();
      schermata(da.livello, renderHome);
      show(
        h('div', { class: 'card' }, h('h1', { class: 'feedback ok' }, 'Fatto! Ho ritrovato i tuoi progressi.')),
        h('button', { onclick: renderHome }, 'Vai alla home'),
      );
    },
  }, input, btn);
  show(
    h('h1', {}, 'Ho già un codice'),
    h('div', { class: 'card' },
      h('p', {}, 'Scrivi qui il codice che avevi sul vecchio telefono.'),
      messaggio ? h('p', { class: errore ? 'feedback retry' : 'muted', role: 'alert' }, messaggio) : null,
    ),
    form,
    h('button', { class: 'secondary', onclick: () => da.indietro() }, 'Indietro'),
  );
  input.focus();
}

// Parte il salvataggio online (dopo «Iniziamo», oppure subito per chi ha già un profilo).
function iniziaOnline() {
  if (online) online.avvia().catch(() => {});
}

// «Numeri senza fine»: dopo il livello 2, o per chi è partito più avanti.
function numeriAperti() {
  const lv = levels.find((l) => l.id === 'l2');
  const done = progress.get().completed;
  return !!lv && (progress.oltre(2) || lv.lessons.every((l) => done.includes(l.id)));
}

// Sessione di numeri casuali: non entra nel ripasso e non completa nessuna lezione.
function startNumbers() {
  startLesson({ id: 'numeri', title: 'Numeri senza fine', isPractice: true, items: numberItems(8) });
}

// Allenamento libero: registra le risposte come il ripasso, ma non completa lezioni.
function startTraining() {
  const items = pickPractice(progress.get(), { levels, topics });
  if (items.length === 0) return renderHome();
  const { dictation, slot } = nextMode(lastSlot, audioOk || items.every((it) => player.canPlay(it)));
  lastSlot = slot;
  startLesson({ id: 'allenamento', title: 'Allenamento libero', isTraining: true, dictation, items });
}

function isStandalone() {
  try {
    if (window.navigator.standalone === true) return true;
    return !!window.matchMedia?.('(display-mode: standalone)').matches;
  } catch {
    return false;
  }
}

function lessonRow(lesson, state, unlocked, onclick, onBloccata = null) {
  const st = lessonStatus(lesson, state, unlocked);
  const bloccata = st === 'bloccata';
  return h('button', {
    class: `secondary lesson-btn st-${st}`,
    disabled: bloccata && !onBloccata,
    onclick: bloccata ? onBloccata : onclick,
  }, h('span', {}, lesson.title),
  h('span', { class: `tag tag-${st}` },
    st === 'fatta' ? icona('spunta', { size: 16 }) : bloccata ? icona('lucchetto', { size: 16 }) : null,
    STATUS_LABEL[st]));
}

// Pagina «Argomenti», divisa per gruppi: titolo, quante lezioni e quante fatte. «giu» = posizione a cui tornare.
function renderTopics(giu = 0) {
  session = null;
  stopAudio();
  schermata(1, renderHome);
  const done = progress.get().completed;
  const riga = (t) => {
    const tot = t.lessons.length;
    const fatte = fatteIn(t, done);
    return h('button', { class: 'azione argomento', onclick: () => renderTopic(t, window.scrollY) },
      h('span', { class: 'ico' }, icona(iconaArgomento(t), { size: 28 })),
      h('span', { class: 'testi' },
        h('span', { class: 'titolo' }, t.title),
        h('span', { class: 'sotto' }, `${tot} ${tot === 1 ? 'lezione' : 'lezioni'} · fatto ${fatte} di ${tot}`),
        h('span', { class: 'barra', 'aria-hidden': 'true' }, h('span', { style: `width:${Math.round((fatte / tot) * 100)}%` }))),
      icona('avanti', { size: 22, classe: 'vai' }));
  };
  const gruppi = gruppiDiArgomenti(topics);
  const salta = (id) => {
    const meta = document.getElementById(`gruppo-${id}`);
    meta.focus({ preventScroll: true });
    meta.scrollIntoView({ block: 'start' });
  };
  show(
    indietroInAlto(renderHome),
    h('h1', {}, 'Argomenti'),
    gruppi.length > 1 ? h('nav', { class: 'salti', 'aria-label': 'Vai a un gruppo' },
      gruppi.map((g) => h('button', { class: 'secondary salto', onclick: () => salta(g.id) }, g.title))) : null,
    gruppi.map((g) => h('section', { class: 'gruppo-argomenti', 'aria-labelledby': `gruppo-${g.id}` },
      h('h2', { id: `gruppo-${g.id}`, tabindex: '-1' }, g.title),
      h('div', { class: 'azioni argomenti' }, g.topics.map(riga)))),
    h('button', { onclick: renderHome }, 'Indietro'),
  );
  window.scrollTo(0, giu);
}

function renderTopic(topic, giu = 0) {
  session = null;
  stopAudio();
  schermata(2, () => renderTopics(giu));
  const state = progress.get();
  show(
    h('h1', {}, topic.title),
    h('div', { class: 'elenco' },
      topic.lessons.map((lesson) => lessonRow(lesson, state, true, () => startLesson(lesson, topic, false, giu)))),
    h('button', { onclick: () => renderTopics(giu) }, 'Indietro'),
  );
}

// Senza «giu» (aperta dalla home) si va al livello di adesso; tornando indietro, alla posizione di prima.
function renderAll(giu) {
  session = null;
  stopAudio();
  schermata(1, renderHome);
  const state = progress.get();
  const nodes = [indietroInAlto(renderHome), h('h1', {}, 'Tutte le lezioni')];
  const oggi = giu === undefined ? progress.lezioneDiOggi(levels) : null;
  const attuale = oggi ? levels.indexOf(oggi.lv) : 0; // il primo livello è già in cima
  let sezioneAttuale = null;
  levels.forEach((lv, i) => {
    const qui = attuale > 0 && i === attuale;
    const sezione = h('section', { class: 'livello' },
      h('div', { class: 'livello-testa' },
        h('h2', { 'data-fuoco': qui }, `Livello ${i + 1} — ${lv.title}`),
        barra(fatteIn(lv, state.completed), lv.lessons.length)),
      h('div', { class: 'elenco' },
        lv.lessons.map((lesson) => lessonRow(lesson, state, progress.isLessonUnlocked(lesson.id, levels),
          () => startLesson(lesson, null, true, window.scrollY), () => renderConfermaPartenza(lv)))));
    if (qui) sezioneAttuale = sezione;
    nodes.push(sezione);
  });
  nodes.push(h('button', { onclick: renderHome }, 'Indietro'));
  show(...nodes);
  if (sezioneAttuale) sezioneAttuale.scrollIntoView({ block: 'start' });
  else window.scrollTo(0, giu ?? 0);
}

// Le opzioni sbagliate della scelta multipla vengono solo da parole già viste (vedi distractorPool).
function poolFor(lesson, topic) {
  const group = topic ? topic.lessons : (levels.find((lv) => lv.lessons.includes(lesson))?.lessons ?? [lesson]);
  return distractorPool(lesson, group);
}

function startLesson(lesson, topic = null, fromAll = false, giu = 0) {
  const special = lesson.isReview || lesson.isPractice || lesson.isTraining;
  const opts = special ? { startAt: 'write', dictation: !!lesson.dictation } : { pool: poolFor(lesson, topic) };
  session = { lesson, topic, fromAll, giu, flow: createLessonFlow(lesson, { ...opts, regole: corso.regole }), feedback: null, recorded: false, lastAnswer: '', teoriaLang: 'it' };
  renderLesson();
}

function stopAudio() {
  try { player.stop(); } catch { /* ignora */ }
  try { window.speechSynthesis?.cancel?.(); } catch { /* ignora */ }
}

function leave() {
  stopAudio();
  if (session && session.fromAll) renderAll(session.giu);
  else if (session && session.topic) renderTopic(session.topic, session.giu);
  else renderHome();
}

// La lezione sta un livello sotto la schermata da cui si è aperta.
const livelloLezione = () => (session.topic ? 3 : session.fromAll ? 2 : 1);

// Cosa si perde uscendo: le risposte si registrano solo alla fine (vedi renderDone).
function testoUscita(lesson) {
  if (lesson.isPractice) return ['Vuoi uscire dai numeri?', 'I numeri non si salvano: la prossima volta ne trovi di nuovi. I tuoi progressi restano.'];
  if (lesson.isTraining) return ['Vuoi uscire dall\'allenamento?', 'Se esci, le risposte di questa volta non vengono salvate. I progressi di prima restano.'];
  if (lesson.isReview) return ['Vuoi uscire dal ripasso?', 'Se esci, le risposte di questa volta non vengono salvate: queste parole restano da ripassare.'];
  return ['Vuoi uscire dalla lezione?', 'Se esci, le risposte di questa volta non vengono salvate e la lezione ricomincia dall\'inizio. I progressi di prima restano.'];
}

const confermaAperta = () => document.querySelector('dialog.conferma');
function chiudiConferma() {
  const d = confermaAperta();
  if (!d) return;
  d.close?.(); // restituisce il fuoco a dov'era
  d.remove();
}

// Uscita da una lezione (pulsante «Esci» o tasto indietro): si chiede solo se c'è qualcosa da perdere.
// Restituisce false quando si resta nella lezione.
function chiediUscita() {
  if (!session.toccata) return leave();
  stopAudio();
  const [titolo, testo] = testoUscita(session.lesson);
  const d = h('dialog', { class: 'conferma', 'aria-labelledby': 'conferma-titolo', 'aria-describedby': 'conferma-testo' },
    h('h2', { id: 'conferma-titolo' }, titolo),
    h('p', { id: 'conferma-testo' }, testo),
    h('button', { onclick: chiudiConferma }, 'Continua'),
    h('button', { class: 'secondary', onclick: () => { chiudiConferma(); leave(); } }, 'Esci'),
  );
  d.addEventListener('cancel', (e) => { e.preventDefault(); chiudiConferma(); }); // Esc: si continua
  document.body.append(d);
  if (d.showModal) d.showModal();
  else d.setAttribute('open', '');
  return false;
}

// Tasto indietro durante la lezione; con la domanda già aperta vale «Continua».
function indietroLezione() {
  if (!confermaAperta()) return chiediUscita();
  chiudiConferma();
  return false;
}

function exitButton(c = null) {
  const esci = h('button', { class: 'exit secondary', onclick: chiediUscita }, icona('chiudi', { size: 22 }), 'Esci');
  const n = session?.lesson?.items?.length ?? 0;
  const i = c?.item ? session.lesson.items.indexOf(c.item) : -1;
  if (i < 0 || n < 2 || n > 12) return esci;
  const etichetta = `Parola ${passo(i, n)}`;
  return h('div', { class: 'barra-lezione' }, esci,
    h('div', { class: 'passo', role: 'img', 'aria-label': etichetta },
      h('span', { 'aria-hidden': 'true' }, passo(i, n)),
      h('div', { class: 'punti', 'aria-hidden': 'true' },
        session.lesson.items.map((_, k) => h('span', { class: `punto${k < i ? ' fatto' : k === i ? ' attuale' : ''}` })))));
}

// Un audio che non si riesce a prendere e non è salvato sul telefono: lo si dice, con il rimedio.
async function avvisaAudioMancante(item, valore) {
  const scheda = root.querySelector('.card');
  if (!scheda) return;
  try {
    if (await (await window.caches.open(CACHE_AUDIO)).match(`audio/${chiaveAudio(valore)}`)) return;
  } catch { /* niente cache: si avvisa comunque */ }
  if (!scheda.isConnected) return;
  root.querySelector('.senza-audio')?.remove();
  const perche = navigator.onLine === false
    ? 'Sei senza internet e questo audio non è ancora sul telefono.'
    : 'Questo audio non arriva: forse la connessione è debole.';
  annuncia('Questo audio adesso non si sente.');
  const nota = h('p', { class: 'note senza-audio' },
    `${perche} Quando hai internet puoi scaricare gli audio da Impostazioni → «Usare l'app senza internet».`);
  const pulsante = [...scheda.querySelectorAll('button')].find((b) => b._item?.id === item.id);
  if (pulsante) (pulsante.closest('.ascolto-riga') ?? pulsante).after(nota);
  else scheda.append(nota);
  nota.scrollIntoView?.({ block: 'nearest' });
}

// «nome»: la parola, detta solo al lettore di schermo, quando i pulsanti uguali sono tanti.
function listenBlock(item, label = 'Ascolta', nome = null) {
  if (!player.canPlay(item)) {
    const note = h('p', { class: 'note' }, 'L\'audio non è disponibile su questo telefono');
    note._item = item;
    note._nome = nome;
    return note;
  }
  // aria-disabled e non disabled: mentre l'audio suona il pulsante tiene il fuoco.
  const btn = h('button', {
    class: 'secondary',
    onclick: async () => {
      if (btn.getAttribute('aria-disabled') === 'true') return;
      btn.setAttribute('aria-disabled', 'true');
      await player.play(item);
      btn.removeAttribute('aria-disabled');
    },
  }, icona('ascolto', { size: 26 }), label, nome ? h('span', { class: 'solo-lettori', lang: langCode() }, ` ${nome}`) : null);
  btn._item = item;
  return btn;
}

const hasItalianVoice = () => {
  try { return Array.from(window.speechSynthesis?.getVoices?.() ?? []).some((v) => String(v.lang).toLowerCase().replace('_', '-').startsWith('it')); } catch { return false; }
};

// «Ascolta» per la teoria: inglese con Piper (o voce inglese), italiano solo con una voce italiana.
function teoriaListen(lang) {
  const lesson = session.lesson;
  const t = lesson.teoria;
  if (lang === 'en') {
    const item = { id: `${lesson.id}-teoria`, en: t.en };
    if (!player.canPlay(item)) return null;
    return h('button', { class: 'secondary', onclick: () => { player.play(item).catch(() => {}); } }, icona('ascolto', { size: 26 }), 'Ascolta');
  }
  if (!hasItalianVoice()) return null;
  return h('button', { class: 'secondary', onclick: () => { stopAudio(); speak(itT(t), window, 'it-IT').catch(() => {}); } }, icona('ascolto', { size: 26 }), 'Ascolta');
}

// «So già scriverle»: per chi parte da «Me la cavo», e in tutte le lezioni dal livello 7.
function puoSaltareAScrivere(lesson) {
  if (lesson.isReview || lesson.isPractice || lesson.isTraining || isAscolto(lesson)) return false;
  const daCavo = rango(PARTENZE.cavo);
  return rango(progress.get().partenza) >= daCavo || rango(levels.find((lv) => lv.lessons.includes(lesson))?.id) >= daCavo;
}

// La conferma dell'ultima risposta giusta, legata alla parola: sta sotto, mai sopra la domanda nuova.
function esitoPrima() {
  const u = session.ultima;
  session.ultima = null;
  if (!u) return null;
  const en = h('span', { lang: langCode() }, u.en);
  const testo = u.aiuto ? ['«', en, '»: giusto, con l\'aiuto: la ripassiamo', u.apostrofo ? '. Si scrive con l\'apostrofo.' : null]
    : u.apostrofo ? ['Giusto! Si scrive: ', en] : ['«', en, '»: giusto!'];
  const riga = h('p', { class: 'esito-prima' }, h('span', { 'aria-hidden': 'true' }, '✓ '), testo);
  annuncia(...[...riga.childNodes].slice(1).map((n) => n.cloneNode(true)));
  return riga;
}

function renderTeoria(c) {
  const { flow, lesson } = session;
  const lang = session.teoriaLang;
  const t = c.teoria;
  const text = lang === 'en' ? t.en : itT(t); // «it_m» per chi ha scelto il maschile, come per le parole
  // La teoria in inglese serve a chi ha già un po' di basi: dal livello 4 in poi (e negli argomenti).
  const livello = rango(levels.find((lv) => lv.lessons.includes(lesson))?.id);
  const inInglese = livello === 0 || livello >= 4;
  const slot = h('div', { class: 'stack' });
  const fill = () => {
    const btn = teoriaListen(session.teoriaLang);
    slot.replaceChildren(...(btn ? [btn] : []));
  };
  fill();
  show(
    exitButton(),
    h('div', { class: 'card teoria' },
      h('h1', {}, lesson.title),
      h('div', { class: 'teoria-text', lang: lang === 'en' ? langCode() : null }, paragrafiTeoria(text).map((p) => h('p', {}, p))),
      inInglese && h('button', {
        class: 'secondary',
        'data-chiave': 'lingua',
        onclick: () => { stopAudio(); session.teoriaLang = lang === 'en' ? 'it' : 'en'; ridisegna(renderLesson); },
      }, lang === 'en' ? 'Leggi in italiano' : `Leggi in ${corso.nome}`),
      slot,
    ),
    h('button', { onclick: () => { stopAudio(); flow.advance(); renderLesson(); } }, 'Inizia'),
    puoSaltareAScrivere(lesson)
      ? h('button', { class: 'secondary', onclick: () => { stopAudio(); flow.soloScrittura(); renderLesson(); } }, 'So già scriverle') : null,
  );
  // Voci caricate dopo: il pulsante in italiano compare da solo.
  try {
    const synth = window.speechSynthesis;
    if (lang === 'it' && synth && !hasItalianVoice()) {
      const onv = () => {
        if (!slot.isConnected) { synth.removeEventListener?.('voiceschanged', onv); return; }
        if (hasItalianVoice()) { synth.removeEventListener?.('voiceschanged', onv); fill(); }
      };
      synth.addEventListener?.('voiceschanged', onv);
    }
  } catch { /* ignora */ }
}

// Lezione di solo ascolto (l'alfabeto): un solo schermo con tutte le righe, nessuna risposta, nessuna carta.
function renderAscolto() {
  const { lesson } = session;
  show(
    exitButton(),
    h('h1', {}, 'Ascolta e ripeti'),
    h('p', { class: 'muted' }, 'Tocca «Ascolta» e ripeti ad alta voce, quante volte vuoi.'),
    h('div', { class: 'card ascolto-lista' },
      lesson.items.map((it) => h('div', { class: 'ascolto-riga' },
        h('div', { class: 'ascolto-testo' },
          h('p', { class: 'en', lang: langCode() }, it.en),
          h('p', { class: 'it' }, itT(it))),
        listenBlock(it, 'Ascolta', it.en)))),
    h('button', { onclick: () => { stopAudio(); session.finito = true; renderLesson(); } }, 'Ho finito'),
  );
}

// Una riga del confronto: le parole diverse sono sottolineate, e chi usa il lettore di schermo le sente dette.
function rigaConfronto(etichetta, parole, classe) {
  return h('div', { class: `riga-confronto ${classe}` },
    h('p', { class: 'riga-etichetta' }, etichetta),
    h('p', { class: 'riga-testo', lang: langCode() }, parole.flatMap((w) => [
      w.diversa ? h('mark', { class: 'diversa' }, w.testo, h('span', { class: 'solo-lettori', lang: 'it' }, ' (diversa)')) : w.testo,
      w.dopo,
    ])));
}

// La soluzione: la risposta giusta e, se si era scritto qualcosa, dove sta la differenza.
function soluzione(c) {
  const scritta = session.lastAnswer;
  const x = scritta ? confronto(scritta, c.item.accept ?? [c.item.en]) : null;
  const corretta = x?.corretta ?? c.item.en;
  annuncia('Non ancora. Risposta giusta: ', inglese(corretta));
  const diverse = x && [...x.tue, ...x.giuste].some((w) => w.diversa);
  return [
    x ? h('div', { class: 'confronto' },
      rigaConfronto('Hai scritto:', x.tue, 'tua'),
      rigaConfronto('La risposta è:', x.giuste, 'giusta'),
      diverse ? h('p', { class: 'muted nota-confronto' }, 'Le parole sottolineate sono diverse.') : null)
      : h('p', { class: 'solution' }, 'La risposta è: ', inglese(corretta)),
    forma(corretta) !== forma(c.item.en) && player.canPlay(c.item)
      ? h('p', { class: 'muted' }, 'Nell\'audio senti: ', h('span', { lang: langCode() }, c.item.en)) : null,
  ];
}

function renderLesson() {
  const { flow, lesson } = session;
  const c = flow.current();
  schermata(livelloLezione(), indietroLezione);

  if (isAscolto(lesson)) {
    if (c.step === 'teoria') return renderTeoria(c);
    return session.finito ? renderDone() : renderAscolto();
  }
  if (c.step === 'done') return renderDone();
  if (c.step === 'teoria') return renderTeoria(c);

  if (c.step === 'learn') {
    session.feedback = null;
    return show(
      exitButton(c),
      h('div', { class: 'card' },
        h('h1', { class: 'prompt' }, 'Ascolta e ripeti ad alta voce'),
        h('p', { class: 'en', lang: langCode() }, c.item.en),
        h('p', { class: 'it' }, itT(c.item)),
        listenBlock(c.item),
      ),
      h('button', { onclick: () => { session.toccata = true; clearFeedback(session); flow.advance(); renderLesson(); } }, 'Avanti'),
      esitoPrima(),
    );
  }

  if (c.step === 'choose') {
    const answered = c.picked !== undefined;
    session.feedback = null;
    const ascolto = choiceMode(lesson, player.canPlay(c.item)) === 'ascolto';
    if (answered) annuncia('Non ancora. Risposta giusta: ', inglese(c.item.en));
    show(
      exitButton(c),
      h('div', { class: 'card' },
        h('h1', { class: 'prompt' }, ascolto ? 'Ascolta e scegli' : 'Scegli la risposta giusta'),
        ascolto && !answered ? listenBlock(c.item, 'Ascolta di nuovo') : null,
        !ascolto || answered ? h('p', { class: 'it' }, itT(c.item)) : null,
        h('div', { class: 'stack options' },
          c.options.map((opt) => {
            const right = answered && opt === c.item.en;
            const wrong = answered && opt === c.picked;
            return h('button', {
              class: `secondary option${right ? ' right' : ''}${wrong ? ' wrong' : ''}`,
              lang: langCode(),
              disabled: answered,
              onclick: () => {
                session.toccata = true;
                const ok = flow.choose(opt);
                if (ok) session.feedback = 'ok';
                renderLesson();
              },
            }, right ? h('span', { class: 'mark', 'aria-hidden': 'true' }, '✓ ') : wrong ? h('span', { class: 'mark', 'aria-hidden': 'true' }, '✗ ') : null, opt,
            right || wrong ? h('span', { class: 'solo-lettori', lang: 'it' }, right ? ' (risposta giusta)' : ' (la tua risposta, sbagliata)') : null);
          })),
        answered ? h('p', { class: 'solution' }, 'La risposta giusta è: ', inglese(c.item.en)) : null,
      ),
      answered ? h('button', { onclick: () => { session.toccata = true; clearFeedback(session); flow.advance(); renderLesson(); } }, 'Avanti') : null,
    );
    // Ascolto: la parola parte da sola una volta, quando compare la scelta (non dopo la risposta).
    if (ascolto && !answered) Promise.resolve(player.play(c.item)).catch(() => {});
    return;
  }

  // write
  if (c.showSolution) {
    return show(
      exitButton(c),
      h('div', { class: 'card' },
        c.dictation ? null : h('p', { class: 'it' }, itT(c.item)),
        h('h1', { class: 'feedback retry' }, 'Non ancora.'),
        soluzione(c),
        c.dictation ? h('p', { class: 'it' }, `Significa: ${itT(c.item)}`) : null,
        listenBlock(c.item),
      ),
      h('button', { onclick: () => { session.toccata = true; clearFeedback(session); flow.advance(); renderLesson(); } }, 'Avanti'),
    );
  }

  const input = h('input', {
    type: 'text', id: 'risposta', lang: langCode(), autocapitalize: 'none', autocorrect: 'off',
    spellcheck: 'false', autocomplete: 'off', enterkeyhint: 'done',
    // Il nome del campo viene dalle righe in italiano qui sopra (consegna e frase), non da un testo segnato come inglese.
    'aria-labelledby': c.dictation ? 'consegna' : 'consegna domanda',
  });
  const form = h('form', {
    class: 'stack',
    onsubmit: (e) => {
      e.preventDefault();
      const value = input.value;
      // Casi senza errore: si avvisa senza ridisegnare, così la tastiera resta aperta.
      if (value.trim() === '') {
        avviso.textContent = `Scrivi la risposta, oppure tocca «${aiuto}»`;
        return inVista();
      }
      if (flow.daScrivereAParole(value)) {
        avviso.textContent = `Il numero è giusto. Ora scrivilo a parole, in ${corso.nome}.`;
        return inVista();
      }
      session.lastAnswer = value;
      session.toccata = true;
      const accettate = c.item.accept ?? [c.item.en];
      const apostrofo = senzaApostrofo(value, accettate);
      const ok = flow.submit(value);
      session.feedback = ok ? null : 'retry';
      if (ok) {
        session.ultima = { en: apostrofo ?? confronto(value, accettate).corretta, apostrofo: !!apostrofo, aiuto: !!c.hint };
        session.lastAnswer = ''; // la risposta non deve comparire sulla parola dopo
      }
      renderLesson();
    },
  },
    input,
    h('button', { type: 'submit' }, 'Controlla'),
  );
  // Campo e «Controlla» sempre in vista, anche con lo schermo basso (tastiera aperta).
  const inVista = () => { input.focus({ preventScroll: true }); form.scrollIntoView({ block: 'nearest' }); };
  const sceltaGiusta = session.feedback === 'ok'; // appena scelta la risposta giusta di questa parola
  if (sceltaGiusta) session.feedback = null;
  const aiuto = c.hint ? 'Mostra la risposta' : 'Un aiuto';
  const avviso = h('p', { class: 'feedback-piccolo retry', role: 'alert' });
  const errore = session.feedback === 'retry'
    ? messaggioErrore(tipoErrore(session.lastAnswer, c.item.accept ?? [c.item.en], paroleCorso))
    : null;
  const fb = errore ? h('p', { class: 'feedback retry' }, errore) : null;
  show(
    exitButton(c),
    h('div', { class: 'card' },
      h('h1', { class: 'prompt', id: 'consegna' }, c.dictation ? 'Ascolta e scrivi'
        : sceltaGiusta ? `Scelta giusta! Ora scrivila in ${corso.nome}` : `Scrivi in ${corso.nome}`),
      c.dictation ? null : h('p', { class: 'it', id: 'domanda' }, itT(c.item)),
      (lesson.isReview || c.dictation) ? listenBlock(c.item) : null,
      // La maschera («g_ t_») si vede; a voce si dice quante lettere mancano.
      c.hint ? h('p', { class: 'hint-text' },
        h('span', { 'aria-hidden': 'true' }, 'Aiuto: ', inglese(c.hint)),
        h('span', { class: 'solo-lettori' }, suggerimentoParlato(c.hint))) : null,
      fb,
      avviso,
    ),
    form,
    esitoPrima(),
    h('button', { type: 'button', class: 'secondary', onclick: () => { session.toccata = true; flow.hint(); renderLesson(); } }, aiuto),
  );
  if (errore) annuncia(errore);
  const riprova = session.feedback === 'retry' && session.lastAnswer;
  if (riprova) input.value = session.lastAnswer;
  inVista(); // prima il fuoco, poi la selezione: «select()» da sola dà il fuoco senza scorrere
  if (riprova) input.select();
  // Dettato: la frase parte da sola una volta; sui tentativi successivi c'è il pulsante.
  if (c.dictation && session.feedback !== 'retry' && !c.hint) Promise.resolve(player.play(c.item)).catch(() => {});
}

function renderDone() {
  const { flow, lesson } = session;
  if (!session.recorded) {
    session.recorded = true;
    if (!lesson.isPractice) {
      const today = todayLocal();
      for (const [id, ok] of Object.entries(flow.results())) progress.recordAnswer(id, ok, today, { soloSeDovuta: !!lesson.isTraining });
      if (lesson.isReview) progress.segnaRipasso(today);
      else if (!lesson.isTraining) {
        const mancava = lezioneProposta() !== null;
        progress.completeLesson(lesson.id);
        session.corsoFinito = mancava && lezioneProposta() === null; // era l'ultima
      }
    }
  }
  const byId = new Map(lesson.items.map((it) => [it.id, it]));
  const weak = Object.entries(flow.results()).filter(([, ok]) => ok === false).map(([id]) => byId.get(id)).filter(Boolean);
  session.feedback = null;
  stopAudio();
  schermata(livelloLezione(), leave); // lezione finita: «indietro» torna da dove si è partiti
  const { topic, fromAll, giu } = session;
  const dopo = topic ? prossimaLezione(topic, lesson.id, progress.get().completed) : null;
  // Dopo il primo giro si offre il secondo; dopo il secondo, «per oggi va bene così».
  const giri = lesson.isReview ? ripassiOggi(progress.get(), todayLocal()) : 0;
  const inAttesa = giri === 1 ? reviewItems().length : 0;
  const tipo = lesson.isPractice ? 'numeri' : lesson.isTraining ? 'allenamento' : lesson.isReview ? 'ripasso' : 'lezione';
  show(
    h('div', { class: 'card fine' },
      festa(),
      h('h1', { class: 'prompt' }, `${FRASE_FINE[tipo]} ${bravo(profilo?.genere)}`),
      session.corsoFinito ? [
        h('h2', {}, progress.lezioneDiOggi(levels) ? 'Sei in fondo ai livelli!' : 'Hai finito tutto il corso!'),
        h('p', {}, progress.lezioneDiOggi(levels)
          ? 'Restano gli argomenti, il ripasso e le lezioni che hai saltato, quando vuoi.'
          : 'Hai fatto tutte le lezioni. Restano gli argomenti e il ripasso, quando vuoi.'),
      ] : h('p', { class: 'muted' }, giri >= 2 ? 'Per oggi va bene così.' : 'Puoi fermarti qui o continuare.'),
    ),
    avvisoMemoria(),
    esitoPrima(),
    weak.length > 0 ? h('div', { class: 'card' },
      h('h2', {}, 'Queste le ripassiamo ancora:'),
      h('ul', { class: 'weak' }, weak.map((it) => h('li', {}, h('span', { lang: langCode() }, it.en), itT(it)))),
    ) : null,
    lesson.isPractice ? h('button', { onclick: startNumbers }, 'Altri numeri') : null,
    lesson.isTraining ? h('button', { onclick: startTraining }, 'Ancora') : null,
    fromAll ? h('button', { onclick: () => renderAll(giu) }, 'Torna alle lezioni') : null,
    dopo ? h('button', { onclick: () => startLesson(dopo, topic, false, giu) }, 'Prossima lezione') : null,
    topic ? h('button', { class: dopo ? 'secondary' : '', onclick: () => renderTopic(topic, giu) }, 'Torna all\'argomento') : null,
    h('button', { class: (topic || fromAll || lesson.isPractice || lesson.isTraining) ? 'secondary' : '', onclick: renderHome }, (lesson.isPractice || lesson.isTraining) ? 'Torna all\'inizio' : 'Torna alla home'),
    inAttesa > 0 ? h('button', { class: 'secondary', onclick: startReview }, ripassaAltre(inAttesa, REVIEW_MAX)) : null,
  );
}

function refreshListenBlocks() {
  for (const el of root.querySelectorAll('.note')) {
    if (el._item && player.canPlay(el._item)) el.replaceWith(listenBlock(el._item, 'Ascolta', el._nome));
  }
}

async function main() {
  try {
    ({ corso, levels, topics } = await loadContent());
    document.title = corso.titolo;
    const st = safeStorage();
    coloreBarra(leggiTema(st));
  } catch (err) {
    console.error(err);
    show(h('p', { class: 'error' }, 'Non riesco a caricare le lezioni. Controlla la connessione e riprova.'),
      h('button', { onclick: () => window.riprova() }, 'Riprova'));
    return;
  }
  paroleCorso = vocabolario([...levels, ...topics]);
  // Quando la tastiera del telefono si apre, campo e «Controlla» tornano in vista.
  window.visualViewport?.addEventListener('resize', () => {
    const campo = document.activeElement;
    if (campo?.id === 'risposta') campo.form.scrollIntoView({ block: 'nearest' });
  });
  memoriaOk = provaMemoria();
  progress = createProgress(safeStorage(), corso.chiave_progressi, {
    onChange: () => online?.programma(),
    onErrore: () => { memoriaOk = false; },
  });
  try {
    sync = corso.salvataggio ? createSync({ url: corso.salvataggio.url, chiave: corso.salvataggio.chiave }) : null;
    online = sync ? createOnline({
      sync, storage: safeStorage(), chiave: corso.chiave_progressi,
      leggi: () => progress.get(),
      applica: (x) => progress.sostituisci(x),
      random: (n) => crypto.getRandomValues(new Uint8Array(n)),
      onCambio: () => { if (inHome) ridisegna(renderHome); },
    }) : null;
  } catch { sync = null; online = null; }
  if (online) {
    document.addEventListener('visibilitychange', () => {
      if (document.visibilityState === 'hidden' && online.inAttesa()) online.salvaOra();
      else if (document.visibilityState === 'visible') online.riprova();
    });
  }
  // App lasciata aperta: se al ritorno è un altro giorno, la home si rifà (ripasso, saluto, «per oggi»).
  document.addEventListener('visibilitychange', () => {
    if (document.visibilityState === 'visible' && inHome && todayLocal() !== giornoHome) ridisegna(renderHome);
  });
  // Profilo: chi ha già dei progressi non vede il benvenuto, solo le domande che mancano.
  profilo = leggiProfilo(safeStorage());
  renderHome();
  // Dopo la prima schermata: la copia per l'uso senza internet non ruba banda al primo avvio.
  aggiornamento.avvia();
  // Un utente nuovo (benvenuto) non carica nulla finché non preme «Iniziamo».
  if (profilo || haProgressi(progress.get())) iniziaOnline();
  try { navigator.storage?.persist?.(); } catch { /* ignora */ }
  // L'indice dell'audio arriva dopo: non blocca l'avvio; quando c'è, le note diventano pulsanti.
  loadAudioIndex().then((idx) => {
    Object.assign(audioIndex, idx);
    refreshListenBlocks();
  });
  // Voci caricate in ritardo: «Ascolta» compare subito, senza toccare input né stato.
  whenVoicesReady(window, undefined, corso.lingua).then((ok) => {
    if (!ok) return;
    audioOk = true;
    refreshListenBlocks();
  });
}

main();
