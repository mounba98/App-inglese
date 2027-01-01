// Regole della lingua: come si confronta una risposta e come si fa l'aiuto.
// Il corso (content/corso.json) sceglie il gruppo di regole con il campo «regole».
// Oggi esiste solo «latino».

import { numberToWords } from './numbers.js';

// Normalizza una risposta per il confronto: maiuscole, spazi, punteggiatura sparsa e tipo di apostrofo non contano
// (i trattini si pareggiano in forma()).
// I due punti restano solo dentro un orario («4:30»).
export function normalize(s) {
  return String(s)
    .toLowerCase()
    .replace(/[’‘´`ʼ′]/g, "'")
    .replace(/:(?!\d)|(?<!\d):/g, ' ')
    .replace(/[,.!?;"“”«»…()]/g, ' ')
    .replace(/\s+/g, ' ')
    .trim();
}

const soloNumero = (s) => /^\d{1,4}$/.test(s);

// La forma usata per dire se due risposte sono uguali: trattini come spazi («twenty-one» = «twenty one»)
// e, dentro una frase, i numeri in cifre come in lettere («at 8» = «at eight»).
export function forma(s) {
  const parole = normalize(s).replace(/[-–—]/g, ' ').replace(/\s+/g, ' ').trim().split(' ');
  if (parole.length < 2) return parole.join(' ');
  return parole.map((w) => (soloNumero(w) ? numberToWords(Number(w)).replace(/-/g, ' ') : w)).join(' ');
}

// Vero se la risposta è solo il numero in cifre di un elemento che è un numero («21» per «twenty-one»).
// Non basta da sola per dire «giusta»: se le cifre sono già nella domanda, vanno scritte a parole.
export function numeroInCifre(answer, accepted) {
  const a = normalize(answer);
  if (!soloNumero(a)) return false;
  const parole = forma(numberToWords(Number(a)));
  return accepted.some((x) => forma(x) === parole);
}

// Senza apostrofo queste diventano un'altra parola e cambiano la frase: l'apostrofo è obbligatorio.
export const APOSTROFO_OBBLIGATORIO = Object.freeze(['its', 'were', 'well', 'ill', 'wed', 'shed', 'shell', 'hell', 'lets']);
// Con «'s» si perdona solo dopo queste: dopo un nome («the dog's») senza apostrofo è un plurale.
const S_PERDONATA = new Set(['he', 'she', 'that', 'what', 'where', 'who', 'how', 'here', 'there']);

// La parola come si può scrivere dimenticando l'apostrofo; se non si perdona resta com'è.
function apostrofoFacoltativo(w) {
  const i = w.indexOf("'");
  if (i < 0) return w;
  const senza = w.replace(/'/g, '');
  if (APOSTROFO_OBBLIGATORIO.includes(senza)) return w;
  if (w.slice(i) === "'s" && !S_PERDONATA.has(w.slice(0, i))) return w;
  return senza;
}

// ─── Le altre forme corrette di una risposta accettata ───────────────────────
// Si lavora solo sulle risposte accettate, mai su quello che scrive chi studia: così da
// «I've got a dog» vale anche «I have got a dog», ma «Yes, I'm» non diventa «Yes, I am».

const parole = (s) => new Set(s.split(' '));
const PRONOMI = parole('i you he she it we they');
const CON_S = parole('he she it that what where who how here there');
const NON_VERBI = parole('not never just already ever also always');
const ARTICOLI = parole('i you he she it we they a an the my your his her our their');
// Participi passati che non sono anche la forma base.
const PARTICIPI = parole('been got gotten had done gone seen made taken given eaten known found lost left bought brought thought told said heard read met paid sent sold written spoken broken chosen driven ridden forgotten fallen begun swum drunk slept kept felt built sung won');
// Dopo «he's», «she's»… questi vogliono «has» («She's worked here»), non «is».
const SOLO_HAS = parole('got been had felt gone rained snowed worked studied visited bought found taken gotten given prepared owned said left arrived started stayed lived stepped come');
// E davanti a un complemento («She's called her sister») si capisce che è «has».
const COMPLEMENTI = parole('a an the my your his her our their me him us them some that this yes no two tea');
const AGGETTIVI_ED = parole('tired interested married closed canceled delayed bored excited worried scared relaxed pleased surprised red');
const participio = (w) => PARTICIPI.has(w) || /\w{2,}ed$/.test(w);

const NEGATIVI = {
  "don't": ['do not'], "doesn't": ['does not'], "didn't": ['did not'], "isn't": ['is not'], "aren't": ['are not'],
  "wasn't": ['was not'], "weren't": ['were not'], "haven't": ['have not'], "hasn't": ['has not'], "hadn't": ['had not'],
  "wouldn't": ['would not'], "shouldn't": ['should not'], "couldn't": ['could not'], "mustn't": ['must not'],
  "won't": ['will not'], "can't": ['cannot', 'can not'], "needn't": ['need not'],
};

// La parola senza la punteggiatura intorno, minuscola.
const nucleo = (t) => t.toLowerCase().replace(/[’‘´`ʼ′]/g, "'").replace(/^[^a-z0-9]+|[^a-z0-9']+$/g, '');
// Mette «nuovo» al posto della parola, lasciando punteggiatura e iniziale maiuscola.
function sostituisci(token, nuovo) {
  const [, prima, corpo, dopo] = token.match(/^([^\p{L}\p{N}]*)(.*?)([^\p{L}\p{N}'’]*)$/u);
  const testo = /^\p{Lu}/u.test(corpo) ? nuovo[0].toUpperCase() + nuovo.slice(1) : nuovo;
  return prima + testo + dopo;
}

// Il primo «verbo» dopo la posizione i, saltando not, never, just…
function seguente(w, i) {
  let j = i + 1;
  while (j < w.length && NON_VERBI.has(w[j])) j += 1;
  return { verbo: w[j] ?? '', avverbio: j > i + 1 && w[j - 1] !== 'not' };
}

// Le forme intere di una parola contratta; [] se non c'è o se è in dubbio.
function intere(w, i) {
  const p = w[i];
  const ultima = i === w.length - 1;
  if (NEGATIVI[p]) return PRONOMI.has(w[i + 1]) ? [] : NEGATIVI[p]; // «Don't you…?» non è «Do not you»
  const m = p.match(/^([a-z]+)'(m|re|ve|ll|s|d)$/);
  if (!m || ultima) return [];
  const [, chi, coda] = m;
  const con = (v) => [`${chi} ${v}`];
  if (coda === 'm') return con('am');
  if (coda === 're') return con('are');
  if (coda === 've') return con('have');
  if (coda === 'll') return con('will');
  const { verbo, avverbio } = seguente(w, i);
  if (coda === 'd') {
    if (['rather', 'like', 'love', 'prefer', 'be', 'have'].includes(verbo)) return con('would');
    if (verbo === 'better' || participio(verbo)) return con('had');
    return con('would');
  }
  if (chi === 'let') return con('us');
  if (!CON_S.has(chi)) return []; // «my dad's car»
  if (['got', 'been', 'had'].includes(verbo)) return con('has');
  if (AGGETTIVI_ED.has(verbo)) return con('is');
  if (participio(verbo) || SOLO_HAS.has(verbo)) {
    const poi = w[w.indexOf(verbo, i + 1) + 1];
    if (['by', 'of'].includes(poi)) return con('is');
    return avverbio || ['what', 'there'].includes(chi) || SOLO_HAS.has(verbo) || COMPLEMENTI.has(poi) ? con('has') : [];
  }
  if (['what', 'who', 'where', 'how'].includes(chi) && ARTICOLI.has(verbo) && w.slice(i + 2, i + 5).some(participio)) return []; // «What's he done?»
  return con('is');
}

// La contrazione di due parole vicine, oppure null.
function contratta(w, i) {
  const [a, b] = [w[i], w[i + 1]];
  if (b === 'not') {
    const n = Object.keys(NEGATIVI).find((k) => NEGATIVI[k].includes(`${a} not`));
    if (n) return n;
  }
  if (a === 'can' && b === 'not') return "can't";
  if (i + 2 >= w.length) return null; // in fondo alla frase non si contrae («Yes, I am»)
  const pron = PRONOMI.has(a) || CON_S.has(a);
  if (a === 'i' && b === 'am') return "i'm";
  if (['you', 'we', 'they'].includes(a) && b === 'are') return `${a}'re`;
  if (CON_S.has(a) && b === 'is') return `${a}'s`;
  if (!pron) return null;
  if (b === 'will' && PRONOMI.has(a)) return `${a}'ll`;
  if (b === 'would' && PRONOMI.has(a)) return `${a}'d`;
  const { verbo } = seguente(w, i + 1);
  const dopo = SOLO_HAS.has(verbo) || (participio(verbo) && !AGGETTIVI_ED.has(verbo));
  if (b === 'have' && ['i', 'you', 'we', 'they'].includes(a) && dopo) return `${a}'ve`;
  if (b === 'has' && CON_S.has(a) && dopo) return `${a}'s`;
  if (b === 'had' && PRONOMI.has(a) && (dopo || verbo === 'better')) return `${a}'d`;
  return null;
}

// Tutte le combinazioni: «cambi» dice, per la posizione i, le alternative { testo, quante }.
function combina(frase, cambi) {
  const t = frase.trim().split(/\s+/);
  const w = t.map(nucleo);
  let esiti = [{ testo: [], salta: 0 }];
  t.forEach((token, i) => {
    const alt = cambi(w, i, t);
    esiti = esiti.flatMap((e) => {
      if (e.salta) return [{ testo: e.testo, salta: e.salta - 1 }];
      return [{ testo: [...e.testo, token], salta: 0 },
        ...alt.map((x) => ({ testo: [...e.testo, x.testo], salta: x.quante - 1 }))];
    }).slice(0, 64);
  });
  return esiti.map((e) => e.testo.join(' '));
}
const espandi = (frase) => combina(frase, (w, i, t) => intere(w, i).map((v) => ({ testo: sostituisci(t[i], v), quante: 1 })));
const contrai = (frase) => combina(frase, (w, i, t) => {
  // tra le due parole non ci deve essere punteggiatura
  if (i + 1 >= w.length || /[^\p{L}\p{N}'’]$/u.test(t[i])) return [];
  const c = contratta(w, i);
  if (!c) return [];
  const coda = t[i + 1].match(/[^\p{L}\p{N}'’]*$/u)[0];
  return [{ testo: sostituisci(t[i], c === "i'm" ? "I'm" : c.replace(/^i'/, "I'")) + coda, quante: 2 }];
});

// ─── «have got» ───────────────────────────────────────────────────────────────
// Vale solo dove qualcuno ha scritto a mano in «accept» almeno una frase con «have got»
// (possesso, famiglia, malattie, aspetto, «I've got to»): così «have a coffee» resta com'è.
const HA_GOT = /(?:'ve|'s|\bhave|\bhas|\bhaven't|\bhasn't)(?: still| only| also)? got\b|\b(?:have|has) (?:i|you|he|she|we|they|it) got\b/i;
const POSSEDUTO = parole('a an any some the my to no too so enough one two three four five six seven eight nine ten twenty thirty time children kids pets plans luggage bags rooms experience diabetes asthma toothache neck back freezing water plants');
function conGot(frase) {
  const come = (m, nuovo) => (/^\p{Lu}/u.test(m) ? maiuscola(nuovo) : nuovo);
  const fatta = frase
    .replace(/\bdo (i|you|we|they) have\b/gi, (m, chi) => come(m, `have ${chi === 'I' ? 'I' : chi.toLowerCase()} got`))
    .replace(/\bdoes (he|she|it) have\b/gi, (m, chi) => come(m, `has ${chi.toLowerCase()} got`))
    .replace(/\bdon't have\b/gi, (m) => come(m, "haven't got"))
    .replace(/\bdoesn't have\b/gi, (m) => come(m, "hasn't got"));
  if (fatta !== frase) return [fatta];
  // Solo davanti a ciò che si possiede (o a «to»), e non dopo «can», «should»…
  const out = frase.replace(/(?<!\b(?:can|could|may|might|will|would|should|shall|must|did|do|does) )\b(I have|you have|we have|they have|(?<=[\w'] )has) (?=(\w+))/gi, (m, verbo, poi) => (
    POSSEDUTO.has(poi.toLowerCase()) ? `${verbo} got ` : m));
  return out === frase ? [] : [out];
}

// ─── Le espressioni di tempo: in fondo o all'inizio di un'affermazione ────────
const GIORNO = '(?:monday|tuesday|wednesday|thursday|friday|saturday|sunday)';
const PARTE = '(?:morning|afternoon|evening|night)';
const STAGIONE = '(?:summer|winter|spring|fall)';
const MESE = '(?:january|february|march|april|may|june|july|august|september|october|november|december)';
const ORA = '(?:one|two|three|four|five|six|seven|eight|nine|ten|eleven|twelve|\\d{1,2}(?::\\d\\d)?)';
// L'elenco è chiuso: quello che non c'è qui non si sposta.
const TEMPO = [
  'the day after tomorrow', `tomorrow(?: ${PARTE})?`, 'yesterday(?: (?:morning|afternoon|evening))?', 'today', 'tonight', 'last night',
  `this (?:morning|afternoon|evening|week|weekend|month|year|${STAGIONE}|${GIORNO}(?: ${PARTE})?)`,
  'just now', 'last (?:evening|morning)',
  `(?:next|last) (?:week|weekend|month|year|${STAGIONE}|${GIORNO}(?: ${PARTE})?)`,
  `every (?:day|night|morning|afternoon|evening|week|weekend|month|year|weekday|${STAGIONE}|${GIORNO}(?: ${PARTE})?)`,
  `on (?:${GIORNO}(?: ${PARTE}s?)?|${GIORNO}s(?: ${PARTE}s)?|weekends|weekdays|the weekend)`, 'at the weekend',
  `in the (?:morning|afternoon|evening|${STAGIONE})`, `in ${MESE}`,
  `at (?:night|noon|midnight|${ORA}(?: (?:o'clock|thirty|fifteen|forty[- ]five))?)`,
  'right now', 'now', 'later(?: today| tonight)?', '(?:after|before) (?:work|school|breakfast|lunch|dinner)',
];
const SOLO_TEMPO = new RegExp(`^(?:${TEMPO.join('|')})$`);

// Con queste parole davanti l'espressione fa parte di altro («about tomorrow», «It's tonight»).
const LEGA = parole('right about for of since until till by from than like to before after the a an and or not just is are am was were be been week day month year much no');
const NOMI_EVENTO = '(?:meeting|party|appointment|class|lesson|game|match|concert|event|show|test|exam|interview|news)';
const EVENTO = new RegExp(`\\b(?:the|that|this|my|your|our|his|her|their) ${NOMI_EVENTO}$`);
// Più frasi in una: non si sposta niente.
const SUBORDINATA = parole('when if because who whom whose which where what how why while until unless whether though although since but as');
const DIRE = parole('say says said tell tells told ask asks asked think thinks thought know knows knew hear heard hope hopes wish believe guess promise promised');
const FORSE = parole('maybe perhaps');
const SOGGETTI = parole('i you he she it we they there nobody everybody everyone someone');
const DETERMINANTI = parole('my your his her our their the');
const INTERIEZIONI = parole('sorry yes no oh ok okay well');

// Vero se le parole sono un'affermazione semplice: comincia col soggetto, una sola frase.
function affermazione(w) {
  if (w.length < 2) return false;
  const primo = w[0].split("'")[0];
  if (!SOGGETTI.has(primo) && !(DETERMINANTI.has(primo) && w.length > 2)) return false;
  return w.every((p, i) => {
    const base = p.split("'")[0];
    if (SUBORDINATA.has(base)) return false;
    if (base === 'that' && i < w.length - 1) return false;
    if (DIRE.has(p) && w.length - i > 2) return false;
    if (i === 0) return true;
    if (['i', 'he', 'she', 'we', 'they'].includes(base)) return false;
    // «the cake you made»
    return !(base === 'you' && (participio(w[i + 1] ?? '') || ['are', 'were', 'will', 'can', 'have', 'should'].includes(w[i + 1])));
  });
}

const minuscola = (t) => (SOGGETTI.has(nucleo(t).split("'")[0]) || DETERMINANTI.has(nucleo(t))
  ? (/^I\b/.test(t) ? t : t[0].toLowerCase() + t.slice(1)) : t);
const maiuscola = (t) => t[0].toUpperCase() + t.slice(1);

function spostaTempo(frase) {
  if (frase.includes('?')) return [];
  let t = frase.trim().replace(/[.!…]+$/, '').split(/\s+/);
  let prima = [];
  if (t.length > 1 && ((t[0].endsWith(',') && INTERIEZIONI.has(nucleo(t[0]))) || FORSE.has(nucleo(t[0])))) [prima, t] = [t.slice(0, 1), t.slice(1)];
  const forse = prima.length && FORSE.has(nucleo(prima[0]));
  const out = [];
  const tempo = (x) => SOLO_TEMPO.test(x.map(nucleo).join(' '));
  const virgole = (x) => x.slice(0, -1).some((y) => /[,.!;:]$/.test(y));
  const unisci = (...pezzi) => {
    const tutto = pezzi.flat();
    out.push([...prima, ...tutto].join(' '));
  };
  // dal fondo all'inizio (anche due di fila: «tomorrow at eight»)
  for (let i = 2; i < t.length; i++) {
    const coda = t.slice(i);
    const dueTempi = coda.some((_, j) => j && tempo(coda.slice(0, j)) && tempo(coda.slice(j)));
    if (!tempo(coda) && !dueTempi) continue;
    const resto = t.slice(0, i);
    const r = resto.map(nucleo);
    const ultima = r.at(-1);
    const [chi, contratto] = ultima.split("'");
    if (LEGA.has(ultima) || (contratto === 's' && CON_S.has(chi)) || EVENTO.test(r.join(' ')) || virgole(resto)) continue;
    // «tomorrow at eight»: si può portare davanti anche solo «tomorrow»
    if (affermazione(r)) {
      const testa = coda.map((x, j) => (j === 0 ? (prima.length ? x.toLowerCase() : maiuscola(x)) : x));
      unisci(testa, [minuscola(resto[0]), ...resto.slice(1)]);
      // «Tomorrow maybe it will rain»
      if (forse) out.push([maiuscola(coda[0]), ...coda.slice(1), prima[0].toLowerCase(), minuscola(resto[0]), ...resto.slice(1)].join(' '));
      for (let j = 1; j < coda.length; j++) {
        if (tempo(coda.slice(0, j)) && tempo(coda.slice(j))) unisci(testa.slice(0, j), [minuscola(resto[0]), ...resto.slice(1)], coda.slice(j));
      }
    }
  }
  // dall'inizio al fondo
  for (let i = 1; i < t.length - 1; i++) {
    const testa = t.slice(0, i).map((x) => x.replace(/,$/, ''));
    const resto = t.slice(i);
    if (!tempo(testa) || !affermazione(resto.map(nucleo)) || virgole(resto)) continue;
    const coda = testa.map((x, j) => (j === 0 && !new RegExp(`^${GIORNO}|^${MESE}`, 'i').test(x) ? x.toLowerCase() : x));
    unisci([prima.length ? resto[0] : maiuscola(resto[0]), ...resto.slice(1)], coda);
  }
  return out;
}

const intereEContratte = (frase) => [String(frase), ...espandi(String(frase)).flatMap(contrai)];

// Una richiesta resta giusta anche con «please»: «Can I have a coffee, please?», «Please open the window».
// Solo richieste con can/could/would/may, «I'd like» e ordini con i verbi di questo elenco.
const DOMANDA_GENTILE = /^(?:(?:can|could|may) (?:i|we)|(?:can|could|would) you) (?!please\b).+\?$/i;
const VORREI = /^(?:i'd|i would|we'd|we would) like (?!it\b|that\b).+[^?]$/i;
const ORDINE = /^(?:bring|call|close|give|help|open|pass|put|send|show|speak|tell|turn|wait|write) (?!yourself\b|yourselves\b).+[^?]$/i;
function conPlease(frase) {
  const t = frase.replace(/[’`´]/g, "'").trim();
  if (/\bplease\b/i.test(t)) return [];
  const fine = t.match(/[.!?]*$/)[0];
  const corpo = t.slice(0, t.length - fine.length);
  if (ORDINE.test(t)) return [`${corpo}, please${fine}`, `Please ${corpo[0].toLowerCase()}${corpo.slice(1)}${fine}`];
  const out = DOMANDA_GENTILE.test(t) || VORREI.test(t) ? [`${corpo}, please${fine}`] : [];
  if (DOMANDA_GENTILE.test(t) && /^\w+ you /i.test(t)) out.push(t.replace(/^(\w+ you) /i, '$1 please '));
  return out;
}

const giaFatte = new Map();
// La risposta accettata e le altre sue forme corrette (la prima è lei).
export function forme(frase, got = false) {
  const chiave = `${got ? 'got' : ''}|${frase}`;
  let out = giaFatte.get(chiave);
  if (!out) {
    let base = intereEContratte(frase);
    if (got) base = [...base, ...base.flatMap(conGot).flatMap(intereEContratte)];
    base = [...base, ...base.flatMap(spostaTempo)];
    out = [...new Set([...base, ...base.flatMap(conPlease)])];
    giaFatte.set(chiave, out);
  }
  return out;
}
// Le risposte elencate prima, poi tutte le loro altre forme.
export function tutteLeForme(accepted) {
  const got = accepted.some((x) => HA_GOT.test(x));
  return [...new Set([...accepted, ...accepted.flatMap((x) => forme(x, got))])];
}

const uguale = (answer, accepted) => {
  const a = forma(answer);
  return a !== '' && tutteLeForme(accepted).some((x) => forma(x) === a);
};

// La risposta accettata che si è scritta dimenticando l'apostrofo, oppure null.
export function senzaApostrofo(answer, accepted) {
  if (uguale(answer, accepted)) return null;
  const parole = forma(answer).split(' ');
  return tutteLeForme(accepted).find((x) => {
    const giuste = forma(x).split(' ');
    return giuste.length === parole.length
      && giuste.every((g, i) => parole[i] === g || parole[i] === apostrofoFacoltativo(g));
  }) ?? null;
}

export function isCorrect(answer, accepted) {
  return uguale(answer, accepted) || senzaApostrofo(answer, accepted) !== null;
}

// Aiuto: prima lettera di ogni parola, '_' per le altre lettere/cifre;
// spazi, apostrofi, trattini e punteggiatura restano.
export function maskAnswer(text) {
  return String(text).replace(/[\p{L}\p{N}]+(?:['’][\p{L}\p{N}]+)*/gu, (w) => {
    const [first, ...rest] = Array.from(w);
    return first + rest.map((c) => (/[\p{L}\p{N}]/u.test(c) ? '_' : c)).join('');
  });
}

const LATINO = Object.freeze({ normalize, isCorrect, maskAnswer });

const REGOLE = { latino: LATINO };

// Nome sconosciuto o mancante: regole «latino».
export function regoleLingua(nome) {
  return Object.hasOwn(REGOLE, nome) ? REGOLE[nome] : LATINO;
}
