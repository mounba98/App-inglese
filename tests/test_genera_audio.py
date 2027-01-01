import sys, unittest
from pathlib import Path
sys.path.insert(0, str(Path(__file__).resolve().parent.parent / "scripts"))
import json, tempfile
from unittest import mock
import genera_audio
from genera_audio import testo_da_leggere, raccogli_item, genera, chiave_cache


def voce_indice(iid, voce, testo, peso):
    return f"{iid}.mp3?v={chiave_cache(voce, testo)[:16]}&b={peso}"


class Indice(unittest.TestCase):
    def test_impronta_cambia_con_testo_e_voce_e_il_peso_e_quello_del_file(self):
        def synth(iid, text, mp3):
            mp3.write_bytes(text.encode())
        with tempfile.TemporaryDirectory() as d:
            uno, _ = genera([("a", "hi")], synth, Path(d), voce="v")
            due, _ = genera([("a", "hello")], synth, Path(d), voce="v")
            tre, _ = genera([("a", "hi")], synth, Path(d), voce="w")
        self.assertRegex(uno["a"], r"^a\.mp3\?v=[0-9a-f]{16}&b=2$")
        self.assertEqual(due["a"], voce_indice("a", "v", "hello", 5))
        self.assertNotEqual(uno["a"], tre["a"])


class TestoDaLeggere(unittest.TestCase):
    def test_trattino_diventa_virgola(self):
        self.assertEqual(testo_da_leggere("A — apple"), "A, apple")

    def test_frase_invariata(self):
        self.assertEqual(testo_da_leggere("I'm fine, thank you"), "I'm fine, thank you")

    def test_spazi_normalizzati(self):
        self.assertEqual(testo_da_leggere("  E  —  egg "), "E, egg")

    def test_piu_trattini(self):
        self.assertEqual(testo_da_leggere("a — b — c"), "a, b, c")


class RaccogliItem(unittest.TestCase):
    def test_raccoglie_da_livelli_e_argomenti(self):
        lv = [{"lessons": [{"items": [{"id": "x", "en": "hi"}]}]}]
        tp = [{"lessons": [{"items": [{"id": "y", "en": "yo"}]}]}]
        self.assertEqual(raccogli_item(lv, tp), [("x", "hi"), ("y", "yo")])

    def test_teoria_della_lezione_ha_il_suo_file(self):
        lv = [{"lessons": [{"id": "l9-01", "teoria": {"it": "ciao", "en": "Say — hello"},
                            "items": [{"id": "l9-01-a", "en": "hi"}]},
                           {"id": "l9-02", "items": [{"id": "l9-02-a", "en": "yo"}]}]}]
        self.assertEqual(
            raccogli_item(lv, []),
            [("l9-01-a", "hi"), ("l9-01-teoria", "Say — hello"), ("l9-02-a", "yo")],
        )


class Genera(unittest.TestCase):
    def test_item_che_fallisce_e_saltato(self):
        def synth(iid, text, mp3):
            if iid == "b":
                raise RuntimeError("boom")
            mp3.write_bytes(b"x")
        with tempfile.TemporaryDirectory() as d:
            index, failed = genera([("a", "hi"), ("b", "yo"), ("c", "A — apple")], synth, Path(d))
            self.assertEqual(sorted(index), ["a", "c"])
            self.assertEqual(index["a"], voce_indice("a", "", "hi", 1))
            self.assertEqual(failed, ["b"])
            self.assertEqual(json.loads((Path(d) / "index.json").read_text()), index)

    def test_teoria_passa_da_testo_da_leggere_e_va_nell_indice(self):
        letti = {}
        def synth(iid, text, mp3):
            letti[iid] = text
            mp3.write_bytes(b"x")
        lv = [{"lessons": [{"id": "l9-01", "teoria": {"it": "x", "en": "Say — hello"}, "items": [{"id": "l9-01-a", "en": "hi"}]}]}]
        with tempfile.TemporaryDirectory() as d:
            index, _ = genera(raccogli_item(lv, []), synth, Path(d))
        self.assertEqual(index["l9-01-teoria"], voce_indice("l9-01-teoria", "", "Say, hello", 1))
        self.assertEqual(letti["l9-01-teoria"], "Say, hello")

    def test_tutti_falliti_indice_vuoto(self):
        def synth(*a):
            raise RuntimeError("x")
        with tempfile.TemporaryDirectory() as d:
            index, failed = genera([("a", "hi")], synth, Path(d))
            self.assertEqual(index, {})
            self.assertEqual(failed, ["a"])


class Cache(unittest.TestCase):
    def setUp(self):
        d = tempfile.TemporaryDirectory()
        self.addCleanup(d.cleanup)
        self.out, self.cache = Path(d.name) / "out", Path(d.name) / "cache"
        self.letti = []

    def synth(self, iid, text, mp3):
        self.letti.append(text)
        mp3.write_bytes(text.encode())

    def gira(self, items, synth=None, voce="v"):
        c = {}
        index, failed = genera(items, synth or self.synth, self.out, self.cache, voce, c)
        return index, failed, (c["riusati"], c["generati"], c["saltati"], c["rimossi"])

    def nomi(self):
        return sorted(f.name for f in self.cache.iterdir())

    def test_seconda_esecuzione_riusa_tutto(self):
        items = [("a", "hi"), ("b", "yo")]
        self.assertEqual(self.gira(items)[2], (0, 2, 0, 0))
        for f in self.out.iterdir():
            f.unlink()
        index, failed, c = self.gira(items)
        self.assertEqual(c, (2, 0, 0, 0))
        self.assertEqual(self.letti, ["hi", "yo"])
        self.assertEqual(index, {"a": voce_indice("a", "v", "hi", 2), "b": voce_indice("b", "v", "yo", 2)})
        self.assertEqual((self.out / "b.mp3").read_bytes(), b"yo")
        self.assertEqual(json.loads((self.out / "index.json").read_text()), index)

    def test_testo_cambiato_rigenera_e_rimuove_il_vecchio(self):
        self.gira([("a", "I live in a flat")])
        self.assertEqual(self.gira([("a", "I live in an apartment")])[2], (0, 1, 0, 1))
        self.assertEqual((self.out / "a.mp3").read_bytes(), b"I live in an apartment")
        self.assertEqual(self.nomi(), [chiave_cache("v", "I live in an apartment") + ".mp3"])

    def test_stesso_testo_sintetizzato_una_volta(self):
        self.assertEqual(self.gira([("a", "hi"), ("b", "hi")])[2], (1, 1, 0, 0))
        self.assertEqual((self.out / "b.mp3").read_bytes(), b"hi")

    def test_chiave_dipende_da_voce_versione_testo_e_codifica(self):
        base = chiave_cache("v", "hi")
        self.assertNotEqual(base, chiave_cache("w", "hi"))
        self.assertNotEqual(base, chiave_cache("v", "yo"))
        for nome, valore in (("VERSIONE_GENERATORE", "altra"), ("CODIFICA", ("-b:a", "32k"))):
            with mock.patch.object(genera_audio, nome, valore):
                self.assertNotEqual(base, chiave_cache("v", "hi"))

    def test_file_vuoto_in_cache_viene_rifatto(self):
        self.cache.mkdir()
        (self.cache / (chiave_cache("v", "hi") + ".mp3")).write_bytes(b"")
        self.assertEqual(self.gira([("a", "hi")])[2], (0, 1, 0, 0))
        self.assertEqual((self.out / "a.mp3").read_bytes(), b"hi")

    def test_fallimento_o_file_vuoto_saltato_senza_resti(self):
        def synth(iid, text, mp3):
            if iid == "a":
                mp3.write_bytes(b"meta")
                raise RuntimeError("boom")
            mp3.write_bytes(b"")
        index, failed, c = self.gira([("a", "hi"), ("b", "yo")], synth)
        self.assertEqual((index, failed, c), ({}, ["a", "b"], (0, 0, 2, 0)))
        self.assertEqual(self.nomi(), [])

    def test_interruzione_non_lascia_file_rotti(self):
        def synth(iid, text, mp3):
            mp3.write_bytes(b"meta")
            raise KeyboardInterrupt
        with self.assertRaises(KeyboardInterrupt):
            self.gira([("a", "hi")], synth)
        self.assertEqual(self.nomi(), [])

    def test_resto_di_un_processo_ucciso_ripulito_e_altri_file_intatti(self):
        self.cache.mkdir()
        (self.cache / ("0" * 64 + ".tmp.mp3")).write_bytes(b"meta")
        (self.cache / "canzone.mp3").write_bytes(b"x")
        self.assertEqual(self.gira([("a", "hi")])[2], (0, 1, 0, 1))
        self.assertEqual(self.nomi(), sorted(["canzone.mp3", chiave_cache("v", "hi") + ".mp3"]))

    def test_senza_cache_sintetizza_sempre(self):
        for _ in range(2):
            genera([("a", "hi")], self.synth, self.out)
        self.assertEqual(self.letti, ["hi", "hi"])
        self.assertFalse(self.cache.exists())


if __name__ == "__main__":
    unittest.main()
