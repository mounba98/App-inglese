// Una risposta corretta non deve mai risultare sbagliata; una sbagliata non deve mai passare.
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { isCorrect, senzaApostrofo, tutteLeForme } from '../src/lingua.js';
import { tipoErrore, confronto } from '../src/errore.js';

const leggi = (f) => JSON.parse(readFileSync(new URL(`../content/${f}`, import.meta.url), 'utf8'));
const elementi = new Map([...leggi('levels.json'), ...leggi('topics.json')]
  .flatMap((g) => g.lessons).flatMap((l) => l.items).map((it) => [it.id, it]));
const accettate = (id) => {
  const it = elementi.get(id);
  assert.ok(it, `manca l'elemento ${id}`);
  return it.accept ?? [it.en];
};

test('espressioni di tempo: valgono in fondo e all\'inizio di un\'affermazione', () => {
  const casi = [
    ['casa-03-clean', 'On Saturday I clean the house'],
    ['casa-03-clean', 'On Saturday, I clean the house.'],
    ['l22-04-come-tomorrow', "Tomorrow I'd rather come"],
    ['l22-04-come-tomorrow', 'Tomorrow I would rather come'],
    ['l26-01-call-later', 'Later she might call'],
    ['cura-02-back', "This evening I'll be back"],
    ['telefono-02-text', "Tonight I'll text you"],
    ['lavoro-02-notwork', "Tomorrow I'm not working"],
    ['l26-01-rain', 'Tomorrow maybe it will rain'],
    ['l26-01-rain', 'Maybe tomorrow it will rain'],
    ['orari-02-am', 'At six I wake up in the morning'],
    ['amicizia-03-go-now', 'Now I have to go'],
  ];
  for (const [id, r] of casi) assert.equal(isCorrect(r, accettate(id)), true, `${id}: ${r}`);
  // dall'inizio al fondo
  assert.equal(isCorrect('I have to get up early tomorrow', ['Tomorrow I have to get up early']), true);
  assert.equal(isCorrect('I can start work next week', ['Next week I can start work']), true);
  assert.equal(isCorrect('Sorry, tonight I can\'t come', ["Sorry, I can't come tonight"]), true);
});

test('espressioni di tempo: non si spostano quando non è sicuro', () => {
  const casi = [
    // domande
    ['Tonight are you free?', 'Are you free tonight?'],
    ['Tomorrow what about', 'What about tomorrow'],
    ['On Sunday do you work', 'Do you work on Sunday'],
    // imperativi
    ['Tonight call me', 'Call me tonight'],
    ['Tomorrow see you', 'See you tomorrow'],
    // subordinate e discorso riportato
    ["Tomorrow I'll tell you when he comes", "I'll tell you when he comes tomorrow"],
    ['Tomorrow he said he would come', 'He said he would come tomorrow'],
    ['Yesterday I think she called', 'I think she called yesterday'],
    ['Tonight I stay home if it rains', 'I stay home if it rains tonight'],
    // l'espressione appartiene a un nome o è il predicato
    ['On Monday I canceled the meeting', 'I canceled the meeting on Monday'],
    ["On Friday I can't come to the party", "I can't come to the party on Friday"],
    ['On Monday the meeting is', 'The meeting is on Monday'],
    ["Tomorrow I'm thinking about", "I'm thinking about tomorrow"],
    ['Tomorrow I will wait until', 'I will wait until tomorrow'],
    ['Today is my birthday', 'My birthday is today'],
    // fuori dall'elenco
    ['For ten years I lived here', 'I lived here for ten years'],
  ];
  for (const [r, giusta] of casi) assert.equal(isCorrect(r, [giusta]), false, r);
});

test('forme intere e contratte', () => {
  const casi = [
    ['l21-04-answer', 'If she does not answer, I will send her a message'],
    ['l4-04-i-have-a-dog', 'I have got a dog'],
    ['l8-02-she-called-her-sister', 'She has called her sister'],
    ['l10-03-wont-be-late', 'I will not be late'],
  ];
  for (const [id, r] of casi) {
    assert.equal(isCorrect(r, accettate(id)), true, `${id}: ${r}`);
  }
  assert.equal(isCorrect('If she does not answer, I will send her a message', ["If she doesn't answer, I'll send her a message"]), true);
  assert.equal(isCorrect("She's worked here", ['She has worked here']), true);
  assert.equal(isCorrect('Im not working', ['I am not working']), true);
  assert.equal(senzaApostrofo('Im not working', ['I am not working']), "I'm not working");
});

test('«have got»: possesso, famiglia, salute, aspetto e «I\'ve got to»', () => {
  const casi = [
    ['l4-04-i-have-a-dog', "I've got a dog"],
    ['l4-05-do-you-have-children', 'Have you got any children?'],
    ['l4-05-she-doesnt-have-time', "She hasn't got time"],
    ['famiglia-01-big', "I've got a large family"],
    ['medico-02-no-insurance', 'I have not got health insurance'],
    ['persone-01-smile', "He's got a great smile"],
    ['l13-01-go-now', "I've got to go now"],
    ['l13-01-medicine', 'She has got to take her medicine'],
  ];
  for (const [id, r] of casi) assert.equal(isCorrect(r, accettate(id)), true, `${id}: ${r}`);
});

test('risposte sbagliate: restano sbagliate', () => {
  const sbagliate = {
    'casa-03-clean': ['I clean on Saturday the house', 'I on Saturday clean the house', 'On Saturday clean I the house', 'On Saturday I cleaned the house', 'On Saturday she clean the house', 'On Saturday I clean house', 'Saturday I the house clean'],
    'l22-04-come-tomorrow': ['Tomorrow would I rather come', "Tomorrow I'd rather to come", "I'd tomorrow rather come", "Tomorrow I'd rather came"],
    'l26-01-call-later': ['Later might she call', 'She later call might', 'Later he might call', 'Later she might called'],
    'cura-02-back': ["This evening I'm back", "This evening I'll back", "I'll this evening be back", 'This evening will I be back'],
    'telefono-02-text': ["Tonight I'll text", "Tonight you'll text me", "I'll tonight text you", 'Tonight I texted you'],
    'lavoro-02-notwork': ["Tomorrow I'm not work", 'Tomorrow I not working', "Tomorrow I don't working", "I'm tomorrow not working", "Tomorrow she's not working"],
    'l4-04-i-have-a-dog': ['I got a dog', "I've a got dog", 'I has got a dog', "I've got dog", 'I have gotten a dog'],
    'l4-05-do-you-have-a-dog': ['Do you have got a dog?', 'Have you a got dog?', 'You have got a dog'],
    'l4-05-she-doesnt-have-time': ["She haven't got time", "She doesn't have got time", 'She has got not time'],
    'l13-01-go-now': ["I've got go now", 'Now have I to go', "I've to got go now"],
    'l10-04-yes-i-will': ["Yes, I'll", 'Yes I will to'],
    'l11-04-yes-i-am': ["Yes, I'm"],
    'l15-01-older': ["My sister is older than I'm"],
    'l8-02-she-called-her-sister': ['She is called her sister'],
    'mare-03-ice-cream': ['Why do not we get an ice cream'],
  };
  let n = 0;
  for (const [id, lista] of Object.entries(sbagliate)) {
    for (const r of lista) {
      n += 1;
      assert.equal(isCorrect(r, accettate(id)), false, `${id}: «${r}» non deve passare`);
    }
  }
  assert.ok(n >= 40);
});

test('«have got» non vale dove «have» non è possesso', () => {
  assert.equal(isCorrect("I've got a coffee first", accettate('l17-01-first-coffee')), false);
  assert.equal(isCorrect("We've got a big family dinner", accettate('feste-02-dinner')), false);
  assert.equal(isCorrect("I've got breakfast at eight", ['I have breakfast at eight']), false);
  assert.equal(isCorrect('Can I have got a receipt?', ['Can I have a receipt?', "I've got one"]), false);
});

test('nessuna forma generata storpia «got» o «not»', () => {
  const storte = [...elementi.values()].flatMap((it) => tutteLeForme(it.accept ?? [it.en]))
    .filter((f) => /got (?:not|got|it got)\b|\b(?:not not|has has|have have)\b/i.test(f));
  assert.deepEqual(storte, []);
});

test('la spiegazione dell\'errore guarda anche le altre forme', () => {
  const acc = accettate('casa-03-clean');
  const r = 'On Saturday I cleen the house';
  assert.equal(tipoErrore(r, acc), 'lettera');
  assert.deepEqual(confronto(r, acc).tue.filter((p) => p.diversa).map((p) => p.testo), ['cleen']);
  assert.equal(tipoErrore('On Saturday I clean house', acc), 'manca');
});

test('«please» in più vale nelle richieste, non nelle altre frasi', () => {
  for (const [r, acc] of [
    ['Could I get a coffee to go, please?', 'Could I get a coffee to go?'],
    ["I'd like a coffee please", "I'd like a coffee"],
    ['Can you please help me?', 'Can you help me?'],
    ['I would like a coffee, please', "I'd like a coffee"],
    ['Please open the window', 'Open the window'],
    ['Open the window, please', 'Open the window.'],
  ]) assert.equal(isCorrect(r, [acc]), true, r);
  for (const [r, acc] of [
    ["I'm tired please", "I'm tired"],
    ['Where is the station please', 'She is at the station'],
    ['Please I like coffee', 'I like coffee'],
    ['Can you please', 'Can you help me?'],
    ['Can I please a coffee have', 'Can I have a coffee?'],
    ['Help yourself please', 'Help yourself!'],
    ["I'd like it please", "I'd like it"],
    ['Yes please', 'Yes'],
  ]) assert.equal(isCorrect(r, [acc]), false, r);
});
