// Prova le altre forme corrette di ogni risposta e stampa quelle rifiutate.
// Le varianti sono fatte qui, in modo meccanico e indipendente da src/lingua.js:
// quelle stampate vanno guardate una per una (alcune sono inglese sbagliato).
// Uso: node scripts/prova-risposte.mjs [tipo]   (tipi: intere, avere, contratte, tempo, got)
import { readFileSync } from 'node:fs';
import { isCorrect } from '../src/lingua.js';

const leggi = (f) => JSON.parse(readFileSync(new URL(`../content/${f}`, import.meta.url), 'utf8'));
const items = [...leggi('levels.json'), ...leggi('topics.json')]
  .flatMap((g) => g.lessons).filter((l) => l.tipo !== 'ascolto').flatMap((l) => l.items);

const intere = (s) => s
  .replace(/\bcan't\b/gi, (m) => `${m.slice(0, 3)}not`).replace(/\bwon't\b/gi, 'will not').replace(/n't\b/g, ' not')
  .replace(/'m\b/g, ' am').replace(/'re\b/g, ' are').replace(/'ve\b/g, ' have').replace(/'ll\b/g, ' will')
  .replace(/\b(let)'s\b/gi, '$1 us')
  .replace(/\b(he|she|it|that|what|where|who|how|there|here)'s(?= (?:got|been)\b)/gi, '$1 has')
  .replace(/\b(he|she|it|that|what|where|who|how|there|here)'s\b/gi, '$1 is')
  .replace(/'d(?= better\b)/g, ' had').replace(/'d\b/g, ' would');

const contratte = (s) => s
  .replace(/\b(I) am\b/g, "$1'm").replace(/\b(you|we|they) are\b/gi, "$1're")
  .replace(/\b(he|she|it|that|what|where|who|how|there|here) is\b/gi, "$1's")
  .replace(/\b(I|you|he|she|it|we|they) will\b/gi, "$1'll").replace(/\b(I|you|he|she|it|we|they) would\b/gi, "$1'd")
  .replace(/\b(I|you|we|they) have(?= (?:got|been)\b)/gi, "$1've")
  .replace(/\b(do|does|did|is|are|was|were|would|should|could|have|has) not\b/gi, "$1n't")
  .replace(/\bcannot\b|\bcan not\b/gi, "can't").replace(/\bwill not\b/gi, "won't");

// Come «intere», ma «'s» e «'d» davanti a un participio diventano «has» e «had».
const avere = (s) => intere(s
  .replace(/\b(he|she|it|that|what|there)'s(?= (?:(?:just|already|never|not) )?(?:\w+ed|gone|left|made|taken|given|said|found|bought|felt|had)\b)/gi, '$1 has')
  .replace(/'d(?= (?:\w+ed|been|got|gone|left|seen|done|had)\b)/g, ' had'));

const TEMPO = /^(.*?) ((?:tomorrow(?: morning| afternoon| evening| night)?|yesterday(?: morning)?|today|tonight|(?:this|next|last) (?:morning|afternoon|evening|night|week|weekend|month|year|summer)|on (?:the weekend|weekends|(?:Mon|Tues|Wednes|Thurs|Fri|Satur|Sun)days?(?: morning| night)?)|every (?:day|morning|night|week|weekend|year)|in the (?:morning|afternoon|evening)|at (?:night|noon|one|two|three|four|five|six|seven|eight|nine|ten|eleven|twelve)|(?:right )?now|later))([.!]?)$/i;
const tempo = (s) => {
  const m = s.match(TEMPO);
  return m && !s.includes('?') ? `${m[2]}, ${m[1]}` : s;
};

const got = (s) => s
  .replace(/^(I|You|We|They) have (?=a |an |two |some )/, "$1've got ")
  .replace(/^(He|She) has (?=a |an |two |some )/, "$1's got ")
  .replace(/^Do (you|we|they) have /, 'Have $1 got ');

const TIPI = { intere, avere, contratte, tempo, got };
const scelti = process.argv[2] ? [process.argv[2]] : Object.keys(TIPI);
let prove = 0;
let rifiutate = 0;
for (const tipo of scelti) {
  for (const it of items) {
    const accepted = it.accept ?? [it.en];
    for (const frase of accepted) {
      const v = TIPI[tipo](frase);
      if (v === frase) continue;
      prove += 1;
      if (isCorrect(v, accepted)) continue;
      rifiutate += 1;
      console.log(`${tipo}\t${it.id}\t${v}`);
    }
  }
}
console.log(`${items.length} elementi, ${prove} varianti, ${rifiutate} rifiutate`);
