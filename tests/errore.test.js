import test from 'node:test';
import assert from 'node:assert/strict';
import { tipoErrore, confronto, vocabolario, messaggioErrore } from '../src/errore.js';

const voc = new Set(['he', 'was', 'my', 'patient', 'i', 'live', 'love', 'went', 'want', 'three', 'good', 'morning', 'she', 'works', 'work', "i'm", 'fine']);
const tipo = (r, acc) => tipoErrore(r, acc, voc);

test('una lettera sbagliata: «lettera»', () => {
  assert.equal(tipo('He was my pacient', ['He was my patient']), 'lettera');
  assert.equal(tipo('threex', ['three']), 'lettera');
  assert.equal(tipo('thre', ['three']), 'lettera');
  assert.equal(tipo('htree', ['three']), 'lettera'); // due lettere scambiate
  assert.equal(tipo('goodmorning', ['good morning']), 'lettera'); // parole attaccate
});

test('se è un\'altra parola vera o è troppo corta, non si dice «quasi»', () => {
  assert.equal(tipo('I went', ['I want']), 'altro');
  assert.equal(tipo('I love', ['I live']), 'altro');
  assert.equal(tipo('She work', ['She works']), 'altro');
  assert.equal(tipo('se', ['he']), 'altro');
  assert.equal(tipo('ciao', ['Hello']), 'altro');
});

test('una parola in meno o in più', () => {
  assert.equal(tipo('He was patient', ['He was my patient']), 'manca');
  assert.equal(tipo('He was my my patient', ['He was my patient']), 'inPiu');
  assert.equal(tipo('was', ['He was my patient']), 'altro'); // troppo diverso
  assert.equal(tipo('patient', ['my patient']), 'manca');
  assert.equal(tipo('', ['three']), 'altro');
});

test('messaggi semplici', () => {
  assert.equal(messaggioErrore('lettera'), 'Quasi! Controlla come è scritto');
  assert.equal(messaggioErrore('manca'), 'Manca una parola');
  assert.equal(messaggioErrore('inPiu'), 'C\'è una parola in più');
  assert.equal(messaggioErrore('altro'), 'Non ancora, riprova');
});

const diverse = (pezzi) => pezzi.filter((p) => p.diversa).map((p) => p.testo);
const testo = (pezzi) => pezzi.map((p) => p.testo + p.dopo).join('').trim();

test('confronto: segna le parole diverse nelle due righe', () => {
  const c = confronto('He was my pacient', ['He was my patient']);
  assert.equal(c.corretta, 'He was my patient');
  assert.equal(testo(c.tue), 'He was my pacient');
  assert.deepEqual(diverse(c.tue), ['pacient']);
  assert.deepEqual(diverse(c.giuste), ['patient']);
});

test('confronto: parola mancante segnata solo nella giusta, parola in più solo nella tua', () => {
  const m = confronto('He was patient', ['He was my patient']);
  assert.deepEqual([diverse(m.tue), diverse(m.giuste)], [[], ['my']]);
  const p = confronto('He was the my patient', ['He was my patient']);
  assert.deepEqual([diverse(p.tue), diverse(p.giuste)], [['the'], []]);
});

test('confronto: sceglie la risposta accettata più vicina', () => {
  const c = confronto('I am fine thanx', ["I'm fine, thanks", 'I am fine, thanks', 'Fine']);
  assert.equal(c.corretta, 'I am fine, thanks');
  assert.deepEqual(diverse(c.giuste), ['thanks']);
});

test('confronto: maiuscole, punteggiatura e trattini non contano; il testo resta com\'è', () => {
  const c = confronto('twenty on', ['Twenty-one!']);
  assert.equal(testo(c.giuste), 'Twenty-one!');
  assert.deepEqual(diverse(c.giuste), ['one!']);
  assert.deepEqual(diverse(c.tue), ['on']);
  const t = confronto('a aple', ['A — apple']);
  assert.equal(testo(t.giuste), 'A — apple');
  assert.deepEqual(diverse(t.giuste), ['apple']);
});

test('vocabolario: le parole di tutte le risposte del corso', () => {
  const v = vocabolario([{ lessons: [{ items: [{ en: 'Twenty-one', accept: ["I'm here"] }, { en: 'Hello!' }] }] }]);
  assert.deepEqual([...v].sort(), ['hello', 'here', "i'm"]);
});
