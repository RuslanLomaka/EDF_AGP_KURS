#!/usr/bin/env python3
"""Worksheets and tests (druck.py): the mixing rules for every lesson that has them, and the law behind the times of one lesson."""
import copy
import datetime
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
                    rae = druck.raetsel(d, v, fragen)
                    self.assertFalse(antworten & {w.lower() for _, w in rae["worte"]})
                    loesung = re.sub(r"<[^>]+>", "", druck.loesung_html(d, blaetter[v], fragen, rae, v + 1, "Thema"))
                    self.assertIsNone(re.search(r"(?<!\.)[.!?]“?\.(?!\.)", loesung), "two full stops")

    def test_always_the_same(self):
        for datei in DATEIEN:
            self.assertEqual(druck.tests(druck.lese(datei)), druck.tests(druck.lese(datei)))

    def test_mistakes_stop_the_build(self):
        d = druck.lese(DATEIEN[0])
        schlecht = copy.deepcopy(d)
        for p in schlecht["test"]["janein"]:  # every question gives away a word
            for f in p:
                f[0] += " " + " ".join(x[1] for platz in schlecht["test"]["wort"] for x in platz)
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


class Krank(unittest.TestCase):
    """"Krank im Job": the firm pays 6 weeks, days of illness with a certificate are no leave, more than 3 days need a certificate."""
    def setUp(self):
        self.d = druck.lese(SITE / "content" / "artikel" / "krank-im-job.druck.yaml")

    def test_numbers(self):
        wochen, urlaub, tage = (p["varianten"] for p in self.d["blatt"]["rechnen"]["plaetze"])
        for a, b, *_ in wochen:
            self.assertEqual(int(a) - 6, int(b.split()[0]))
        for a, b, *_ in urlaub:
            self.assertEqual(10 - int(a), int(b.split()[0]))
        woche = ["Montag", "Dienstag", "Mittwoch", "Donnerstag", "Freitag", "Samstag", "Sonntag"]
        for a, b, *_ in tage:
            von, bis = (woche.index(x) for x in re.findall(r"\w+tag|Mittwoch", a))
            self.assertEqual((bis - von) % 7 + 1, int(b.split()[0]), a)
        t = self.d["test"]
        for f in t["abc"][1][:3]:  # the fourth day of illness is the last chance
            seit = re.search(r"seit (\w+) krank", f[0])[1]
            self.assertEqual(woche[(woche.index(seit) + 3) % 7], f[1].split()[-1], f[0])
        for f in t["wort"][2]:
            self.assertEqual(int(re.search(r"(\d+) Wochen krank", f[0])[1]) - 6, int(f[1]), f[0])
        for f in t["wort"][3]:
            alle, krank = (int(x) for x in re.findall(r"\d+", f[0]))
            self.assertEqual(alle - (krank if "mit Attest" in f[0] else 0), int(f[1]), f[0])


class Brutto(unittest.TestCase):
    """"Brutto und Netto": every sum worked out again."""
    def setUp(self):
        self.d = druck.lese(SITE / "content" / "artikel" / "brutto-und-netto.druck.yaml")

    def test_numbers(self):
        z = lambda s: [int(x.replace(".", "")) for x in re.findall(r"\d[\d.]*", s.rstrip("."))]
        minus, jahr, woche = (p["varianten"] for p in self.d["blatt"]["rechnen"]["plaetze"])
        for a, b, *_ in minus:
            self.assertEqual(z(a)[0] - z(a)[1], z(b)[0], a)
        for a, b, *_ in jahr:
            self.assertEqual(z(a)[0], 12 * z(b)[0], a)
        for a, b, *_ in woche:
            self.assertEqual(z(a)[0] * 20, z(b)[0], a)
        t = self.d["test"]
        for f in t["abc"][0]:
            self.assertEqual(z(f[0])[0] - z(f[0])[1], z(f[1])[0], f[0])
        for f in t["abc"][1]:
            self.assertEqual(z(f[0])[0], z(f[0])[1] * z(f[1])[0], f[0])
        for f in t["wort"][0]:
            self.assertEqual(z(f[0])[0] * z(f[0])[1], z(f[1])[0], f[0])
        for f in t["wort"][4]:
            self.assertEqual(z(f[0])[0] - z(f[0])[1], z(f[1])[0], f[0])


class Kuendigung(unittest.TestCase):
    """"Kündigung einfach erklärt": the last day of work after § 622 BGB (month by month, always to the end of a month)."""
    MONATE = ["Januar", "Februar", "März", "April", "Mai", "Juni", "Juli", "August", "September", "Oktober", "November", "Dezember"]
    STUFEN = ((20, 7), (15, 6), (12, 5), (10, 4), (8, 3), (5, 2), (2, 1))

    def setUp(self):
        self.d = druck.lese(SITE / "content" / "artikel" / "kuendigung-einfach-erklaert.druck.yaml")

    def frist(self, jahre):
        return next(m for j, m in self.STUFEN if jahre >= j)

    def ende(self, monat, jahre):
        m = (self.MONATE.index(monat) + self.frist(jahre)) % 12
        return f"{(31, 28, 31, 30, 31, 30, 31, 31, 30, 31, 30, 31)[m]}. {self.MONATE[m]}"

    def test_dates(self):
        for p in self.d["blatt"]["rechnen"]["plaetze"]:
            jahre, frist = (int(x) for x in re.findall(r"\d+", p["text"].replace("{}", ""))[:2])
            self.assertEqual(self.frist(jahre), frist)
            for a, b, *_ in p["varianten"]:
                self.assertEqual(self.ende(a.split()[1], jahre), b, a)
        t = self.d["test"]
        for f in t["abc"][0]:
            m = re.search(r"seit (\d+) Jahren .* am \d+\. (\w+)\.", f[0])
            self.assertEqual(self.ende(m[2], int(m[1])), f[1], f[0])
        for f in t["wort"][1]:
            self.assertEqual(self.frist(int(re.search(r"\d+", f[0])[0])), int(f[1]), f[0])
        for f in t["wort"][4]:
            m = re.search(r"am \d+\. (\w+)\. .*seit (\d+) Jahren", f[0])
            self.assertEqual(self.ende(m[1], int(m[2])).split()[1], f[1], f[0])


class Abmahnung(unittest.TestCase):
    """"Abmahnung": every number of minutes worked out again."""
    def setUp(self):
        self.d = druck.lese(SITE / "content" / "artikel" / "abmahnung.druck.yaml")

    @staticmethod
    def uhr(text):
        return [int(h) * 60 + int(m) for h, m in re.findall(r"(\d+):(\d\d)", text)]

    def test_minutes(self):
        spaet, summe, pause = (p["varianten"] for p in self.d["blatt"]["rechnen"]["plaetze"])
        zahl = lambda s: int(s.split()[0])
        for a, b, *_ in spaet:
            self.assertEqual(self.uhr(a)[1] - self.uhr(a)[0], zahl(b), a)
        for a, b, *_ in summe:
            self.assertEqual(sum(int(x) for x in re.findall(r"\d+", a)), zahl(b), a)
        for a, b, *_ in pause:
            self.assertEqual(self.uhr(a)[1] - self.uhr(a)[0] - 30, zahl(b), a)
        for f in self.d["test"]["wort"][0]:
            self.assertEqual(self.uhr(f[0])[1] - self.uhr(f[0])[0], int(f[1]), f[0])
        for f in self.d["test"]["wort"][3]:
            self.assertEqual(self.uhr(f[0])[1] - self.uhr(f[0])[2], int(f[1]), f[0])


TAGE = ("Montag", "Dienstag", "Mittwoch", "Donnerstag", "Freitag", "Samstag", "Sonntag")
MONATE = Kuendigung.MONATE


def spaeter(text, tage):
    """'Dienstag, 2. März' in 2027, some days later; the day of the week must be right too."""
    name, tag, monat = re.search(r"(\w+), (\d+)\. (\w+)", text).groups()
    d = datetime.date(2027, MONATE.index(monat) + 1, int(tag))
    assert TAGE[d.weekday()] == name, text
    d += datetime.timedelta(tage)
    return f"{d.day}. {MONATE[d.month - 1]}"


class Lektionen(unittest.TestCase):
    """Numbers and dates of more lessons, worked out again."""
    def lies(self, slug):
        d = druck.lese(next((SITE / "content").glob(f"*/{slug}.druck.yaml")))
        return [p["varianten"] for p in d["blatt"]["rechnen"]["plaetze"]], d["test"]

    @staticmethod
    def z(text):
        return [int(x.replace(".", "")) for x in re.findall(r"\d+(?:\.\d{3})*", str(text))]

    # one check per task 2 of a worksheet: numbers of the given text -> number of the result
    RECHNEN = {
        "echt-oder-fake": [lambda e, s: e / s] * 3,
        "lebenslauf": [None, lambda _, von, __, bis: bis - von + 1, None],
        "lebenslauf-verbessern": [lambda n: n * 8, lambda n: n / 10, lambda von, bis: bis - von + 1],
        "bewerbung-auf-knopfdruck": [lambda n: n * 30, lambda n: n - 1, lambda n: n * 3],
        "bewerbung-per-e-mail": [lambda n: n + 2, lambda n: n * 5, lambda n: n + 14],
        "vorstellungsgespraech": [lambda h, m: h * 60 + m - 10, lambda h, m: h * 60 + m - 50, lambda n: n * 100],
        "bewerbungshelfer": [lambda n: n - 3, lambda n: n * 4, lambda n: n - 3],
        "koerpersprache": [lambda n: n + 80, lambda n: n * 4, lambda n: n - 1],
        "briefe-von-behoerden": [None, lambda n: n + 14, lambda n: n - 3],
        "small-talk-und-puenktlichkeit": [None, lambda h, m: h * 60 + m + 25, lambda h, m: h * 60 + m - 5],
        "feste-und-traditionen": [lambda n: n - 4, lambda n: n * 16, lambda n: n * 3],
        "feedback": [lambda h, m: m, lambda n: n - 6, lambda n: n * 5],
        "mutterschutz-und-elternzeit": [lambda n: n - 13, lambda n: n * 0.65, lambda n: n - 5],
        "google-docs": [lambda n: 15 - n, lambda n: 30 - n, lambda n: n - 3],
        "ki-spielplatz": [lambda n: n + 2, lambda n: n * 15, lambda n: n / 2],
        "ki-im-alltag": [lambda n: n - 80, lambda n: n + 14, lambda n: n - 5],
        "bildungssystem": [lambda n: n + 3, lambda n: n * 10, lambda n: n * 5],
        "bildungswege": [lambda n: n * 4, lambda n: n + 3, lambda n: n * 7],
        "ausbildung-anerkennung-foerderung": [lambda n: n * 150, lambda n: 5 - n, lambda n: n / 2],
        "selbststaendig-werden": [lambda n: n * 30, lambda n: n - 900, lambda n: n + 300],
        "allein-oder-zusammen-gruenden": [lambda n: n / 4, lambda n: 5000 - n, lambda n: n],
        "gewerkschaften": [lambda n: n / 100, lambda n: n * 17, lambda n: n * 12],
    }

    def test_numbers_of_the_worksheets(self):
        for slug, regeln in self.RECHNEN.items():
            for regel, varianten in zip(regeln, self.lies(slug)[0]):
                for gegeben, ergebnis, *_ in varianten if regel else []:
                    soll = self.z(ergebnis)
                    zahlen = [int(x) for x in re.findall(r"\d+", gegeben)] if ":" in gegeben or slug == "lebenslauf" else self.z(gegeben)
                    if slug == "lebenslauf":
                        zahlen = [0, zahlen[0], 0, zahlen[1]]
                    self.assertEqual(regel(*zahlen), soll[0] * 60 + soll[1] if ":" in ergebnis else soll[0], f"{slug}: {gegeben}")

    def test_sums_in_the_reasons(self):
        """A reason like "5 mal 14." or "8 + 7 – 2." gives exactly the answer of its question."""
        gefunden = 0
        for datei in sorted((SITE / "content").glob("*/*.druck.yaml")):
            for platz in druck.lese(datei)["test"]["wort"]:
                for frage, antwort, _, warum in platz:
                    text = re.sub(r"(?<=\d)\.(?=\d{3})", "", warum.rstrip(".")).replace(",", ".")
                    for wort, zeichen in ((" mal ", "*"), (" geteilt durch ", "/"), (" – ", "-"), (" + ", "+")):
                        text = text.replace(wort, zeichen)
                    if not re.fullmatch(r"\d+(?:\.\d+)?(?:[-+*/]\d+(?:\.\d+)?)+", text) or not re.fullmatch(r"[\d.,]+", antwort):
                        continue
                    gefunden += 1
                    self.assertAlmostEqual(eval(text), float(antwort.replace(".", "").replace(",", ".")), msg=f"{datei.name}: {frage}")
        self.assertGreater(gefunden, 100)

    def test_times_in_the_reasons(self):
        """A reason like "9:00 minus 5 Minuten." or "8:20 und 15 Minuten." gives exactly the answer of its question."""
        gefunden = 0
        for datei in sorted((SITE / "content").glob("*/*.druck.yaml")):
            for frage, antwort, _, warum in (f for platz in druck.lese(datei)["test"]["wort"] for f in platz):
                m = re.fullmatch(r"(\d+):(\d\d)(?: Uhr)? (minus|und|–) (\d+) Minuten\.", warum)
                if m:
                    gefunden += 1
                    zeit = int(m[1]) * 60 + int(m[2]) + int(m[4]) * (1 if m[3] == "und" else -1)
                    self.assertEqual(f"{zeit // 60}:{zeit % 60:02}", antwort, f"{datei.name}: {frage}")
        self.assertGreater(gefunden, 15)

    def test_briefe_von_behoerden(self):
        """One month: same number, next month; two weeks: 14 days later, all in the same month here."""
        def spaeter(text, monate, tage):
            tag, monat = re.search(r"(\d+)\. (\w+)", text).groups()
            return f"{int(tag) + tage}. {MONATE[(MONATE.index(monat) + monate) % 12]}"
        (monat, wochen, _), t = self.lies("briefe-von-behoerden")
        for a, b, *_ in monat + [(f[0], f[1]) for f in t["wort"][0]]:
            self.assertEqual(spaeter(a, 1, 0), b, a)
        for a, b, *_ in wochen + [(f[0], f[1]) for f in t["wort"][1]]:
            self.assertEqual(spaeter(a, 0, 14), b, a)

    def test_small_talk_und_puenktlichkeit(self):
        """Half counts towards the next hour."""
        namen = ("null", "eins", "zwei", "drei", "vier", "fünf", "sechs", "sieben", "acht", "neun", "zehn", "elf", "zwölf")
        (halb, *_), t = self.lies("small-talk-und-puenktlichkeit")
        for a, b, *_ in halb:
            self.assertEqual(f"{namen.index(a.split()[1]) - 1}:30 Uhr", b, a)
        for frage, antwort, *_ in t["wort"][0] + t["wort"][1]:
            art, vor, stunde = re.match(r"„(Halb|Viertel)(?: (vor|nach))? (\w+)", frage).groups()
            n = namen.index(stunde)
            self.assertEqual(f"{n - 1}:30" if art == "Halb" else f"{n - 1}:45" if vor == "vor" else f"{n}:15", antwort, frage)

    def test_lebenslauf(self):
        """Months between two dates; the first and the last month count for a job, not for a gap."""
        monate = lambda text: [int(j) * 12 + MONATE.index(m) for m, j in re.findall(r"(\w+) (20\d\d)", text)]
        (arbeit, _, luecke), t = self.lies("lebenslauf")
        for a, b, *_ in arbeit:
            self.assertEqual(monate(a)[1] - monate(a)[0] + 1, self.z(b)[0], a)
        for a, b, *_ in luecke:
            self.assertEqual(monate(a)[1] - monate(a)[0] - 1, self.z(b)[0], a)
        for frage, antwort, *_ in t["wort"][0]:
            von, bis = (int(x) for x in re.findall(r"(\d\d)/", frage))
            self.assertEqual(bis - von + 1, int(antwort), frage)
        for frage, antwort, *_ in t["wort"][2]:
            von, bis = (int(x) for x in re.findall(r"\d\d\.(\d\d)\.", frage))
            self.assertEqual(bis - von - 1, int(antwort), frage)
        for frage, antwort, *_ in self.lies("lebenslauf-verbessern")[1]["wort"][3]:
            m = [int(j) * 12 + int(m) for m, j in re.findall(r"(\d\d)/(20\d\d)", frage)]
            self.assertEqual(m[2] - m[1] - 1, int(antwort), frage)

    def test_kuendigungsschutz(self):
        z = self.z
        (leute, klage, geld), t = self.lies("kuendigungsschutz")
        for a, b, *_ in leute:
            self.assertEqual(z(a)[0] + z(a)[1] / 2, z(b)[0], a)
        for a, b, *_ in klage + [(f[0], f[1]) for f in t["abc"][0]]:
            self.assertEqual(spaeter(a, 21), b, a)
        for a, b, *_ in geld + t["wort"][1]:
            self.assertEqual(z(a)[0] * z(a)[1] / 2, z(b)[0], a)
        for f in t["janein"][0]:
            voll, rest = z(f[0])[:2]
            self.assertEqual("ja" if voll + (0 if "Auszubildende" in f[0] else rest / 2) > 10 else "nein", f[1], f[0])
        namen = ("null", "eins", "zwei", "drei", "vier", "fünf", "sechs", "sieben", "acht", "neun", "zehn", "elf")
        for f in t["wort"][0]:
            voll, halb = (namen.index(x.lower()) for x in re.search(r"^(\w+) Leute in Vollzeit, (\w+) mit", f[0]).groups())
            self.assertEqual(voll + halb / 2, int(f[1]), f[0])

    def test_gmbh_ug_ag(self):
        z = self.z
        (ruecklage, dividende, pleite), t = self.lies("gmbh-ug-ag")
        for a, b, *_ in ruecklage + [(f[0], f[1]) for f in t["wort"][0]]:
            self.assertEqual(z(a)[0] / 4, z(b)[0], a)
        for a, b, *_ in dividende:
            self.assertEqual(z(a)[0] * 0.3, z(b)[0], a)
        for f in t["wort"][1]:
            self.assertEqual(z(f[0])[0] * z(f[0])[1] / 100, z(f[1])[0], f[0])
        for f in t["wort"][3]:
            self.assertEqual(z(f[0])[0] - z(f[0])[1], z(f[1])[0], f[0])
        for a, b, *_ in pleite:
            tag, monat = a.split(". ")
            self.assertEqual(f"{int(tag) + 21}. {monat}", b, a)
            self.assertLess(int(tag) + 21, 31, a)
        for f in t["wort"][4]:
            self.assertEqual(z(f[0])[0] + 21, int(f[1]), f[0])

    def test_pflichten_als_unternehmer(self):
        z = self.z
        (gewinn, steuer, lohn), t = self.lies("pflichten-als-unternehmer")
        for a, b, *_ in gewinn:
            self.assertEqual(4000 - z(a)[0], z(b)[0], a)
        for a, b, *_ in steuer:
            self.assertEqual(z(a)[0] - 100, z(b)[0], a)
        for a, b, *_ in lohn:
            self.assertAlmostEqual(z(a)[0] * 14.6, z(b)[0], msg=a)
        for f in t["wort"][0] + t["wort"][2]:
            self.assertEqual(z(f[0])[0] - z(f[0])[1], z(f[1])[0], f[0])
        for f in t["wort"][1]:
            self.assertEqual(z(f[0])[0] * 119, z(f[1])[0] * 100, f[0])
        for f in t["wort"][4]:
            self.assertAlmostEqual(z(f[0])[1] * 14.6, z(f[1])[0], msg=f[0])

    def test_firma_anmelden(self):
        z = self.z
        monate = "Januar Februar März April Mai Juni Juli August September Oktober November Dezember".split()
        plus = lambda tag, n: f"{tag.split()[0]} {monate[(monate.index(tag.split()[1]) + n) % 12]}"
        (finanzamt, umsatz, rente), t = self.lies("firma-anmelden")
        for a, b, *_ in finanzamt:
            self.assertEqual(plus(a, 1), b, a)
        for a, b, *_ in rente:
            self.assertEqual(plus(a, 3), b, a)
        for a, b, *_ in umsatz + [(f[0].split(" ein.")[0], f[1]) for f in t["wort"][3]]:
            self.assertEqual(z(a)[0] * 12, z(b)[0], a)
        for f in t["wort"][0]:
            self.assertEqual(z(f[0])[0] - z(f[0])[1], z(f[1])[0], f[0])
        for f, n in [(f, 1) for f in t["wort"][1]] + [(f, 3) for f in t["wort"][4]]:
            ziel = plus(re.search(r"\d+\. \w+", f[0])[0], n)
            self.assertEqual(ziel, f[1], f[0])
            self.assertEqual(f"{ziel.split()[0]}{monate.index(ziel.split()[1]) + 1}.", f[2], f[0])

    def test_betriebsrat(self):
        z = self.z
        (ja, woche, schutz), t = self.lies("betriebsrat")
        for a, b, *_ in ja + t["wort"][0]:
            self.assertEqual(z(a)[0] // 2 + 1, z(b)[0], a)
        for a, b, *_ in woche:
            self.assertEqual(spaeter(a, 7), b, a)
        for a, b, *_ in schutz:
            self.assertEqual((a.split()[0], int(a.split()[1]) + 1), (b.split()[0], int(b.split()[1])), a)
        groesse = ((20, 1), (50, 3), (100, 5), (200, 7), (400, 9))  # § 9 BetrVG
        for f in t["abc"][0]:
            self.assertEqual(next(m for bis, m in groesse if z(f[0])[0] <= bis), int(f[1]), f[0])
        for f in t["wort"][3]:
            jahr = next(x for x in z(f[0]) if x > 2000) if "." not in f[0] else int(re.search(r"20\d\d", f[0])[0])
            self.assertEqual(jahr + (1 if "Schutz" in f[0] else 4), int(f[1]), f[0])
        for f in t["wort"][4][1:]:
            self.assertEqual(z(f[0])[0] + 7, int(f[1]), f[0])

    def test_arbeitsvertrag(self):
        z = self.z
        (urlaub, lohn, frist), t = self.lies("arbeitsvertrag-und-lohnabrechnung")
        for a, b, *_ in urlaub + t["wort"][2]:
            self.assertEqual(z(a)[0] * 4, z(b)[0], a)
        for a, b, *_ in lohn + t["wort"][0]:
            self.assertEqual(z(a)[0], z(a)[1] * z(b)[0], a)
        for f in t["wort"][1]:
            self.assertEqual(z(f[0])[0] * z(f[0])[1], z(f[1])[0], f[0])
        for f in t["janein"][2]:
            brutto, stunden = z(f[0])[:2]
            self.assertEqual("ja" if brutto / stunden >= 14.6 else "nein", f[1], f[0])
        letzter = (31, 28, 31, 30, 31, 30, 31, 31, 30, 31, 30, 31)
        for a, b, *_ in frist:
            m = (MONATE.index(a.split()[1]) + 3) % 12
            self.assertEqual(f"{letzter[m]}. {MONATE[m]}", b, a)
        for f in t["abc"][5]:
            m = (MONATE.index(re.search(r"am \d+\. (\w+)", f[0])[1]) - 3) % 12
            self.assertEqual(f"Ende {MONATE[m]}", f[1], f[0])


if __name__ == "__main__":
    unittest.main()
