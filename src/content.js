// Formato dei contenuti e validatore. Gli id degli elementi sono anche gli id delle carte
// di ripetizione: devono essere unici in tutto il corso.
const MAX_ITEMS = 10;
const MAX_ITEMS_ASCOLTO = 30; // lezioni di solo ascolto (l'alfabeto)
const MAX_TEORIA = 1500;
const ID_RE = /^[a-z0-9-]+$/;

// Gruppi della pagina «Argomenti», in quest'ordine. L'elenco è chiuso: un valore nuovo si aggiunge qui.
export const GRUPPI = Object.freeze([
  { id: 'casa', title: 'Casa e famiglia' },
  { id: 'cibo', title: 'Mangiare' },
  { id: 'salute', title: 'Salute e aiuto' },
  { id: 'persone', title: 'Persone e tempo libero' },
  { id: 'lavoro', title: 'Lavoro e studio' },
  { id: 'viaggi', title: 'In giro e in viaggio' },
  { id: 'servizi', title: 'Negozi e servizi' },
  { id: 'ogni-giorno', title: 'Ogni giorno' },
]);
const ID_GRUPPI = new Set(GRUPPI.map((g) => g.id));

// Argomenti divisi per gruppo (senza gruppi vuoti); chi non ha «gruppo» finisce in «Altri argomenti».
export function gruppiDiArgomenti(topics) {
  return [...GRUPPI, { id: 'altri', title: 'Altri argomenti' }]
    .map((g) => ({ ...g, topics: topics.filter((t) => (ID_GRUPPI.has(t.gruppo) ? t.gruppo : 'altri') === g.id) }))
    .filter((g) => g.topics.length > 0);
}

const isObj = (x) => x !== null && typeof x === 'object' && !Array.isArray(x);
const blank = (s) => typeof s !== 'string' || s.trim() === '';

export function validateContent(levels, topics) {
  const errors = [];
  const seen = new Set();

  function checkId(id, what) {
    if (typeof id !== 'string' || !ID_RE.test(id)) {
      errors.push(`${what}: id non valido «${id}» (usa solo lettere minuscole, numeri e trattini).`);
      return;
    }
    if (seen.has(id)) errors.push(`${what}: id duplicato «${id}».`);
    seen.add(id);
  }

  function checkItem(item, lessonId) {
    if (!isObj(item)) {
      errors.push(`Lezione «${lessonId}»: elemento non valido.`);
      return;
    }
    checkId(item.id, `Elemento in «${lessonId}»`);
    if (blank(item.en)) errors.push(`Elemento «${item.id}»: il testo inglese è vuoto.`);
    if (blank(item.it)) errors.push(`Elemento «${item.id}»: il testo italiano è vuoto.`);
    if (item.it_m !== undefined) {
      if (blank(item.it_m)) errors.push(`Elemento «${item.id}»: «it_m», se c'è, deve essere un testo non vuoto.`);
      else if (item.it_m === item.it) errors.push(`Elemento «${item.id}»: «it_m» deve essere diverso da «it» (se è uguale, toglilo).`);
    }
    if (item.accept !== undefined) {
      const good = Array.isArray(item.accept) && item.accept.length > 0 && item.accept.every((a) => !blank(a));
      if (!good) errors.push(`Elemento «${item.id}»: «accept» deve essere un elenco non vuoto di testi non vuoti.`);
    }
    if (item.uguale !== undefined && typeof item.uguale !== 'boolean') {
      errors.push(`Elemento «${item.id}»: «uguale» deve essere true o false.`);
    }
  }

  function checkLesson(lesson, parentId) {
    if (!isObj(lesson)) {
      errors.push(`«${parentId}»: lezione non valida.`);
      return;
    }
    checkId(lesson.id, `Lezione in «${parentId}»`);
    if (blank(lesson.title)) errors.push(`Lezione «${lesson.id}»: il titolo è vuoto.`);
    if (!Array.isArray(lesson.items) || lesson.items.length === 0) {
      errors.push(`Lezione «${lesson.id}»: non ha elementi.`);
      return;
    }
    if (lesson.tipo !== undefined && lesson.tipo !== 'ascolto') {
      errors.push(`Lezione «${lesson.id}»: «tipo» può essere solo "ascolto".`);
    }
    const max = lesson.tipo === 'ascolto' ? MAX_ITEMS_ASCOLTO : MAX_ITEMS;
    if (lesson.items.length > max) {
      errors.push(`Lezione «${lesson.id}»: ha ${lesson.items.length} elementi, il massimo è ${max}.`);
    }
    if (lesson.teoria !== undefined) {
      const t = lesson.teoria;
      if (!isObj(t)) {
        errors.push(`Lezione «${lesson.id}»: «teoria» deve essere un oggetto con «it» ed «en».`);
      } else {
        for (const lang of ['it', 'en']) {
          if (blank(t[lang])) errors.push(`Lezione «${lesson.id}»: la teoria «${lang}» è vuota.`);
          else if (t[lang].length > MAX_TEORIA) {
            errors.push(`Lezione «${lesson.id}»: la teoria «${lang}» ha ${t[lang].length} caratteri, il massimo è ${MAX_TEORIA}.`);
          }
        }
        // «it_m»: la teoria italiana al maschile, facoltativa.
        if (t.it_m !== undefined) {
          if (blank(t.it_m) || t.it_m === t.it) errors.push(`Lezione «${lesson.id}»: la teoria «it_m», se c'è, deve essere un testo non vuoto e diverso da «it».`);
          else if (t.it_m.length > MAX_TEORIA) errors.push(`Lezione «${lesson.id}»: la teoria «it_m» ha ${t.it_m.length} caratteri, il massimo è ${MAX_TEORIA}.`);
        }
      }
    }
    if (lesson.scelta !== undefined && lesson.scelta !== 'ascolto') {
      errors.push(`Lezione «${lesson.id}»: «scelta» può essere solo "ascolto".`);
    }
    lesson.items.forEach((it) => checkItem(it, lesson.id));
  }

  function checkGroup(group, kind) {
    if (!isObj(group)) {
      errors.push(`${kind} non valido.`);
      return;
    }
    checkId(group.id, kind);
    if (blank(group.title)) errors.push(`${kind} «${group.id}»: il titolo è vuoto.`);
    if (!Array.isArray(group.lessons) || group.lessons.length === 0) {
      errors.push(`${kind} «${group.id}»: non ha lezioni.`);
      return;
    }
    group.lessons.forEach((l) => checkLesson(l, group.id));
  }

  if (!Array.isArray(levels)) errors.push('I livelli devono essere un elenco.');
  else {
    levels.forEach((lv, i) => {
      checkGroup(lv, 'Livello');
      const expected = `l${i + 1}`;
      if (isObj(lv) && lv.id !== expected) {
        errors.push(`Livello «${lv.id}»: in posizione ${i + 1} ci si aspetta «${expected}» (l1, l2, l3, … in ordine).`);
      }
    });
  }
  if (!Array.isArray(topics)) errors.push('Gli argomenti devono essere un elenco.');
  else topics.forEach((t) => {
    checkGroup(t, 'Argomento');
    if (isObj(t) && t.gruppo !== undefined && !ID_GRUPPI.has(t.gruppo)) {
      errors.push(`Argomento «${t.id}»: «gruppo» può essere solo ${[...ID_GRUPPI].join(', ')}.`);
    }
  });

  return errors;
}

// Impostazioni del corso (content/corso.json). Se il file manca o non è valido
// (per esempio in un'app rimasta in cache) si usano quelle dell'inglese.
export const CORSO_DEFAULT = Object.freeze({
  lingua: 'en-US',
  nome: 'inglese',
  titolo: "Imparo l'inglese",
  voce_piper: 'en_US-ljspeech-high',
  regole: 'latino',
  chiave_progressi: 'inglese-v1',
});

export function validateCorso(corso) {
  if (!isObj(corso)) return ['corso.json deve essere un oggetto.'];
  const errors = [];
  for (const campo of ['lingua', 'nome', 'titolo', 'voce_piper', 'regole']) {
    if (blank(corso[campo])) errors.push(`corso.json: «${campo}» manca o è vuoto.`);
  }
  if (corso.chiave_progressi !== undefined && blank(corso.chiave_progressi)) {
    errors.push('corso.json: «chiave_progressi», se c\'è, deve essere un testo non vuoto.');
  }
  if (corso.salvataggio !== undefined) {
    const s = corso.salvataggio;
    if (!isObj(s)) errors.push('corso.json: «salvataggio», se c\'è, deve essere un oggetto con «url» e «chiave».');
    else {
      if (blank(s.url)) errors.push('corso.json: «salvataggio.url» manca o è vuoto.');
      else if (!/^https:\/\/[^\s/]+/.test(s.url)) errors.push('corso.json: «salvataggio.url» deve iniziare con https://.');
      if (blank(s.chiave)) errors.push('corso.json: «salvataggio.chiave» manca o è vuota.');
    }
  }
  return errors;
}

const withAccept = (group) => ({
  ...group,
  lessons: group.lessons.map((l) => ({
    ...l,
    items: l.items.map((it) => ({ ...it, accept: it.accept ?? [it.en] })),
  })),
});

export async function loadContent(fetchFn = fetch) {
  async function get(url) {
    const res = await fetchFn(url);
    if (!res || !res.ok) throw new Error(`Non riesco a caricare «${url}».`);
    return res.json();
  }
  const [levels, topics, corsoRaw] = await Promise.all([
    get('content/levels.json'),
    get('content/topics.json'),
    get('content/corso.json').catch(() => null),
  ]);
  const corso = corsoRaw && validateCorso(corsoRaw).length === 0
    ? { ...corsoRaw, chiave_progressi: corsoRaw.chiave_progressi ?? CORSO_DEFAULT.chiave_progressi }
    : { ...CORSO_DEFAULT };
  const errors = validateContent(levels, topics);
  if (errors.length) throw new Error(`Contenuti non validi:\n${errors.join('\n')}`);
  return { corso, levels: levels.map(withAccept), topics: topics.map(withAccept) };
}
