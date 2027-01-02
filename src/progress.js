// Progressi dell'utente: lezioni completate e carte di ripasso. Salvataggio best-effort.
import { nextReview, dovuta, campoRipasso, campoRipasso2, ripassoCredibile } from './srs.js';
import { rango, piuAvanti, campiPartenza } from './partenza.js';

// Chiave di default: quella dell'app di inglese (cambiarla farebbe perdere i progressi).
export const CHIAVE_DEFAULT = 'inglese-v1';
// Gli argomenti si aprono quando sono finite tutte le lezioni dei primi 3 livelli,
// oppure subito se il punto di partenza è oltre il terzo.
export const TOPICS_AFTER_LEVELS = 3;
const YMD = /^\d{4}-\d{2}-\d{2}$/;

const initial = () => ({ completed: [], cards: {}, topicsOpen: false });

export function sanitizzaProgressi(raw) {
  if (!raw || typeof raw !== 'object' || Array.isArray(raw)) return initial();
  if (!Array.isArray(raw.completed)) return initial();
  if (!raw.cards || typeof raw.cards !== 'object' || Array.isArray(raw.cards)) return initial();
  const completed = [...new Set(raw.completed.filter((x) => typeof x === 'string'))];
  const cards = {};
  for (const [id, c] of Object.entries(raw.cards)) {
    if (
      c && typeof c === 'object' &&
      Number.isInteger(c.box) && c.box >= 1 && c.box <= 5 &&
      typeof c.due === 'string' && YMD.test(c.due)
    ) {
      cards[id] = { box: c.box, due: c.due };
    }
  }
  return { completed, cards, topicsOpen: raw.topicsOpen === true, ...campiPartenza(raw.partenza, raw.apertoFino), ...campoRipasso(raw.ripasso), ...campoRipasso2(raw.ripasso2) };
}

function load(storage, KEY) {
  if (!storage) return initial();
  try {
    const raw = storage.getItem(KEY);
    if (raw == null) return initial();
    return sanitizzaProgressi(JSON.parse(raw));
  } catch {
    return initial();
  }
}

export function createProgress(storage, KEY = CHIAVE_DEFAULT, { onChange, onErrore } = {}) {
  let state = load(storage, KEY);

  const save = () => {
    if (storage) {
      try {
        storage.setItem(KEY, JSON.stringify(state));
      } catch {
        // storage pieno o non disponibile: si continua in memoria, e lo si dice
        onErrore?.();
      }
    }
    if (onChange) {
      try { onChange(); } catch { /* il callback non rompe mai i progressi */ }
    }
  };

  const flat = (levels) => levels.flatMap((l) => l.lessons);
  const aperto = () => rango(piuAvanti(state.partenza, state.apertoFino));

  // Sbloccata: la prima, quella dopo una lezione fatta, o una dei livelli fino al punto di partenza.
  const unlocked = (lessonId, levels) => {
    const lessons = flat(levels);
    const i = lessons.findIndex((l) => l.id === lessonId);
    if (i < 0) return false;
    if (i === 0 || state.completed.includes(lessons[i - 1].id)) return true;
    const livello = levels.find((lv) => lv.lessons.some((l) => l.id === lessonId));
    return rango(livello.id) > 0 && rango(livello.id) <= aperto();
  };

  return {
    get() {
      return {
        completed: [...state.completed],
        cards: Object.fromEntries(Object.entries(state.cards).map(([k, c]) => [k, { ...c }])),
        topicsOpen: state.topicsOpen,
        ...campiPartenza(state.partenza, state.apertoFino),
        ...campoRipasso(state.ripasso),
        ...campoRipasso2(state.ripasso2),
      };
    },
    // Sposta il punto di partenza: non toglie mai lezioni fatte, carte o lezioni già aperte.
    impostaPartenza(id) {
      if (!rango(id)) return;
      const { partenza, apertoFino, ...resto } = state;
      state = { ...resto, ...campiPartenza(id, piuAvanti(partenza, apertoFino)) };
      save();
    },
    // Lezione di oggi: la prima non fatta e aperta dalla partenza in poi; finite quelle, le saltate
    // (con «saltate: false» no: a chi è partito avanti si propongono prima gli argomenti).
    lezioneDiOggi(levels, { saltate = true } = {}) {
      const da = rango(state.partenza);
      const daFare = levels.flatMap((lv) => lv.lessons.map((lesson) => ({ lv, lesson })))
        .filter(({ lesson }) => !state.completed.includes(lesson.id) && unlocked(lesson.id, levels));
      return daFare.find(({ lv }) => rango(lv.id) >= da) ?? (saltate ? daFare[0] : null) ?? null;
    },
    // Vero se il livello n è stato saltato in avanti con il punto di partenza.
    oltre: (n) => aperto() > n,
    // Sostituisce tutto lo stato (per esempio con quello unito al salvataggio online): si sanifica e si salva.
    sostituisci(next) {
      state = sanitizzaProgressi(next);
      save();
    },
    // Un ripasso finito: il primo del giorno va in «ripasso», dal secondo anche in «ripasso2».
    segnaRipasso(oggi) {
      const primo = ripassoCredibile(state.ripasso, oggi);
      const secondo = ripassoCredibile(state.ripasso2, oggi);
      state = { ...state, ...campoRipasso2(secondo, primo === oggi ? oggi : undefined), ...campoRipasso(primo, oggi) };
      save();
    },
    completeLesson(id) {
      if (!state.completed.includes(id)) state.completed.push(id);
      save();
    },
    // «soloSeDovuta» (allenamento libero): una risposta giusta in anticipo non alza il livello.
    recordAnswer(cardId, correct, today, { soloSeDovuta = false } = {}) {
      if (soloSeDovuta && correct && state.cards[cardId] && !dovuta(state.cards[cardId], today)) return;
      const card = state.cards[cardId] ?? { box: 1, due: today };
      state.cards[cardId] = nextReview(card, correct, today);
      save();
    },
    isLessonUnlocked: unlocked,
    topicsUnlocked(levels) {
      if (state.topicsOpen) return true; // una volta sbloccati, restano aperti
      const lessons = flat(levels.slice(0, TOPICS_AFTER_LEVELS));
      const finite = lessons.length > 0 && lessons.every((l) => state.completed.includes(l.id));
      if (finite || (levels.length > 0 && aperto() > TOPICS_AFTER_LEVELS)) {
        state.topicsOpen = true;
        save();
        return true;
      }
      return false;
    },
  };
}
