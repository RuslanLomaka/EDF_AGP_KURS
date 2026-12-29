#!/usr/bin/env python3
"""Worksheets and tests (druck.py): the mixing rules for every lesson that has them, and the law behind the times of one lesson."""
import copy
import itertools
import re
import sys
import unittest
from pathlib import Path

SITE = Path(__file__).resolve().parents[1]
sys.path.insert(0, str(SITE))
import druck  # noqa: E402

DATEIEN = sorted((SITE / "content" / "artikel").glob("*.druck.yaml"))


def uhr(t):
    m = re.search(r"(\d+)(?::(\d+))?", t)
    return int(m[1]) + int(m[2] or 0) / 60


class Mischen(unittest.TestCase):
    def test_versions_differ(self):
        for datei in DATEIEN:
            with self.subTest(datei.name):
                alle = druck.tests(druck.lese(datei))
                self.assertEqual(len(alle), 10)
                self.assertEqual(len({"".join(f["loesung"] for f in v[:6]) for v in alle}), 10)
                for (i, a), (j, b) in itertools.combinations(enumerate(alle), 2):
                    gleich = {f["frage"] for f in a} & {f["frage"] for f in b}
                    self.assertLessEqual(len(gleich), 0 if i // 5 == j // 5 else 5, f"tests {i + 1} and {j + 1}")
                for v in alle:
                    self.assertEqual(sorted(f["loesung"] for f in v[:6]), list("AABBCC"))
                    self.assertEqual(druck.verraten(v), "")
                    for f in v[:6]:
                        self.assertEqual(f["opt"]["ABC".index(f["loesung"])], f["richtig"])

    def test_worksheets_and_puzzles(self):
        for datei in DATEIEN:
            with self.subTest(datei.name):
                d = druck.lese(datei)
                blaetter = druck.blaetter(d)  # stops when the letters do not give the word
                self.assertEqual(len({b["wort"] for b in blaetter[:5]}), 5)
                for b in blaetter:  # a wrong time never gives the right letter
                    richtig = {str(x[1]) for x in b["rechnen"]}
                    gut = {b["code"][x] for x in richtig}
                    self.assertFalse(gut & {c for z, c in b["code"].items() if z not in richtig})
                for v, fragen in enumerate(druck.tests(d)):
                    antworten = {f["richtig"].lower() for f in fragen}
                    self.assertFalse(antworten & {w.lower() for _, w in druck.raetsel(d, v, fragen)["worte"]})

    def test_always_the_same(self):
        for datei in DATEIEN:
            self.assertEqual(druck.tests(druck.lese(datei)), druck.tests(druck.lese(datei)))

    def test_mistakes_stop_the_build(self):
        d = druck.lese(DATEIEN[0])
        schlecht = copy.deepcopy(d)
        for p in schlecht["test"]["janein"]:  # every question gives away a word
            for f in p:
                f[0] += " " + " ".join(x[1] for x in schlecht["test"]["wort"][0])
        with self.assertRaisesRegex(druck.Fehler, "gives away"):
            druck.tests(schlecht)
        schlecht = copy.deepcopy(d)
        schlecht["blatt"]["suche"] = schlecht["blatt"]["suche"][:3]
        with self.assertRaisesRegex(druck.Fehler, "no word has the letter"):
            druck.blaetter(schlecht)


class Arbeitszeit(unittest.TestCase):
    """The numbers of "Arbeitszeit und Pausen", worked out again: 11 hours of rest, 30 or 45 minutes of break."""
    def setUp(self):
        self.d = druck.lese(SITE / "content" / "artikel" / "arbeitszeit-und-pausen.druck.yaml")

    def test_worksheet(self):
        for i, p in enumerate(self.d["blatt"]["rechnen"]["plaetze"]):
            for a, b, *falsch in p["varianten"]:
                ruhe = (uhr(a) - uhr(b) if i == 2 else uhr(b) - uhr(a)) % 24
                self.assertEqual(ruhe, 11, a)
        for p in self.d["blatt"]["wahl"]["plaetze"]:
            for v in p["varianten"]:
                a, z, *pause = v["balken"]
                x, y = pause or (z, z)
                arbeit = z - a - (y - x)
                noetig = 0.75 if arbeit > 9 else 0.5 if arbeit > 6 else 0
                rand = bool(pause) and (x == a or y == z or max(x - a, z - y) > 6)
                kurz = y - x < noetig
                self.assertFalse(rand and kurz, v)
                self.assertEqual(v["richtig"], 0 if kurz else 1 if rand else 2, v)
                self.assertEqual(float(v["zahl"].replace(",", ".")), arbeit, v)
                self.assertLessEqual(arbeit, 10)
                self.assertIn(re.findall(r"\d+:\d+", v["text"])[0], f"{int(a)}:{round(a % 1 * 60):02d}")

    def test_test(self):
        t = self.d["test"]
        for f in t["abc"][1]:
            self.assertEqual((uhr(f[0]) + 11) % 24, uhr(f[1]), f[0])
        for f in t["abc"][2]:
            stunden = float(re.search(r"arbeiten ([\d,]+) Stunden", f[0])[1].replace(",", "."))
            self.assertEqual(uhr(f[0]) + stunden + (0.75 if stunden > 9 else 0.5), uhr(f[1]), f[0])
        for f in t["janein"][0]:
            ende, beginn = (uhr(x) for x in re.findall(r"(\d+(?::\d+)?) Uhr", f[0]))
            self.assertEqual("ja" if (beginn - ende) % 24 >= 11 else "nein", f[1], f[0])
        for f in t["wort"][2]:
            m = re.search(r"von (\d+) bis (\d+(?::\d+)?) Uhr .* (\d+) Minuten", f[0])
            self.assertEqual(uhr(m[2]) - int(m[1]) - int(m[3]) / 60, float(f[1].replace(",", ".")), f[0])
        for f in t["wort"][4]:
            self.assertEqual((uhr(f[0]) - 11) % 24, uhr(f[1]), f[0])


if __name__ == "__main__":
    unittest.main()
