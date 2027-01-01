// Applica un elenco di correzioni a content/levels.json e content/topics.json.
// È uno strumento per il lavoro seguito da una persona (cambia anche «en»):
// la sessione automatica dei contenuti non lo usa.
//
// Uso: node scripts/applica-correzioni.mjs correzioni.json [cartella del progetto]
//
// Il file è un elenco di { id, azione, valore, motivo }. Azioni:
//   accept+ / accept-     aggiunge o toglie una risposta accettata (id di un elemento)
//   it / it_m             cambia il testo italiano (id di un elemento)
//   en                    cambia la frase inglese; quella vecchia resta accettata (id di un elemento)
//   teoria_it / teoria_en cambia o crea la teoria (id di una lezione)
// Con un solo errore non si scrive niente. Id e ordine non cambiano mai.
import { readFileSync, writeFileSync, realpathSync } from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { validateContent } from '../src/content.js';
import { normalize } from '../src/lingua.js';

const DI_ELEMENTO = new Set(['accept+', 'accept-', 'it', 'it_m', 'en']);
const DI_LEZIONE = new Set(['teoria_it', 'teoria_en']);

// Il formato dei file dei contenuti: 1 spazio e a capo finale.
export const serializza = (dati) => `${JSON.stringify(dati, null, 1)}\n`;

// Riscrive le chiavi dell'oggetto, mettendo «chiave» subito prima di «prima».
function inserisciPrima(oggetto, chiave, valore, prima) {
  if (chiave in oggetto) {
    oggetto[chiave] = valore;
    return;
  }
  const voci = Object.entries(oggetto);
  const posto = voci.findIndex(([k]) => k === prima);
  voci.splice(posto < 0 ? voci.length : posto, 0, [chiave, valore]);
  for (const k of Object.keys(oggetto)) delete oggetto[k];
  Object.assign(oggetto, Object.fromEntries(voci));
}

// Applica una correzione a un elemento o a una lezione; ritorna il problema, se c'è.
function applica(oggetto, azione, valore) {
  if (azione === 'teoria_it' || azione === 'teoria_en') {
    const teoria = oggetto.teoria ?? {};
    teoria[azione.slice('teoria_'.length)] = valore;
    inserisciPrima(oggetto, 'teoria', teoria, 'items');
  } else if (azione === 'it') {
    oggetto.it = valore;
  } else if (azione === 'it_m') {
    inserisciPrima(oggetto, 'it_m', valore, 'it');
  } else if (azione === 'en') {
    const nuova = normalize(valore);
    const altre = (oggetto.accept ?? [oggetto.en]).filter((a) => normalize(a) !== nuova);
    oggetto.en = valore;
    oggetto.accept = [valore, ...altre];
  } else {
    const accept = oggetto.accept ?? [oggetto.en];
    const cercata = normalize(valore);
    const presente = accept.some((a) => normalize(a) === cercata);
    if (azione === 'accept+') {
      if (presente) return `«${valore}» è già accettata`;
      oggetto.accept = [...accept, valore];
    } else {
      if (oggetto.accept === undefined || !presente) return `«${valore}» non è in «accept», niente da togliere`;
      if (cercata === normalize(oggetto.en)) return `«${valore}» è la frase «en»: non si può togliere`;
      oggetto.accept = accept.filter((a) => normalize(a) !== cercata);
    }
  }
  return null;
}

// Lavora su copie: ritorna { levels, topics, errori }.
export function applicaCorrezioni(levels, topics, correzioni) {
  const copia = { levels: structuredClone(levels), topics: structuredClone(topics) };
  const errori = [];
  if (!Array.isArray(correzioni)) return { ...copia, errori: ['Le correzioni devono essere un elenco.'] };

  const lezioni = new Map();
  const elementi = new Map();
  for (const gruppo of [...copia.levels, ...copia.topics]) {
    for (const lezione of gruppo.lessons) {
      lezioni.set(lezione.id, lezione);
      for (const elemento of lezione.items) elementi.set(elemento.id, elemento);
    }
  }

  correzioni.forEach((correzione, i) => {
    const { id, azione, valore } = correzione ?? {};
    const dove = `Correzione ${i + 1} («${id}», ${azione})`;
    const mappa = DI_ELEMENTO.has(azione) ? elementi : DI_LEZIONE.has(azione) ? lezioni : null;
    if (!mappa) errori.push(`${dove}: azione sconosciuta.`);
    else if (!mappa.has(id)) errori.push(`${dove}: id sconosciuto.`);
    else if (typeof valore !== 'string' || valore.trim() === '') errori.push(`${dove}: «valore» mancante o vuoto.`);
    else {
      const problema = applica(mappa.get(id), azione, valore);
      if (problema) errori.push(`${dove}: ${problema}.`);
    }
  });

  if (errori.length === 0) errori.push(...validateContent(copia.levels, copia.topics));
  return { ...copia, errori };
}

function main([fileCorrezioni, radice = fileURLToPath(new URL('..', import.meta.url))]) {
  if (!fileCorrezioni) {
    console.error('Uso: node scripts/applica-correzioni.mjs correzioni.json [cartella del progetto]');
    return 1;
  }
  const leggi = (f) => JSON.parse(readFileSync(f, 'utf8'));
  const file = ['levels', 'topics'].map((nome) => path.join(radice, 'content', `${nome}.json`));
  const correzioni = leggi(fileCorrezioni);
  const { levels, topics, errori } = applicaCorrezioni(leggi(file[0]), leggi(file[1]), correzioni);
  if (errori.length) {
    console.error(`Non ho scritto niente. Errori:\n${errori.join('\n')}`);
    return 1;
  }
  [levels, topics].forEach((dati, i) => {
    const testo = serializza(dati);
    if (testo !== readFileSync(file[i], 'utf8')) writeFileSync(file[i], testo);
  });
  console.log(`Applicate ${correzioni.length} correzioni.`);
  return 0;
}

if (process.argv[1] && realpathSync(process.argv[1]) === fileURLToPath(import.meta.url)) {
  process.exitCode = main(process.argv.slice(2));
}
