import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { validateContent, validateCorso, loadContent, CORSO_DEFAULT, GRUPPI, gruppiDiArgomenti } from '../src/content.js';

const item = (id, extra = {}) => ({ id, en: 'A — apple', it: 'si legge «ei»', ...extra });
const lesson = (id, items) => ({ id, title: 'Lezione', items });
const level = (id, lessons) => ({ id, title: 'Livello', lessons });
const ok = () => [level('l1', [lesson('l1-01', [item('l1-01-a'), item('l1-01-b')])])];
const joined = (errs) => errs.join('\n');

test('contenuto valido: nessun errore', () => {
  assert.deepEqual(validateContent(ok(), []), []);
});

test('meno di 6 livelli non è un errore', () => {
  assert.deepEqual(validateContent(ok(), []), []);
});

test('id duplicati tra elementi', () => {
  const l = ok();
  l[0].lessons[0].items.push(item('l1-01-a'));
  const errs = validateContent(l, []);
  assert.ok(errs.length > 0);
  assert.match(joined(errs), /l1-01-a/);
});

test('id duplicato tra livelli e argomenti', () => {
  const topics = [{ id: 'l1-01-a', title: 'Casa', lessons: [lesson('casa-01', [item('casa-01-a')])] }];
  assert.match(joined(validateContent(ok(), topics)), /l1-01-a/);
});

test('id non valido (formato)', () => {
  const l = ok();
  l[0].lessons[0].items[0].id = '__proto__';
  assert.match(joined(validateContent(l, [])), /__proto__/);
  const l2 = ok();
  l2[0].lessons[0].items[0].id = 'Maiuscola';
  assert.match(joined(validateContent(l2, [])), /Maiuscola/);
});

test('en o it vuoti', () => {
  const l = ok();
  l[0].lessons[0].items[0].en = '  ';
  l[0].lessons[0].items[1].it = '';
  const s = joined(validateContent(l, []));
  assert.match(s, /l1-01-a/);
  assert.match(s, /l1-01-b/);
});

test('lezione con più di 10 elementi', () => {
  const items = Array.from({ length: 11 }, (_, i) => item(`l1-01-${i}`));
  assert.match(joined(validateContent([level('l1', [lesson('l1-01', items)])], [])), /l1-01/);
});

test('lezione con 10 elementi va bene', () => {
  const items = Array.from({ length: 10 }, (_, i) => item(`l1-01-${i}`));
  assert.deepEqual(validateContent([level('l1', [lesson('l1-01', items)])], []), []);
});

const withTeoria = (t) => {
  const l = ok();
  l[0].lessons[0].teoria = t;
  return l;
};

test('teoria valida: nessun errore', () => {
  assert.deepEqual(validateContent(withTeoria({ it: 'Spiegazione', en: 'Explanation' }), []), []);
});

test('teoria al massimo 1500 caratteri va bene', () => {
  assert.deepEqual(validateContent(withTeoria({ it: 'a'.repeat(1500), en: 'b'.repeat(1500) }), []), []);
});

test('teoria troppo lunga', () => {
  assert.match(joined(validateContent(withTeoria({ it: 'a'.repeat(1501), en: 'ok' }), [])), /teoria «it».*1501/);
  assert.match(joined(validateContent(withTeoria({ it: 'ok', en: 'b'.repeat(1501) }), [])), /teoria «en».*1501/);
});

test('teoria con «it» o «en» vuoti o mancanti', () => {
  assert.match(joined(validateContent(withTeoria({ it: '  ', en: 'ok' }), [])), /teoria «it» è vuota/);
  assert.match(joined(validateContent(withTeoria({ it: 'ok' }), [])), /teoria «en» è vuota/);
  assert.match(joined(validateContent(withTeoria({ it: 5, en: 'ok' }), [])), /teoria «it» è vuota/);
});

test('teoria che non è un oggetto', () => {
  for (const t of ['testo', 3, null, ['a']]) {
    assert.match(joined(validateContent(withTeoria(t), [])), /«teoria» deve essere un oggetto/);
  }
});

test('lezione senza elementi', () => {
  assert.match(joined(validateContent([level('l1', [lesson('l1-01', [])])], [])), /l1-01/);
});

test('livello senza lezioni', () => {
  assert.match(joined(validateContent([level('l1', [])], [])), /l1/);
});

test('titoli vuoti', () => {
  const l = ok();
  l[0].title = '';
  l[0].lessons[0].title = ' ';
  const topics = [{ id: 'casa', title: '', lessons: [lesson('casa-01', [item('casa-01-a')])] }];
  const s = joined(validateContent(l, topics));
  assert.match(s, /l1\b/);
  assert.match(s, /l1-01/);
  assert.match(s, /casa\b/);
});

test('livelli non in ordine l1, l2, …', () => {
  const mk = (id) => level(id, [lesson(`${id}-01`, [item(`${id}-01-a`)])]);
  assert.match(joined(validateContent([mk('l2'), mk('l1')], [])), /l2/);
  assert.match(joined(validateContent([mk('l1'), mk('l3')], [])), /l3/);
  assert.match(joined(validateContent([mk('x1')], [])), /x1/);
});

test('più di 6 livelli consecutivi sono validi', () => {
  const mk = (n) => level(`l${n}`, [lesson(`l${n}-01`, [item(`l${n}-01-a`)])]);
  const lv = Array.from({ length: 8 }, (_, i) => mk(i + 1));
  assert.deepEqual(validateContent(lv, []), []);
});

test('accept: deve essere array non vuoto di stringhe non vuote', () => {
  for (const bad of [[], 'x', [''], [1], ['ok', ' ']]) {
    const l = ok();
    l[0].lessons[0].items[0].accept = bad;
    assert.match(joined(validateContent(l, [])), /l1-01-a/, JSON.stringify(bad));
  }
  const l = ok();
  l[0].lessons[0].items[0].accept = ['apple', 'a apple'];
  assert.deepEqual(validateContent(l, []), []);
});

test('struttura non valida non lancia eccezioni', () => {
  assert.ok(validateContent(null, null).length > 0);
  assert.ok(validateContent([null], []).length > 0);
  assert.ok(validateContent([{ id: 'l1', title: 'x', lessons: [null] }], []).length > 0);
});

test('file reali validi', () => {
  const levels = JSON.parse(readFileSync(new URL('../content/levels.json', import.meta.url), 'utf8'));
  const topics = JSON.parse(readFileSync(new URL('../content/topics.json', import.meta.url), 'utf8'));
  assert.deepEqual(validateContent(levels, topics), []);
  assert.ok(levels.length >= 2);
  const lessonsOf = (i) => levels[i].lessons;
  assert.equal(lessonsOf(0).length, 1); // l1: una sola lezione, da ascoltare
  assert.equal(lessonsOf(0)[0].tipo, 'ascolto');
  assert.equal(lessonsOf(0)[0].items.length, 26);
});

const resp = (data, okFlag = true) => ({ ok: okFlag, status: okFlag ? 200 : 404, json: async () => data });

test('loadContent carica e imposta accept di default', async () => {
  const calls = [];
  const fetchFn = async (url) => {
    calls.push(url);
    return resp(url === 'content/levels.json' ? ok() : []);
  };
  const { levels, topics } = await loadContent(fetchFn);
  assert.deepEqual(calls.sort(), ['content/corso.json', 'content/levels.json', 'content/topics.json']);
  assert.deepEqual(levels[0].lessons[0].items[0].accept, ['A — apple']);
  assert.deepEqual(topics, []);
});

test('loadContent non muta i dati ricevuti e mantiene accept esplicito', async () => {
  const src = ok();
  src[0].lessons[0].items[1].accept = ['apple'];
  const fetchFn = async (url) => resp(url === 'content/levels.json' ? src : []);
  const { levels } = await loadContent(fetchFn);
  assert.equal(src[0].lessons[0].items[0].accept, undefined);
  assert.deepEqual(levels[0].lessons[0].items[1].accept, ['apple']);
});

test('loadContent: risposta non ok → Error in italiano', async () => {
  const fetchFn = async (url) => resp([], url !== 'content/topics.json');
  await assert.rejects(loadContent(fetchFn), (e) => e instanceof Error && /topics\.json/.test(e.message));
});

test('loadContent: contenuto non valido → Error con gli errori', async () => {
  const bad = [level('l1', [lesson('l1-01', [])])];
  const fetchFn = async (url) => resp(url === 'content/levels.json' ? bad : []);
  await assert.rejects(loadContent(fetchFn), (e) => e instanceof Error && /l1-01/.test(e.message));
});

test('«uguale» facoltativo: accetta un booleano, rifiuta altro', () => {
  const withUguale = (v) => [level('l1', [lesson('l1-01', [item('l1-01-a', { uguale: v })])])];
  assert.deepEqual(validateContent(withUguale(true), []), []);
  assert.deepEqual(validateContent(withUguale(false), []), []);
  assert.match(joined(validateContent(withUguale('sì'), [])), /uguale/);
  assert.match(joined(validateContent(withUguale(1), [])), /uguale/);
});

const corsoOk = () => ({ lingua: 'en-US', nome: 'inglese', titolo: "Imparo l'inglese", voce_piper: 'en_US-ljspeech-high', regole: 'latino' });

test('validateCorso: il corso di inglese è valido, chiave_progressi è facoltativa', () => {
  assert.deepEqual(validateCorso(corsoOk()), []);
  assert.deepEqual(validateCorso({ ...corsoOk(), chiave_progressi: 'giapponese-v1' }), []);
});

test('validateCorso: rifiuta campi mancanti, vuoti o di tipo sbagliato', () => {
  assert.notEqual(validateCorso([]).length, 0);
  assert.notEqual(validateCorso(null).length, 0);
  for (const campo of ['lingua', 'nome', 'titolo', 'voce_piper', 'regole']) {
    const senza = corsoOk();
    delete senza[campo];
    assert.match(validateCorso(senza).join('\n'), new RegExp(campo), `manca ${campo}`);
    assert.match(validateCorso({ ...corsoOk(), [campo]: ' ' }).join('\n'), new RegExp(campo));
  }
  assert.match(validateCorso({ ...corsoOk(), chiave_progressi: '' }).join('\n'), /chiave_progressi/);
  assert.match(validateCorso({ ...corsoOk(), chiave_progressi: 5 }).join('\n'), /chiave_progressi/);
});

test('il file reale content/corso.json è valido e uguale ai valori di default', () => {
  const corso = JSON.parse(readFileSync(new URL('../content/corso.json', import.meta.url), 'utf8'));
  assert.deepEqual(validateCorso(corso), []);
  assert.deepEqual(corso, { lingua: 'en-US', nome: 'inglese', titolo: "Imparo l'inglese", voce_piper: 'en_US-ljspeech-high', regole: 'latino', salvataggio: { url: 'https://cpmblyunqzezamrjtlib.supabase.co', chiave: 'sb_publishable_OjjvRapr-AkTzfJQfjQC9w_v6AYVysd' } });
  assert.equal(corso.chiave_progressi, undefined);
  assert.equal(readFileSync(new URL('../content/corso.json', import.meta.url), 'utf8'), JSON.stringify(corso, null, 1) + '\n');
});

test('loadContent restituisce anche il corso, con chiave dei progressi di default', async () => {
  const fetchFn = async (url) => resp(url === 'content/levels.json' ? ok() : url === 'content/corso.json' ? corsoOk() : []);
  const { corso } = await loadContent(fetchFn);
  assert.deepEqual(corso, { ...corsoOk(), chiave_progressi: 'inglese-v1' });
});

test('loadContent: chiave_progressi del corso viene rispettata', async () => {
  const fetchFn = async (url) => resp(url === 'content/levels.json' ? ok() : url === 'content/corso.json' ? { ...corsoOk(), chiave_progressi: 'giapponese-v1' } : []);
  const { corso } = await loadContent(fetchFn);
  assert.equal(corso.chiave_progressi, 'giapponese-v1');
});

test('loadContent: se corso.json non si carica si usano i valori di inglese', async () => {
  const fetchFn = async (url) => (url === 'content/corso.json' ? resp(null, false) : resp(url === 'content/levels.json' ? ok() : []));
  const { corso, levels } = await loadContent(fetchFn);
  assert.deepEqual(corso, CORSO_DEFAULT);
  assert.equal(corso.nome, 'inglese');
  assert.equal(corso.chiave_progressi, 'inglese-v1');
  assert.equal(levels.length, 1);
  const lancia = async (url) => { if (url === 'content/corso.json') throw new Error('offline'); return resp(url === 'content/levels.json' ? ok() : []); };
  assert.deepEqual((await loadContent(lancia)).corso, CORSO_DEFAULT);
});

test('loadContent: corso.json non valido → valori di inglese', async () => {
  const fetchFn = async (url) => resp(url === 'content/levels.json' ? ok() : url === 'content/corso.json' ? { nome: 3 } : []);
  assert.deepEqual((await loadContent(fetchFn)).corso, CORSO_DEFAULT);
});

test('scelta: "ascolto" è valida, altri valori no', () => {
  const mk = (v) => { const l = structuredClone(withTeoria({ it: 'ok', en: 'ok' })); l[0].lessons[0].scelta = v; return l; };
  assert.equal(validateContent(mk('ascolto'), []).length, 0);
  assert.match(joined(validateContent(mk('lettura'), [])), /«scelta» può essere solo "ascolto"/);
});

test('tipo: "ascolto" è valido, altri valori no', () => {
  const mk = (v) => { const l = structuredClone(withTeoria({ it: 'ok', en: 'ok' })); l[0].lessons[0].tipo = v; return l; };
  assert.equal(validateContent(mk('ascolto'), []).length, 0);
  assert.match(joined(validateContent(mk('lettura'), [])), /«tipo» può essere solo "ascolto"/);
});

test('tipo "ascolto": fino a 30 elementi, le altre lezioni restano a 10', () => {
  const mk = (n, tipo) => {
    const items = Array.from({ length: n }, (_, i) => item(`l1-01-x${i}`));
    return [level('l1', [{ ...lesson('l1-01', items), ...(tipo ? { tipo } : {}) }])];
  };
  assert.deepEqual(validateContent(mk(26, 'ascolto'), []), []);
  assert.deepEqual(validateContent(mk(30, 'ascolto'), []), []);
  assert.match(joined(validateContent(mk(31, 'ascolto'), [])), /ha 31 elementi, il massimo è 30/);
  assert.match(joined(validateContent(mk(11), [])), /ha 11 elementi, il massimo è 10/);
});

test('validateCorso: «salvataggio» è facoltativo, ma se c\'è vuole url https e chiave', () => {
  const sv = { url: 'https://x.supabase.co', chiave: 'k' };
  assert.deepEqual(validateCorso({ ...corsoOk(), salvataggio: sv }), []);
  for (const bad of [5, [], null, {}, { url: 'https://x.co' }, { chiave: 'k' }, { url: ' ', chiave: 'k' }, { url: 'https://x.co', chiave: '' }, { url: 'http://x.co', chiave: 'k' }, { url: 'x.co', chiave: 'k' }]) {
    assert.match(validateCorso({ ...corsoOk(), salvataggio: bad }).join('\n'), /salvataggio/, JSON.stringify(bad));
  }
});

test('loadContent: il corso mantiene «salvataggio»; senza, la funzione è spenta', async () => {
  const sv = { url: 'https://x.supabase.co', chiave: 'k' };
  const con = async (url) => resp(url === 'content/levels.json' ? ok() : url === 'content/corso.json' ? { ...corsoOk(), salvataggio: sv } : []);
  assert.deepEqual((await loadContent(con)).corso.salvataggio, sv);
  const senza = async (url) => resp(url === 'content/levels.json' ? ok() : url === 'content/corso.json' ? corsoOk() : []);
  assert.equal((await loadContent(senza)).corso.salvataggio, undefined);
});

test('«it_m»: facoltativo; se c\'è deve essere un testo non vuoto e diverso da «it»', () => {
  const con = (extra) => { const l = ok(); Object.assign(l[0].lessons[0].items[0], extra); return validateContent(l, []); };
  assert.deepEqual(con({ it_m: 'si legge «ai»' }), []);
  assert.match(joined(con({ it_m: '' })), /it_m/);
  assert.match(joined(con({ it_m: '   ' })), /it_m/);
  assert.match(joined(con({ it_m: 5 })), /it_m/);
  assert.match(joined(con({ it_m: 'si legge «ei»' })), /it_m.*diverso/);
});

test('argomenti: «gruppo» è facoltativo, ma se c’è deve essere uno di quelli previsti', () => {
  const tema = (gruppo) => [{ id: 'x', title: 'X', ...(gruppo === undefined ? {} : { gruppo }), lessons: [{ id: 'x-01', title: 'Uno', items: [{ id: 'x-01-a', en: 'a', it: 'b' }] }] }];
  assert.deepEqual(validateContent([], tema(undefined)), []);
  for (const g of GRUPPI) assert.deepEqual(validateContent([], tema(g.id)), [], g.id);
  for (const g of ['boh', '', 'Casa', null, 3]) assert.match(validateContent([], tema(g)).join(), /gruppo/, String(g));
});

test('gruppiDiArgomenti: ordine dei gruppi, ordine degli argomenti invariato, «Altri argomenti» in fondo', () => {
  const topics = [{ id: 'a', gruppo: 'viaggi' }, { id: 'b' }, { id: 'c', gruppo: 'casa' }, { id: 'd', gruppo: 'viaggi' }];
  const out = gruppiDiArgomenti(topics);
  assert.deepEqual(out.map((g) => [g.title, g.topics.map((t) => t.id)]), [
    ['Casa e famiglia', ['c']], ['In giro e in viaggio', ['a', 'd']], ['Altri argomenti', ['b']],
  ]);
  assert.deepEqual(GRUPPI.map((g) => g.title), ['Casa e famiglia', 'Mangiare', 'Salute e aiuto', 'Persone e tempo libero', 'Lavoro e studio', 'In giro e in viaggio', 'Negozi e servizi', 'Ogni giorno']);
});
