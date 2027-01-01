import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { paragrafiTeoria } from '../src/stato.js';
import { validateContent } from '../src/content.js';

test('un esempio per riga: si va a capo prima delle frasi che cominciano con un esempio', () => {
  assert.deepEqual(paragrafiTeoria('Per lui si usa «was». «He is» diventa «he was». "She was my friend" è «Era mia amica». Una parola nuova: «patient».'), [
    'Per lui si usa «was».',
    '«He is» diventa «he was».',
    '"She was my friend" è «Era mia amica». Una parola nuova: «patient».',
  ]);
});

test('dopo «Esempi:» e tra un esempio e l\'altro si va a capo', () => {
  assert.deepEqual(paragrafiTeoria('Uguali per tutti. Esempi: "I went" è «Sono andata», "I had" è «Ho avuto».'), [
    'Uguali per tutti. Esempi:',
    '"I went" è «Sono andata»,',
    '"I had" è «Ho avuto».',
  ]);
});

test('non si spezza dentro una frase, e gli a capo scritti restano', () => {
  assert.deepEqual(paragrafiTeoria('La domanda «What\'s your name?» e la risposta: «Anna».\nFine.'), [
    'La domanda «What\'s your name?» e la risposta: «Anna».', 'Fine.',
  ]);
});

test('nessuna teoria del corso perde o cambia testo', () => {
  const read = (f) => JSON.parse(readFileSync(new URL(`../content/${f}`, import.meta.url), 'utf8'));
  const pulito = (s) => s.replace(/\s+/g, ' ').trim();
  for (const g of [...read('levels.json'), ...read('topics.json')]) {
    for (const l of g.lessons) {
      for (const t of [l.teoria?.it, l.teoria?.en].filter(Boolean)) {
        assert.equal(pulito(paragrafiTeoria(t).join(' ')), pulito(t), l.id);
      }
    }
  }
});

const corso = (teoria) => [{ id: 'l1', title: 'L', lessons: [{ id: 'l1-01', title: 'x', teoria, items: [{ id: 'l1-01-a', en: 'Hi', it: 'Ciao' }] }] }];

test('teoria «it_m»: facoltativa, non vuota, diversa da «it», al massimo 1500 caratteri', () => {
  const errori = (t) => validateContent(corso({ it: 'Ero stanca', en: 'I was tired', ...t }), []).join('\n');
  assert.equal(errori({}), '');
  assert.equal(errori({ it_m: 'Ero stanco' }), '');
  assert.match(errori({ it_m: ' ' }), /«it_m»/);
  assert.match(errori({ it_m: 'Ero stanca' }), /«it_m»/);
  assert.match(errori({ it_m: 'a'.repeat(1501) }), /«it_m».*1501/);
});
