#!/usr/bin/env python3
"""Genera audio/<id>.mp3 con Piper per ogni item dei contenuti
e, per ogni lezione con «teoria», audio/<idLezione>-teoria.mp3 (testo inglese).

Uso: genera_audio.py OUT_DIR VOICE_ONNX [--cache DIR]
audio/index.json: id → «<id>.mp3?v=<impronta>&b=<byte>». L'impronta è quella della cache
(testo, voce, generatore, codifica): un testo cambiato ha un indirizzo nuovo, gli altri restano
validi sui telefoni che li hanno salvati. L'app fa «audio/» + valore (la query è ignorata dal sito).
Con --cache i file già generati (stesso testo, voce, generatore e codifica) si copiano
invece di risintetizzarli; alla fine si eliminano dalla cache quelli non più usati.
Un item che fallisce è saltato; esce con codice != 0 solo se non si genera nessun file.
"""
import argparse
import hashlib
import json
import os
import re
import shutil
import subprocess
import sys
import tempfile
import wave
from pathlib import Path

ROOT = Path(__file__).resolve().parent.parent

# Da cambiare quando cambia qualcosa che altera l'audio e non è già nella chiave
# (versione di Piper, parametri di sintesi): così la cache vecchia non viene più usata.
VERSIONE_GENERATORE = "1-piper1.8.0"
CODIFICA = ("-ac", "1", "-b:a", "64k")

NOME_IN_CACHE = re.compile(r"[0-9a-f]{64}(\.tmp)?\.mp3")


def testo_da_leggere(en: str) -> str:
    t = re.sub(r"\s*—\s*", ", ", en)
    return re.sub(r"\s+", " ", t).strip()


def raccogli_item(levels, topics):
    out = []
    for group in list(levels) + list(topics):
        for lesson in group["lessons"]:
            for it in lesson["items"]:
                out.append((it["id"], it["en"]))
            teoria = lesson.get("teoria")
            if teoria:
                out.append((f"{lesson['id']}-teoria", teoria["en"]))
    return out


def chiave_cache(voce: str, testo: str) -> str:
    dati = json.dumps([VERSIONE_GENERATORE, voce, testo, CODIFICA], ensure_ascii=False)
    return hashlib.sha256(dati.encode("utf-8")).hexdigest()


def genera(items, synth, out_dir, cache_dir=None, voce="", conteggi=None):
    """Genera i file; un item che fallisce viene saltato (resta fuori dall'indice).

    Con cache_dir riusa i file già sintetizzati; in «conteggi» (un dict) scrive
    quanti sono riusati, generati, saltati e rimossi dalla cache.
    """
    out_dir.mkdir(parents=True, exist_ok=True)
    if cache_dir:
        cache_dir.mkdir(parents=True, exist_ok=True)
    index, failed, usati = {}, [], set()
    reused = generated = removed = 0
    for iid, en in items:
        try:
            testo, mp3 = testo_da_leggere(en), out_dir / f"{iid}.mp3"
            chiave = chiave_cache(voce, testo)
            if not cache_dir:
                synth(iid, testo, mp3)
                generated += 1
            else:
                salvato = cache_dir / f"{chiave}.mp3"
                usati.add(salvato.name)
                nuovo = not (salvato.is_file() and salvato.stat().st_size > 0)
                if nuovo:
                    # Si scrive a parte e si rinomina: un'interruzione non lascia file rotti.
                    tmp = cache_dir / f"{chiave}.tmp.mp3"
                    try:
                        synth(iid, testo, tmp)
                        if not tmp.stat().st_size:
                            raise RuntimeError("file audio vuoto")
                        os.replace(tmp, salvato)
                    finally:
                        tmp.unlink(missing_ok=True)
                shutil.copyfile(salvato, mp3)
                generated += nuovo
                reused += not nuovo
            index[iid] = f"{iid}.mp3?v={chiave[:16]}&b={mp3.stat().st_size}"
        except Exception as e:  # noqa: BLE001
            failed.append(iid)
            print(f"ATTENZIONE: {iid} saltato ({e}); l'app userà la voce del telefono", file=sys.stderr)
    (out_dir / "index.json").write_text(json.dumps(index, ensure_ascii=False), encoding="utf-8")
    if cache_dir:
        # Solo i file con i nostri nomi: una cartella sbagliata non perde altro.
        for f in cache_dir.iterdir():
            if NOME_IN_CACHE.fullmatch(f.name) and f.name not in usati:
                f.unlink()
                removed += 1
    if conteggi is not None:
        conteggi.update(riusati=reused, generati=generated, saltati=len(failed), rimossi=removed)
    return index, failed


def main(argv):
    parser = argparse.ArgumentParser(usage="genera_audio.py OUT_DIR VOICE_ONNX [--cache DIR]")
    parser.add_argument("out_dir", type=Path)
    parser.add_argument("voice_path")
    parser.add_argument("--cache", type=Path)
    args = parser.parse_args(argv[1:])
    out_dir, voice_path = args.out_dir, args.voice_path
    from piper import PiperVoice

    voice = PiperVoice.load(voice_path)
    levels = json.loads((ROOT / "content/levels.json").read_text(encoding="utf-8"))
    topics = json.loads((ROOT / "content/topics.json").read_text(encoding="utf-8"))
    items = raccogli_item(levels, topics)
    with tempfile.TemporaryDirectory() as tmp:
        def synth(iid, text, mp3):
            wav = Path(tmp) / f"{iid}.wav"
            with wave.open(str(wav), "wb") as wf:
                voice.synthesize_wav(text, wf)
            subprocess.run(
                ["ffmpeg", "-y", "-loglevel", "error", "-i", str(wav), *CODIFICA, str(mp3)],
                check=True,
            )

        conteggi = {}
        index, failed = genera(items, synth, out_dir, args.cache, Path(voice_path).stem, conteggi)
    print("Audio: " + ", ".join(f"{n} {nome}" for nome, n in conteggi.items()))
    return 0 if index else 1


if __name__ == "__main__":
    sys.exit(main(sys.argv))
