// «Scarica gli audio»: salva sul telefono i file dell'elenco audio, per usare l'app senza internet.
// Stessa cache e stesse chiavi di sw.js (che le usa per rispondere e per togliere gli audio superati).

export const CACHE_AUDIO = 'inglese-audio-v1';

// Un valore dell'elenco è «nome.mp3?v=impronta&b=byte»: la chiave è senza il peso.
export const chiaveAudio = (valore) => String(valore).replace(/&b=\d+$/, '');
export const byteDi = (valore) => Number(/[?&]b=(\d+)$/.exec(String(valore))?.[1] ?? 0);

export function testoPeso(byte) {
  if (!byte) return '';
  return byte < 1_000_000 ? 'meno di 1\u00a0MB' : `circa ${Math.ceil(byte / 1_000_000)}\u00a0MB`;
}

export function idLivello(lv) {
  return lv.lessons.flatMap((l) => [...l.items.map((i) => i.id), ...(l.teoria ? [`${l.id}-teoria`] : [])]);
}

export function valoriDi(indice, ids = null) {
  return (ids ? ids.map((id) => indice[id]) : Object.values(indice)).filter((v) => typeof v === 'string');
}

const indirizzo = (base, valore) => base + chiaveAudio(valore);

export async function statoScaricati(cache, base, valori) {
  const salvati = new Set((await cache.keys()).map((r) => r.url));
  const mancanti = valori.filter((v) => !salvati.has(new URL(indirizzo(base, v)).href));
  return { presenti: valori.length - mancanti.length, totale: valori.length, byteMancanti: mancanti.reduce((n, v) => n + byteDi(v), 0) };
}

// Esito: «ok», «annullato», «rete», «spazio», oppure «incompleto» (il server non ha dato qualche file).
// Quello che è stato salvato resta: la volta dopo si riparte da lì.
export async function scaricaAudio({ valori, cache, base, fetchFn = globalThis.fetch.bind(globalThis), segnale, onAvanzamento, concorrenza = 4 }) {
  const totale = valori.length;
  const ferma = new AbortController();
  let esito = null;
  const interrompi = (motivo) => { esito ??= motivo; ferma.abort(); };
  const annulla = () => interrompi('annullato');
  if (segnale?.aborted) annulla();
  segnale?.addEventListener('abort', annulla);
  let fatti = 0;
  let saltati = 0;
  let prossimo = 0;
  const uno = async (valore) => {
    const chiave = indirizzo(base, valore);
    if (await cache.match(chiave)) return true;
    let tipo;
    let corpo;
    try {
      // «scarica=1»: il service worker lascia passare, così gli errori di spazio arrivano qui.
      const res = await fetchFn(`${chiave}${chiave.includes('?') ? '&' : '?'}scarica=1`, { cache: 'no-cache', signal: ferma.signal });
      // Una pagina (errore, Wi-Fi da accettare) al posto dell'audio non si salva.
      if (res.status !== 200 || res.headers.get('Content-Type')?.includes('text/html')) return false;
      tipo = res.headers.get('Content-Type') || 'audio/mpeg';
      corpo = await res.arrayBuffer();
    } catch {
      interrompi('rete');
      return false;
    }
    if (ferma.signal.aborted) return false;
    try {
      await cache.put(chiave, new Response(corpo, { status: 200, headers: { 'Content-Type': tipo } }));
    } catch {
      interrompi('spazio');
      return false;
    }
    return true;
  };
  const lavora = async () => {
    while (!esito && prossimo < totale) {
      const ok = await uno(valori[prossimo++]).catch(() => { interrompi('spazio'); return false; });
      if (ok) fatti += 1;
      else if (!esito) saltati += 1;
      onAvanzamento?.(fatti, totale);
    }
  };
  onAvanzamento?.(0, totale);
  await Promise.all(Array.from({ length: Math.min(concorrenza, totale) }, lavora));
  segnale?.removeEventListener('abort', annulla);
  return { esito: esito ?? (saltati ? 'incompleto' : 'ok'), fatti, totale };
}

// Toglie tutti gli audio salvati (anche quelli ascoltati); l'elenco resta.
export async function cancellaScaricati(cache) {
  for (const r of await cache.keys()) {
    if (!new URL(r.url).pathname.endsWith('/index.json')) await cache.delete(r);
  }
}
