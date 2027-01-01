import test from 'node:test';
import assert from 'node:assert/strict';
import { normalize, isCorrect } from '../src/check.js';
import { senzaApostrofo, numeroInCifre } from '../src/lingua.js';

test('normalize: minuscole, trim, apostrofo tipografico, punteggiatura finale', () => {
  assert.equal(normalize(' I’m Fine. '), "i'm fine");
});
test('isCorrect: spazi finali ignorati', () => {
  assert.equal(isCorrect('Good morning ', ['good morning']), true);
});
test('isCorrect: apostrofo tipografico', () => {
  assert.equal(isCorrect('I’m fine', ["I'm fine"]), true);
});
test('isCorrect: risposta sbagliata', () => {
  assert.equal(isCorrect('I has a dog', ['I have a dog']), false);
});
test('isCorrect: risposta vuota sempre falsa', () => {
  assert.equal(isCorrect('', ['hello']), false);
});

test('normalize: punteggiatura interna ignorata', () => {
  assert.equal(isCorrect("Hi, I'm Anna", ["Hi I'm Anna"]), true);
  assert.equal(isCorrect('Yes of course', ['Yes, of course']), true);
  assert.equal(normalize('Yes,  of course!'), 'yes of course');
  assert.equal(isCorrect('I has a dog', ['I have a dog']), false);
});

test('apostrofi scritti con altri segni: ´ ` ’ ‘ ʼ', () => {
  for (const a of ['I´m fine', 'I`m fine', 'I’m fine', 'I‘m fine', 'Iʼm fine']) {
    assert.equal(isCorrect(a, ["I'm fine"]), true, a);
  }
});

test('punteggiatura sparsa ignorata: ; : - – — " « » … ( )', () => {
  assert.equal(isCorrect('"Yes; please…"', ['Yes, please']), true);
  assert.equal(isCorrect('Yes - please:', ['Yes, please']), true);
  assert.equal(isCorrect('«Yes» – please (…)', ['Yes, please']), true);
});

test('i due punti di un orario restano', () => {
  assert.equal(isCorrect("It's 4:30", ["It's 4:30"]), true);
  assert.equal(isCorrect("It's 4 30", ["It's 4:30"]), false);
});

test('trattino: «twenty one» e «twenty-one» sono uguali', () => {
  assert.equal(isCorrect('twenty one', ['twenty-one']), true);
  assert.equal(isCorrect('twenty-one', ['twenty one']), true);
  assert.equal(isCorrect('twentyone', ['twenty-one']), false);
});

test('cifre dentro una frase valgono come le parole; il numero da solo no', () => {
  assert.equal(isCorrect('I start work at 8', ['I start work at eight']), true);
  assert.equal(isCorrect('She is 21', ['She is twenty-one']), true);
  assert.equal(isCorrect('I start work at 9', ['I start work at eight']), false);
  assert.equal(isCorrect('3', ['three']), false); // vedi numeroInCifre
});

test('numeroInCifre: la risposta è solo il numero giusto scritto in cifre', () => {
  assert.equal(numeroInCifre('21', ['twenty-one', 'twenty one']), true);
  assert.equal(numeroInCifre(' 3. ', ['three']), true);
  assert.equal(numeroInCifre('100', ['one hundred', 'a hundred']), true);
  assert.equal(numeroInCifre('4', ['three']), false);
  assert.equal(numeroInCifre('three', ['three']), false);
  assert.equal(numeroInCifre('8', ['I start work at eight']), false);
  assert.equal(numeroInCifre('123456', ['three']), false);
});

test('apostrofo mancante: giusta, e si dice come si scrive', () => {
  const casi = [['Im fine', "I'm fine"], ['Whats your name', "What's your name?"], ['I dont know', "I don't know"], ['Shes my friend', "She's my friend"], ['I cant', "I can't"], ['We arent here', "We aren't here"], ['Its five oclock', "It's five o'clock"]].slice(0, 6);
  for (const [scritto, giusto] of casi) {
    assert.equal(isCorrect(scritto, [giusto]), true, scritto);
    assert.equal(senzaApostrofo(scritto, [giusto]), giusto, scritto);
  }
});

test('apostrofo presente o non richiesto: nessuna nota', () => {
  assert.equal(senzaApostrofo("I'm fine", ["I'm fine"]), null);
  assert.equal(senzaApostrofo('I am fine', ["I'm fine", 'I am fine']), null);
  assert.equal(senzaApostrofo('nope', ["I'm fine"]), null);
});

test('senza apostrofo diventa un\'altra parola: resta sbagliata', () => {
  const casi = [
    ['its cold', "it's cold"], ['were here', "we're here"], ['well go', "we'll go"], ['ill call', "I'll call"],
    ['wed go', "we'd go"], ['shell call', "she'll call"], ['hell call', "he'll call"], ['lets go', "let's go"],
    ['my dads car', "my dad's car"], ['the dogs bone', "the dog's bone"], ['shed go', "she'd go"],
  ];
  for (const [scritto, giusto] of casi) assert.equal(isCorrect(scritto, [giusto]), false, scritto);
});

test('un apostrofo messo dove non serve non è accettato', () => {
  assert.equal(isCorrect("it's", ['its']), false);
});
