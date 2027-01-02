"""The tasks in a game (scene with "art" in an <slug>.abenteuer.yaml): one class per task. It checks the content of the scene and says it as
text for readers without JavaScript. The page runs the same tasks with the classes in assets/abenteuer-<art>.js.

A new task needs: a class here, a class in assets/abenteuer-<art>.js (extends Aufgabe) with a test of its rules, its steps in tests/spiel.cjs, and a
paragraph in CLAUDE.md. Nothing else has to be registered.
"""
import calendar
import itertools
import re
from datetime import date, timedelta

from kalender import LAENDER, MONATE, WOCHENTAGE, feiertage

REGIE = {"blick": {"an", "boden", "weg", "starr"}, "gesicht": {"laecheln", "ernst", "breit", "genervt"}, "haltung": {"aufrecht", "krumm", "hocke", "beugen"},
         "haende": {"offen", "geben", "tasche", "arme", "handy", "schulter", "zeigen"}, "abstand": {"arm", "nah", "weit"},
         "stimme": {"ruhig", "laut", "leise"}}  # settings of an actor; words and drawings: abenteuer-regie.js, pose() in abenteuer-bilder.js
KRAEFTE = ("mut", "geduld", "ordnung")
DINGE = set("handschuh stifte radierer schokolade seil ball kaffee hammer brokkoli brief buch schluessel ordner stempel mond sonne stern muenzen urkunde helm gruppe paket handy lupe klammer pfeife wurst glocke moehre blume ei laterne stiefel".split())  # abenteuer-bilder.js


class Aufgabe:
    """What all tasks share. A task sets art and, if needed, skript and gemeinsam_aus, and writes pruefe()."""
    art = ""             # its name in the YAML file
    skript = ""          # its script in assets/; "" means abenteuer-<art>.js, None that it is a part of abenteuer-spiele.js
    gemeinsam_aus = ""   # the key at the top of the YAML file whose content it uses, e.g. "team"
    ALLE = {}

    def __init_subclass__(cls):
        Aufgabe.ALLE[cls.art] = cls

    def __init__(self, s, wo, spiel, txt, ort, fail):
        """s: the scene; wo: how error messages name it; spiel: the whole file; txt, ort, fail: check a text, check a place, stop the build."""
        self.s, self.wo, self.txt, self.ort, self.fail = s, wo, txt, ort, fail
        self.gemeinsam = spiel.get(self.gemeinsam_aus)

    @classmethod
    def lies(cls, s, wo, spiel, txt, ort, fail):
        """Checks the task of a scene and returns its text version, a list of lines."""
        if s["art"] not in cls.ALLE:
            fail(f"{wo}: unknown 'art' ({', '.join(cls.ALLE)})")
        txt(s.get("frage"), f"{wo}: 'frage'")
        return cls.ALLE[s["art"]](s, wo, spiel, txt, ort, fail).pruefe()

    @classmethod
    def skripte(cls, seite):
        """The scripts that a finished page needs for its tasks."""
        return [a.skript or f"abenteuer-{a.art}.js" for a in cls.ALLE.values() if a.skript is not None and f"&quot;art&quot;:&quot;{a.art}&quot;" in seite]

    def paarliste(self, key, von, bis):
        x = self.s.get(key)
        if not isinstance(x, list) or not von <= len(x) <= bis:
            self.fail(f"{self.wo}: '{key}' needs {von} to {bis} entries")
        return x

    def pruefe(self):
        raise NotImplementedError


class Sammeln(Aufgabe):
    """things lie around in the place: take or leave."""
    art = "sammeln"
    skript = None

    def pruefe(self):
        s, wo, txt, ort, fail, paarliste = self.s, self.wo, self.txt, self.ort, self.fail, self.paarliste
        for key in ("wahl", "ja", "nein", "tasche"):
            txt(s.get(key), f"{wo}: '{key}'")
        for x in paarliste("dinge", 4, 10):
            for key in ("name", "text"):
                txt(x.get(key), f"{wo}: dinge: '{key}'")
            if x.get("bild") not in DINGE:
                fail(f"{wo}: 'bild' must be one of {', '.join(sorted(DINGE))}")
            ort(x.get("bei"), f"{wo}: {x['name']}", frei=True)
        return [f"{x['name']}: {s['ja'] if x.get('gut') else s['nein']}. {x['text']}" for x in s["dinge"]]


class Fangen(Aufgabe):
    """catch the right falling words."""
    art = "fangen"
    skript = None

    def pruefe(self):
        s, wo, txt, fail, paarliste = self.s, self.wo, self.txt, self.fail, self.paarliste
        for x in paarliste("faellt", 6, 16):
            if len(txt(x.get("text"), f"{wo}: faellt: 'text'")) > 16:
                fail(f"{wo}: '{x['text']}' is too long to fall (at most 16 characters)")
        return ["Richtig: " + ", ".join(x["text"] for x in s["faellt"] if x.get("gut")),
                "Falsch: " + ", ".join(x["text"] for x in s["faellt"] if not x.get("gut"))]


class Verbinden(Aufgabe):
    """wire pairs."""
    art = "verbinden"
    skript = None

    def pruefe(self):
        s, wo, txt, fail, paarliste = self.s, self.wo, self.txt, self.fail, self.paarliste
        txt(s.get("fertig"), f"{wo}: 'fertig'")
        for x in paarliste("paare", 3, 6):
            if not isinstance(x, list) or len(x) != 2:
                fail(f"{wo}: every entry of 'paare' is [left, right]")
            for t in x:
                txt(t, f"{wo}: paare")
        return [f"{a} – {b}" for a, b in s["paare"]]


class Verteidigen(Aufgabe):
    """helpers, doubts and cards stand once in "verteidigung"; each level names what it uses."""
    art = "verteidigen"
    skript = "abenteuer-verteidigung.js"
    gemeinsam_aus = "verteidigung"

    def pruefe(self):
        s, wo, txt, fail, gemeinsam, paarliste = self.s, self.wo, self.txt, self.fail, self.gemeinsam, self.paarliste
        if not isinstance(gemeinsam, dict) or not all(isinstance(gemeinsam.get(k), dict) for k in ("boss", "helfer", "zweifel")) or not isinstance(gemeinsam.get("karten"), list):
            fail(f"{wo}: the game needs 'verteidigung' with boss, helfer, zweifel and karten")
        helfer, zweifel = gemeinsam["helfer"], gemeinsam["zweifel"]
        for key in ("name", "text"):
            txt(gemeinsam["boss"].get(key), f"verteidigung: boss: '{key}'")
        for h in paarliste("helfer", 2, 8):
            if h not in helfer:
                fail(f"{wo}: unknown helper {h}")
            for key in ("name", "antwort"):
                txt(helfer[h].get(key), f"verteidigung: {h}: '{key}'")
            if helfer[h].get("bild") not in DINGE or not isinstance(helfer[h].get("preis"), int) or helfer[h].get("gegen") not in (*zweifel, "alle"):
                fail(f"verteidigung: {h} needs bild ({', '.join(sorted(DINGE))}), preis (number) and gegen (a kind of doubt, or alle)")
        s["helfer"] = {h: helfer[h] for h in s["helfer"]}
        arten = {h["gegen"] for h in s["helfer"].values()}
        zuletzt = 0
        for p in paarliste("plan", 4, 30):
            if not isinstance(p, list) or len(p) != 3 or not isinstance(p[0], int) or p[0] < max(1, zuletzt) or p[1] not in range(4):
                fail(f"{wo}: 'plan' needs [turn, row 0 to 3, kind of doubt], in order of the turns: {p}")
            if p[2] != "boss" and p[2] not in arten:
                fail(f"{wo}: no helper of this level stops '{p[2]}'")
            zuletzt = p[0]
        s["zweifel"] = {a: [txt(t, f"verteidigung: zweifel {a}") for t in zweifel[a]] for a in sorted(arten - {"alle"})}
        if not isinstance(s.get("wissen"), int) or not isinstance(s.get("stufe"), int):
            fail(f"{wo}: 'wissen' (knowledge at the start) and 'stufe' (which cards) must be numbers")
        s["boss"] = gemeinsam["boss"]
        s["viele"] = txt(gemeinsam.get("viele", "Zweifel"), "verteidigung: 'viele'")  # any other word than "Zweifel": red imps
        s["karten"] = []
        for k in gemeinsam["karten"]:
            txt(k.get("frage"), "verteidigung: karten: 'frage'")
            txt(k.get("warum"), "verteidigung: karten: 'warum'")
            if not isinstance(k.get("antworten"), list) or len(k["antworten"]) != 3 or not all(isinstance(a, str) and a.strip() for a in k["antworten"]):
                fail(f"verteidigung: '{k['frage']}' needs three 'antworten', the right one first")
            if k.get("stufe") == s["stufe"]:
                s["karten"].append({key: k[key] for key in ("frage", "antworten", "warum")})
        if len(s["karten"]) < 6:
            fail(f"{wo}: needs at least 6 cards with stufe: {s['stufe']}")
        return ([f"„{t}“ – {h['name']}: {h['antwort']}" for h in s["helfer"].values() if h["gegen"] != "alle" for t in s["zweifel"][h["gegen"]][:2]]
                + [f"{k['frage']} – {k['antworten'][0]}. {k['warum']}".replace("..", ".") for k in s["karten"]])


class Wuerfeln(Aufgabe):
    """rounds against somebody; dice, backpack and cookies stand once in "wuerfel"."""
    art = "wuerfeln"
    skript = "abenteuer-wuerfel.js"
    gemeinsam_aus = "wuerfel"

    def pruefe(self):
        s, wo, txt, fail, gemeinsam, paarliste = self.s, self.wo, self.txt, self.fail, self.gemeinsam, self.paarliste
        if not isinstance(gemeinsam, dict) or not isinstance(gemeinsam.get("rucksack"), dict) or not isinstance(gemeinsam.get("kekse"), int):
            fail(f"{wo}: the game needs 'wuerfel' with kekse (number) and rucksack ({{id: {{name, bild}}}})")
        if s.get("kulisse") not in ("wald", "fluss", "burg", "zirkus", "western", "gericht"):
            fail(f"{wo}: 'kulisse' must be wald, fluss, burg, zirkus, western or gericht")
        lesen = []
        for r in paarliste("runden", 3, 7):
            for key in ("sagt", "klappt", "daneben", "darum"):
                txt(r.get(key), f"{wo}: runden: '{key}'")
            wege = r.get("wege")
            if not isinstance(wege, list) or len(wege) != 3 or [w.get("gut") for w in wege].count(2) != 1 or any(w.get("gut") not in (0, 1, 2) or w.get("kraft") not in KRAEFTE for w in wege):
                fail(f"{wo}: every round needs three 'wege' with kraft ({', '.join(KRAEFTE)}) and gut: one is 2 (right), the others 1 (possible) or 0 (wrong)")
            for w in wege:
                txt(w.get("text"), f"{wo}: wege: 'text'")
            for h in r.setdefault("hilft", []):
                if h not in gemeinsam["rucksack"]:
                    fail(f"{wo}: 'hilft' names something that is not in the backpack: {h}")
            lesen.append(f"{r['sagt']} – {next(w['text'] for w in wege if w['gut'] == 2)} {r['darum']}")
        return lesen


class Akte(Aufgabe):
    """an advert or message: find the clues, check the company, stamp it ECHT or FAKE."""
    art = "akte"

    def pruefe(self):
        s, wo, txt, fail, paarliste = self.s, self.wo, self.txt, self.fail, self.paarliste
        for key in ("kopf", "loesung"):
            txt(s.get(key), f"{wo}: '{key}'")
        for z in paarliste("zeilen", 4, 9):
            for key in ("text", "grund"):
                txt(z.get(key), f"{wo}: zeilen: '{key}'")
        for q in paarliste("wege", 2, 4):
            for key in ("name", "fund"):
                txt(q.get(key), f"{wo}: wege: '{key}'")
        if s.get("brief", True) is not True:
            fail(f"{wo}: 'brief' can only be true (a letter: stamps IN ORDNUNG and FEHLER)")
        gut, schlecht, fund = ("IN ORDNUNG", "FEHLER", "Fehler") if s.get("brief") else ("ECHT", "FAKE", "Spur")
        if not isinstance(s.get("echt"), bool) or not isinstance(s.get("zeit"), int) or not 1 <= s["zeit"] <= len(s["wege"]):
            fail(f"{wo}: needs 'echt' (true or false) and 'zeit' (how many of the 'wege' one may use)")
        return ([f"{s['kopf']}: „" + " ".join(z["text"] for z in s["zeilen"]) + "“"]
                + [f"{fund}: {z['text']} – {z['grund']}" for z in s["zeilen"] if z.get("spur")]
                + [f"{q['name']}: {q['fund']}" for q in s["wege"]] + [f"Stempel: {gut if s['echt'] else schlecht}. {s['loesung']}"])


class Programm(Aufgabe):
    """put commands into the right order; a robot carries them out literally."""
    art = "programm"

    def pruefe(self):
        s, wo, txt, paarliste = self.s, self.wo, self.txt, self.paarliste
        txt(s.get("fertig"), f"{wo}: 'fertig'")
        for key in ("fuehrt", "plan"):  # optional: who carries the plan out (der Roboter) and what it is called (Programm)
            if key in s:
                txt(s[key], f"{wo}: '{key}'")
        for i, x in enumerate(paarliste("schritte", 4, 7)):
            for key in ("text", "tut", "zufrueh")[:3 if i else 2]:  # the first step can never come too early
                txt(x.get(key), f"{wo}: schritte: '{key}'")
        for x in paarliste("fallen", 1, 3):
            for key in ("text", "panne"):
                txt(x.get(key), f"{wo}: fallen: '{key}'")
        return ([f"Befehl {i}: {x['text']}. {x['tut']}" for i, x in enumerate(s["schritte"], 1)]
                + [f"Nicht gut: {x['text']}. {x['panne']}" for x in s["fallen"]])


class Graben(Aufgabe):
    """an excavation: stations of a CV into layers, the newest on top; then find and explain the gap."""
    art = "graben"

    def pruefe(self):
        s, wo, txt, fail, paarliste = self.s, self.wo, self.txt, self.fail, self.paarliste
        def monate(zeit):
            m = re.fullmatch(r"(\d\d)/(\d{4}) – (?:(\d\d)/(\d{4})|heute)", str(zeit))
            if not m or not 1 <= int(m.group(1)) <= 12 or not 1 <= int(m.group(3) or 1) <= 12:
                fail(f"{wo}: 'zeit' must look like \"03/2021 – 02/2025\" or \"03/2021 – heute\": {zeit}")
            return int(m.group(2)) * 12 + int(m.group(1)), int(m.group(4)) * 12 + int(m.group(3)) if m.group(3) else 10 ** 6
        zeiten = []
        for f in paarliste("funde", 4, 7):
            txt(f.get("text"), f"{wo}: funde: 'text'")
            if f.get("bild") not in DINGE:
                fail(f"{wo}: 'bild' must be one of {', '.join(sorted(DINGE))}")
            zeiten.append(monate(f.get("zeit")))
            if zeiten[-1][0] > zeiten[-1][1]:
                fail(f"{wo}: '{f['zeit']}' ends before it begins")
        if [z[0] for z in zeiten] != sorted({z[0] for z in zeiten}, reverse=True):
            fail(f"{wo}: 'funde' must stand in the right order: what began last comes first")
        for f in paarliste("keller", 2, 4):
            for key in ("text", "grund"):
                txt(f.get(key), f"{wo}: keller: '{key}'")
        luecken = [i for i in range(len(zeiten) - 1) if zeiten[i][0] - zeiten[i + 1][1] - 1 > 3]
        x = s.get("luecke")
        if len(luecken) != (1 if x else 0):
            fail(f"{wo}: the dates have {len(luecken)} gaps of more than 3 months; there must be exactly one with 'luecke', none without")
        lesen = [f"{f['zeit']}: {f['text']}" for f in s["funde"]]
        if x:
            i = luecken[0]
            txt(x.get("frage"), f"{wo}: luecke: 'frage'")
            if monate(x.get("zeit")) != (zeiten[i + 1][1] + 1, zeiten[i][0] - 1):
                fail(f"{wo}: luecke: 'zeit' must be the time without a station, between {s['funde'][i + 1]['zeit']} and {s['funde'][i]['zeit']}")
            if not isinstance(x.get("wege"), list) or len(x["wege"]) != 3 or [bool(q.get("gut")) for q in x["wege"]].count(True) != 1:
                fail(f"{wo}: luecke: 'wege' needs three ways to fill the gap, one of them 'gut: true'")
            for q in x["wege"]:
                for key in ("text", "darum"):
                    txt(q.get(key), f"{wo}: luecke: wege: '{key}'")
            gut = next(q for q in x["wege"] if q.get("gut"))
            lesen.insert(i + 1, f"{x['zeit']}: {gut['text']} (Das war die Lücke. {gut['darum']})")
        else:
            txt(s.get("fertig"), f"{wo}: 'fertig'")
        return lesen + [f"Bleibt draußen: {f['text']} – {f['grund']}" for f in s["keller"]]


class Regie(Aufgabe):
    """a silent film: set the body language of an actor, film it, see what the other person understood."""
    art = "regie"

    def pruefe(self):
        s, wo, txt, fail, paarliste = self.s, self.wo, self.txt, self.fail, self.paarliste
        if s.get("kulisse") not in ("buero", "laden", "buehne"):
            fail(f"{wo}: 'kulisse' must be buero, laden or buehne")
        if s.get("mimik", "ernst") not in REGIE["gesicht"]:
            fail(f"{wo}: 'mimik' (face of the partner) must be one of {', '.join(sorted(REGIE['gesicht']))}")
        txt(s.get("titel"), f"{wo}: 'titel' (the card of the silent film)")
        lesen = []
        for r in paarliste("regler", 3, 6):
            sonst = r.get("sonst")
            if r.get("was") not in REGIE or not isinstance(sonst, dict) or len(sonst) != 2 or len({r.get("gut"), *sonst} & REGIE[r["was"]]) != 3:
                fail(f"{wo}: every one of the 'regler' needs was ({', '.join(REGIE)}), gut (the right option) and sonst (two other options with their reason)")
            for t in (r.get("darum"), *sonst.values()):
                txt(t, f"{wo}: regler: {r['was']}: a reason")
            lesen.append(f"{r['was'].replace('haende', 'Hände').capitalize()}: {r['darum']}")
        return lesen + [f"Im Film steht: {s['titel']}"]


class Abrechnen(Aufgabe):
    """payday: which lines of the slip and of the own time sheet count? The balance shows it."""
    art = "abrechnen"

    def pruefe(self):
        s, wo, txt, fail, paarliste = self.s, self.wo, self.txt, self.fail, self.paarliste
        for key in ("waehrung", "zettel", "eigene", "sagen"):
            txt(s.get(key), f"{wo}: '{key}'")
        if s.get("kulisse", "hoehle") not in ("hoehle", "lager"):
            fail(f"{wo}: 'kulisse' must be hoehle or lager")
        for q in paarliste("posten", 5, 10):
            for key in ("text", "grund"):
                txt(q.get(key), f"{wo}: posten: '{key}'")
            if type(q.get("betrag")) is not int or not q["betrag"] or type(q.get("gut")) is not bool:
                fail(f"{wo}: posten: '{q['text']}' needs betrag (a whole number, not 0) and gut (true or false)")
        beutel, soll = sum(q["betrag"] for q in s["posten"] if not q.get("vergessen")), sum(q["betrag"] for q in s["posten"] if q["gut"])
        if not 0 < beutel <= soll or all(q["gut"] for q in s["posten"]):
            fail(f"{wo}: the bag ({beutel}) must not hold more than what is right ({soll}), and at least one line must not count")
        if not isinstance(s.get("wege"), list) or len(s["wege"]) != 3 or [bool(q.get("gut")) for q in s["wege"]].count(True) != 1:
            fail(f"{wo}: 'wege' needs three ways to say it, one of them 'gut: true'")
        for q in s["wege"]:
            for key in ("text", "darum"):
                txt(q.get(key), f"{wo}: wege: '{key}'")
        gut = next(q for q in s["wege"] if q.get("gut"))
        return [f"{q['text']} ({q['betrag']:+d}): {'zählt' if q['gut'] else 'zählt nicht'}. {q['grund']}".replace("(-", "(−") for q in s["posten"]] \
            + [f"Im Beutel: {beutel} {s['waehrung']}. Richtig: {soll} {s['waehrung']}.", f"{gut['text']} – {gut['darum']}"]


class Kasse(Aufgabe):
    """pay day: who may take money from the gross pay? what is left is the net pay."""
    art = "kasse"
    gemeinsam_aus = "kasse"

    def pruefe(self):
        s, wo, txt, fail, gemeinsam, paarliste = self.s, self.wo, self.txt, self.fail, self.gemeinsam, self.paarliste
        if s.get("kulisse") not in ("kajuete", "insel", "deck", "feld", "ufo", "waschanlage"):
            fail(f"{wo}: 'kulisse' must be kajuete, insel, deck, feld, ufo or waschanlage")
        if not isinstance(s.get("lohn"), int) or not 500 <= s["lohn"] <= 9000:
            fail(f"{wo}: 'lohn' must be a whole number from 500 to 9000")
        for t in (s.get("fertig"), *paarliste("zettel", 2, 6)):
            txt(t, f"{wo}: 'fertig' and 'zettel'")
        boten = (gemeinsam or {}).get("boten", {})
        for k in paarliste("kommt", 5, 10):
            for key in ("was", "sagt", "darum"):
                txt(k.get(key), f"{wo}: kommt: '{key}'")
            if k.get("wer") not in boten or not isinstance(k.get("betrag"), int) or not isinstance(k.get("recht"), bool):
                fail(f"{wo}: kommt: '{k['was']}' needs wer ({', '.join(boten)}), betrag (whole number) and recht (true or false)")
        if len({k["recht"] for k in s["kommt"]}) != 2:
            fail(f"{wo}: 'kommt' needs people who may take money and people who may not")
        netto = s["lohn"] - sum(k["betrag"] for k in s["kommt"] if k["recht"])
        if netto <= 0 or not isinstance(s.get("falsch"), list) or len(s["falsch"]) != 2 or len({netto, *s["falsch"]}) != 3 or not all(isinstance(n, int) for n in s["falsch"]):
            fail(f"{wo}: 'falsch' needs two other numbers than the right rest ({netto})")
        punkt = lambda n: f"{n:,}".replace(",", ".")
        worte = (gemeinsam or {}).get("worte")
        ja, nein, muenzen = ("Ja, das wird bezahlt", "Nein", worte["muenzen"]) if worte else ("Wird abgezogen", "Wird nicht abgezogen", "Münzen")
        return [f"{k['was']}: {punkt(k['betrag'])}. {ja if k['recht'] else nein}. {k['darum']}" for k in s["kommt"]] \
            + [f"Es bleiben {punkt(netto)} von {punkt(s['lohn'])} {muenzen}. {s['fertig']}"]


class Pfiff(Aufgabe):
    """referee at work: no card, a warning or dismissal possible? the same rules as karte() in abenteuer-pfiff.js."""
    art = "pfiff"
    gemeinsam_aus = "team"

    def pruefe(self):
        s, wo, txt, fail, gemeinsam, paarliste = self.s, self.wo, self.txt, self.fail, self.gemeinsam, self.paarliste
        if s.get("kulisse") not in ("rasen", "kabine", "flutlicht"):
            fail(f"{wo}: 'kulisse' must be rasen, kabine or flutlicht")
        txt(s.get("fertig"), f"{wo}: 'fertig'")
        team, heft, karten, zeilen = gemeinsam or {}, set(), [], []
        for k in s.get("heft") or []:
            txt(k.get("was"), f"{wo}: heft: 'was'")
            if k.get("wer") not in team or not k.get("thema"):
                fail(f"{wo}: heft: needs wer ({', '.join(team)}) and thema")
            heft.add((k["wer"], k["thema"]))
            zeilen.append(f"Schon im Notizbuch: {team[k['wer']]['name']}: {k['was']}")
        for f in paarliste("faelle", 5, 10):
            for key in ("was", "darum"):
                txt(f.get(key), f"{wo}: faelle: '{key}'")
            if f.get("wer") not in team or f.get("karte") not in ("keine", "gelb", "rot"):
                fail(f"{wo}: faelle: '{f['was']}' needs wer ({', '.join(team)}) and karte (keine, gelb or rot)")
            wieder = (f["wer"], f.get("thema")) in heft
            soll = "keine" if not f.get("thema") or f.get("vorbei") else "rot" if f.get("schwer") or wieder else "gelb"
            if soll != f["karte"]:
                fail(f"{wo}: faelle: '{f['was']}' says {f['karte']}, but by thema, schwer, vorbei and the notebook it is {soll}")
            if soll == "gelb":
                txt(f.get("notiz"), f"{wo}: faelle: 'notiz' (line for the notebook)")
                heft.add((f["wer"], f["thema"]))
            if "saetze" in f:
                if soll != "gelb" or not isinstance(f["saetze"], list) or len(f["saetze"]) != 3:
                    fail(f"{wo}: faelle: 'saetze' needs three sentences for a yellow card, the right one first")
                for t in (*f["saetze"], f.get("satzdarum")):
                    txt(t, f"{wo}: faelle: 'saetze' and 'satzdarum'")
            karten.append(soll)
            zeilen.append(f"{team[f['wer']]['name']}: {f['was']} – {dict(keine='Keine Karte', gelb='Gelbe Karte (Abmahnung)', rot='Rote Karte (Kündigung möglich)')[soll]}. {f['darum']}"
                          + (f" So steht es in der Abmahnung: {f['saetze'][0]}" if "saetze" in f else ""))
        if len(set(karten)) != 3:
            fail(f"{wo}: 'faelle' needs cases for all three: keine, gelb and rot")
        return zeilen + [s["fertig"]]


class Sitzung(Aufgabe):
    """a meeting of the works council: step of the ladder, four doubts, the wording, the vote (abenteuer-sitzung.js)."""
    art = "sitzung"
    gemeinsam_aus = "team"

    def pruefe(self):
        s, wo, txt, fail, gemeinsam, paarliste = self.s, self.wo, self.txt, self.fail, self.gemeinsam, self.paarliste
        team = gemeinsam or {}
        if s.get("kulisse") not in ("werkstatt", "stube", "stall"):
            fail(f"{wo}: 'kulisse' must be werkstatt, stube or stall")
        if s.get("stufe") not in (1, 2, 3):
            fail(f"{wo}: 'stufe' must be 1 (information), 2 (Mitwirkung) or 3 (Mitbestimmung)")
        for key in ("plan", "stufedarum", "beschlussdarum"):
            txt(s.get(key), f"{wo}: '{key}'")
        drei = lambda x, was: [txt(t, f"{wo}: {was}") for t in x] if isinstance(x, list) and len(x) == 3 and len(set(map(str, x))) == 3 \
            else fail(f"{wo}: {was} needs three different sentences, the right one first")
        runde = paarliste("runde", 4, 4)
        if any(r.get("wer") not in team for r in runde) or len({r["wer"] for r in runde}) != 4:
            fail(f"{wo}: 'runde' needs four different people ('wer') from team ({', '.join(team)})")
        for r in runde:
            for key in ("sagt", "darum"):
                txt(r.get(key), f"{wo}: runde: {r['wer']}: '{key}'")
            drei(r.get("wege"), f"runde: {r['wer']}: 'wege'")
        drei(s.get("beschluss"), "'beschluss'")
        if not isinstance(s.get("fertig"), list) or len(s["fertig"]) != 2:
            fail(f"{wo}: 'fertig' needs two texts: with a majority and without")
        for t in s["fertig"]:
            txt(t, f"{wo}: 'fertig'")
        return [f"Der Plan: {s['plan']}", f"Stufe {s['stufe']}, {('Information', 'Mitwirkung', 'Mitbestimmung')[s['stufe'] - 1]}: {s['stufedarum']}"] \
            + [f"{team[r['wer']]['name']}: {r['sagt']} – {r['wege'][0]} {r['darum']}" for r in runde] + [f"Der Beschluss: {s['beschluss'][0]} {s['beschlussdarum']}", s["fertig"][0]]


class Kochen(Aufgabe):
    """angry words become feedback: taste, three things into the pot, the four ears (abenteuer-kochen.js)."""
    art = "kochen"
    gemeinsam_aus = "team"

    def pruefe(self):
        s, wo, txt, fail, gemeinsam, paarliste = self.s, self.wo, self.txt, self.fail, self.gemeinsam, self.paarliste
        team, ohren = gemeinsam or {}, {"sach": "Sach-Ohr", "selbst": "Selbstkundgabe-Ohr", "beziehung": "Beziehungs-Ohr", "appell": "Appell-Ohr"}
        if s.get("kulisse") not in ("kueche", "riff", "muschel"):
            fail(f"{wo}: 'kulisse' must be kueche, riff or muschel")
        if s.get("von") not in team or s.get("an") not in team or s["von"] == s["an"]:
            fail(f"{wo}: 'von' and 'an' must be two different people of team ({', '.join(team)})")
        txt(s.get("fertig"), f"{wo}: 'fertig'")
        roh, toepfe, ohr = paarliste("roh", 4, 8), paarliste("toepfe", 3, 3), s.get("ohr") or {}
        for r in roh:
            for key in ("text", "grund"):
                txt(r.get(key), f"{wo}: roh: '{key}'")
        if not 2 <= sum(r.get("scharf") is True for r in roh) <= len(roh) - 2:
            fail(f"{wo}: 'roh' needs at least two parts with scharf: true and two without")
        for q in toepfe:
            txt(q.get("darum"), f"{wo}: toepfe: 'darum'")
            if not isinstance(q.get("wege"), list) or len(q["wege"]) != 3 or len(set(map(str, q["wege"]))) != 3:
                fail(f"{wo}: toepfe: 'wege' needs three different sentences, the right one first")
        for key in ("sagt", "darum"):
            txt(ohr.get(key), f"{wo}: ohr: '{key}'")
        if ohr.get("was") not in ohren:
            fail(f"{wo}: ohr: 'was' must be one of {', '.join(ohren)}")
        return [f"{team[s['von']]['name']}: {' '.join(r['text'] for r in roh)}", "Zu scharf: " + "; ".join(f"{r['text']} ({r['grund']})" for r in roh if r.get("scharf"))] \
            + [f"{name}: {q['wege'][0]} {q['darum']}" for name, q in zip(("Beobachtung", "Wirkung", "Wunsch"), toepfe)] \
            + [f"{team[s['an']]['name']}: {ohr['sagt']} Gehört mit dem {ohren[ohr['was']]}: {ohr['darum']}", s["fertig"]]


class Tarif(Aufgabe):
    """collective bargaining: questions about the rules, then a package (abenteuer-tarif.js, same rules)."""
    art = "tarif"
    gemeinsam_aus = "team"

    def pruefe(self):
        s, wo, txt, fail, gemeinsam, paarliste = self.s, self.wo, self.txt, self.fail, self.gemeinsam, self.paarliste
        team = gemeinsam or {}
        if s.get("kulisse") not in ("zelt", "tempel", "palast"):
            fail(f"{wo}: 'kulisse' must be zelt, tempel or palast")
        if s.get("gegner") not in team:
            fail(f"{wo}: 'gegner' must be one of team ({', '.join(team)})")
        for key in ("zuteuer", "fertig"):
            txt(s.get(key), f"{wo}: '{key}'")
        fragen, themen, leute = paarliste("fragen", 2, 4), paarliste("themen", 2, 4), paarliste("mitglieder", 4, 4)
        for f in fragen:
            for key in ("sagt", "darum"):
                txt(f.get(key), f"{wo}: fragen: '{key}'")
            if not isinstance(f.get("wege"), list) or len(set(map(str, f["wege"]))) != 3 or len(f["wege"]) != 3:
                fail(f"{wo}: fragen: 'wege' needs three different answers, the right one first")
        for t in themen:
            st, ko = t.get("stufen"), t.get("kosten")
            txt(t.get("name"), f"{wo}: themen: 'name'")
            if not isinstance(st, list) or not 3 <= len(st) <= 4 or not isinstance(ko, list) or len(ko) != len(st) or ko[0] != 0 or any(not isinstance(k, int) for k in ko) or sorted(set(ko)) != ko:
                fail(f"{wo}: themen: '{t['name']}' needs 3 or 4 'stufen' and as many 'kosten' (whole numbers, rising from 0)")
        if len({m.get("wer") for m in leute} & set(team)) != 4 or s["gegner"] in {m["wer"] for m in leute}:
            fail(f"{wo}: 'mitglieder' needs four different people ('wer') from team, without the 'gegner'")
        for m in leute:
            txt(m.get("sagt"), f"{wo}: mitglieder: {m['wer']}: 'sagt'")
            if not isinstance(m.get("will"), list) or not m["will"] or not all(isinstance(q, list) and len(q) == 2 and 0 <= q[0] < len(themen) and 1 <= q[1] < len(themen[q[0]]["stufen"]) for q in m["will"]):
                fail(f"{wo}: mitglieder: {m['wer']}: 'will' needs pairs [topic, step], both counted from 0, the step at least 1")
        if not isinstance(s.get("kasse"), int) or not 5 <= s["kasse"] <= 24:
            fail(f"{wo}: 'kasse' must be 5 to 24 sacks")
        ja = lambda p: sum(all(p[i] >= ab for i, ab in m["will"]) for m in leute)
        preis = lambda p: sum(t["kosten"][i] for t, i in zip(themen, p))
        gut = [p for p in itertools.product(*[range(len(t["stufen"])) for t in themen]) if preis(p) <= s["kasse"] and ja(p) >= 3]
        if not 1 <= len(gut) <= 3 or any(ja(p) == 4 for p in gut):
            fail(f"{wo}: {len(gut)} packages work; there must be 1 to 3, and none may please all four members")
        p = min(gut, key=preis)
        s["paket"] = p  # for the tests
        return [f"{team[s['gegner']]['name']}: {f['sagt']} – {f['wege'][0]} {f['darum']}" for f in fragen] + [f"{team[m['wer']]['name']}: {m['sagt']}" for m in leute] \
            + ["Dieses Paket geht: " + "; ".join(f"{t['name']}: {t['stufen'][i]}" for t, i in zip(themen, p)) + f". Es kostet {preis(p)} von {s['kasse']} Säcken.", s["fertig"]]


class Schicht(Aufgabe):
    """a shift plan that must follow the law; the same rules as fehler() in abenteuer-schicht.js."""
    art = "schicht"

    def pruefe(self):
        s, wo, txt, fail, paarliste = self.s, self.wo, self.txt, self.fail, self.paarliste
        zeit = lambda t: int(t.split(":")[0]) * 60 + int(t.split(":")[1]) if re.fullmatch(r"\d{1,2}:(00|15|30|45)", str(t)) \
            else fail(f"{wo}: '{t}' must be a time in quotes in steps of 15 minutes, e.g. \"9:30\"")
        if s.get("wetter") not in ("regen", "schnee", "regenbogen"):
            fail(f"{wo}: 'wetter' must be regen, schnee or regenbogen")
        arbeit = s.get("arbeit")
        if not isinstance(arbeit, (int, float)) or not 4 <= arbeit <= 10 or arbeit * 4 % 1:
            fail(f"{wo}: 'arbeit' must be 4 to 10 hours")
        for t in (s.get("fertig"), *paarliste("wuensche", 2, 6)):
            txt(t, f"{wo}: 'fertig' and 'wuensche'")
        pausen, sperre, bis, frueh = paarliste("pausen", 1, 2), s.get("sperre"), zeit(s.get("bis")), 240
        for x in pausen:
            zeit(x.get("ab"))
            if x.get("lang") not in (0, 15, 30, 45, 60):
                fail(f"{wo}: pausen: 'lang' must be 0, 15, 30, 45 or 60 minutes")
        if sperre:
            txt(sperre.get("warum"), f"{wo}: sperre: 'warum'")
            sperre = (zeit(sperre.get("von")), zeit(sperre.get("bis")))
        if "gestern" in s:
            frueh = max(frueh, zeit(s["gestern"]) - 13 * 60)

        def passt(beginn, plan):
            plan = sorted(x for x in plan if x[1])
            schluss, summe = beginn + arbeit * 60 + sum(x[1] for x in plan), sum(x[1] for x in plan)
            if beginn < frueh or schluss > bis or summe < (45 if arbeit > 9 else 30 if arbeit > 6 else 0):
                return False
            ab = beginn
            for a, l in plan:
                if a <= beginn or a + l >= schluss or a < ab or a - ab > 360 or sperre and a < sperre[1] and a + l > sperre[0]:
                    return False
                ab = a + l
            return schluss - ab <= 360
        if passt(zeit(s.get("beginn")), [(zeit(x["ab"]), x["lang"]) for x in pausen]):
            fail(f"{wo}: the plan is right from the start; there must be something to do")
        summe = 45 if arbeit > 9 else 30 if arbeit > 6 else 0
        teile = [[summe]] + ([[summe - 15, 15], [15, summe - 15]] if len(pausen) == 2 and summe else [])
        loesung = next(((b, list(zip((x, y), t))) for b in range(frueh, 901, 15) for t in teile for x in range(b + 15, 1380, 15)
                        for y in (range(x + 15, 1380, 15) if len(t) == 2 else [0]) if passt(b, list(zip((x, y), t)))), None)
        if not loesung:
            fail(f"{wo}: no plan can follow all rules")
        uhr = lambda n: f"{int(n // 60)}:{int(n % 60):02d}"
        ende = loesung[0] + arbeit * 60 + sum(x[1] for x in loesung[1])
        return s["wuensche"] + [f"Ein Plan, der passt: {uhr(loesung[0])} bis {uhr(ende)} Uhr, Pause "
                                + " und ".join(f"ab {uhr(a)} Uhr ({l} Minuten)" for a, l in loesung[1] if l) + ". " + s["fertig"]]


class Brief(Aufgabe):
    """reading a letter: which line, which last day, what to do? The deadline follows letzterTag() in abenteuer-brief.js."""
    art = "brief"

    def pruefe(self):
        s, wo, txt, fail, paarliste = self.s, self.wo, self.txt, self.fail, self.paarliste
        if s.get("kulisse") not in ("wiese", "huegel", "stiefel"):
            fail(f"{wo}: 'kulisse' must be wiese, huegel or stiefel")
        txt(s.get("fertig"), f"{wo}: 'fertig'")
        if type(s.get("umschlag", False)) is not bool:
            fail(f"{wo}: 'umschlag' is true for a letter in a yellow envelope, or missing")
        zeilen, teile = {}, []
        for q in paarliste("zeilen", 5, 10):
            for key in ("text", "sonst"):
                txt(q.get(key), f"{wo}: zeilen: '{key}'")
            if not q.get("id") or q["id"] in zeilen:
                fail(f"{wo}: zeilen: '{q['text']}' needs its own id")
            zeilen[q["id"]] = q["text"]
        for f in paarliste("fragen", 3, 7):
            txt(f.get("was"), f"{wo}: fragen: 'was'")
            if sum(key in f for key in ("zeile", "tag", "wege")) != 1 or f.get("stift", "blau") not in ("blau", "gelb", "rot"):
                fail(f"{wo}: fragen: '{f['was']}' needs one of zeile, tag or wege; 'stift' can be blau, gelb or rot")
            if "wege" in f:
                if not isinstance(f["wege"], list) or len(f["wege"]) != 3 or [bool(x.get("gut")) for x in f["wege"]].count(True) != 1:
                    fail(f"{wo}: fragen: '{f['was']}' needs three wege, one of them 'gut: true'")
                for x in f["wege"]:
                    for key in ("text", "darum"):
                        txt(x.get(key), f"{wo}: fragen: wege: '{key}'")
                gut = next(x for x in f["wege"] if x.get("gut"))
                teile.append(f"{f['was']} – {gut['text']} {gut['darum']}")
                continue
            txt(f.get("gut"), f"{wo}: fragen: 'gut'")
            if "zeile" in f:
                if f["zeile"] not in zeilen:
                    fail(f"{wo}: fragen: '{f['was']}': there is no line '{f['zeile']}'")
                teile.append(f"{f['was']} – „{zeilen[f['zeile']]}“ {f['gut']}")
            else:
                t = f["tag"] if isinstance(f["tag"], dict) else {}
                m = re.fullmatch(r"([1-3]) (monate?|wochen?)", str(t.get("plus")))
                if not m or not all(re.fullmatch(r"\d{4}-\d\d-\d\d", str(x)) for x in (t.get("ab"), *(t.get("frei") or {}))):
                    fail(f"{wo}: fragen: 'tag' needs ab (\"2027-06-17\"), plus (\"1 monat\", \"2 wochen\") and optional frei (holidays by date)")
                ab, n = date.fromisoformat(t["ab"]), int(m[1])
                if m[2].startswith("woche"):
                    tag = ab + timedelta(weeks=n)
                else:
                    jahr, monat = ab.year + (ab.month - 1 + n) // 12, (ab.month - 1 + n) % 12 + 1
                    tag = date(jahr, monat, min(ab.day, calendar.monthrange(jahr, monat)[1]))
                while tag.weekday() > 4 or tag.isoformat() in (t.get("frei") or {}):
                    tag += timedelta(days=1)
                teile.append(f"{f['was']} – {WOCHENTAGE[tag.weekday()]}, {tag.day}. {MONATE[tag.month - 1]} {tag.year}. {f['gut']}")
        return ["Der Brief: " + " / ".join(zeilen.values())] + teile + [s["fertig"]]


class Bruecke(Aufgabe):
    """bridges of leave over the sea of days: which feasts are legal holidays here, then the longest chain (abenteuer-bruecke.js)."""
    art = "bruecke"

    def pruefe(self):
        s, wo, txt, fail, paarliste = self.s, self.wo, self.txt, self.fail, self.paarliste
        if s.get("kulisse") not in ("ostern", "mai", "winter"):
            fail(f"{wo}: 'kulisse' must be ostern, mai or winter")
        for key in ("land", "fertig"):
            txt(s.get(key), f"{wo}: '{key}'")
        if s.get("code") not in LAENDER or type(s.get("bretter")) is not int or not 2 <= s["bretter"] <= 6:
            fail(f"{wo}: 'code' must be one of {', '.join(LAENDER)}, 'bretter' (days of leave) a number from 2 to 6")
        tagform = lambda x: isinstance(x, str) and re.fullmatch(r"\d{4}-\d\d-\d\d", x)
        if not tagform(s.get("von")) or not tagform(s.get("bis")):
            fail(f"{wo}: 'von' and 'bis' need a date in quotes, e.g. \"2027-05-01\"")
        von, bis = date.fromisoformat(s["von"]), date.fromisoformat(s["bis"])
        if von.weekday() != 5 or bis.weekday() != 6 or not 12 <= (bis - von).days < 35:
            fail(f"{wo}: 'von' must be a Saturday and 'bis' a Sunday, two to five weeks later")
        echt = {tag.isoformat(): name for j in {von.year, bis.year} for tag, name, _ in feiertage(j, s["code"]) if von <= tag <= bis}
        feste = paarliste("tage", 3, 9)
        for x in feste:
            for key in ("name", "darum"):
                txt(x.get(key), f"{wo}: tage: '{key}'")
            if not tagform(x.get("tag")) or not s["von"] <= x["tag"] <= s["bis"] or bool(x.get("frei")) != (x["tag"] in echt):
                fail(f"{wo}: tage: '{x['name']}' needs a 'tag' between von and bis; by the law of {LAENDER[s['code']]} 'frei' must be {str(x.get('tag') in echt).lower()}")
        fehlt = set(echt) - {x["tag"] for x in feste}
        if fehlt or not any(not x.get("frei") for x in feste):
            fail(f"{wo}: 'tage' needs every legal holiday (missing: {', '.join(sorted(fehlt)) or 'none'}) and at least one feast that is a working day or just a Sunday")
        for tag, warum in (s.get("sperre") or {}).items():
            txt(warum, f"{wo}: sperre")
            if not tagform(tag) or tag in echt or not s["von"] <= tag <= s["bis"]:
                fail(f"{wo}: sperre: '{tag}' must be a working day between von and bis")
        tage = [von + timedelta(days=i) for i in range((bis - von).days + 1)]
        frei = [t.weekday() > 4 or t.isoformat() in echt for t in tage]
        bester, urlaub = (0, 0), []
        for i in range(len(tage)):
            bretter = []
            for k in range(i, len(tage)):
                if not frei[k]:
                    if tage[k].isoformat() in (s.get("sperre") or {}) or len(bretter) == s["bretter"]:
                        break
                    bretter.append(tage[k])
                if k - i + 1 > bester[1] - bester[0]:
                    bester, urlaub = (i, k + 1), list(bretter)
        laenge = bester[1] - bester[0]
        if len(urlaub) != s["bretter"] or laenge < s["bretter"] + 4:
            fail(f"{wo}: the longest bridge should need all planks and join at least two islands (now {laenge} days with {len(urlaub)} of {s['bretter']})")
        z = s.get("zusatz") if isinstance(s.get("zusatz"), dict) else {}
        txt(z.get("was"), f"{wo}: zusatz: 'was'")
        if not isinstance(z.get("wege"), list) or len(z["wege"]) != 3 or [bool(x.get("gut")) for x in z["wege"]].count(True) != 1:
            fail(f"{wo}: 'zusatz' needs three wege, one of them 'gut: true'")
        for x in z["wege"]:
            for key in ("text", "darum"):
                txt(x.get(key), f"{wo}: zusatz: wege: '{key}'")
        gut = next(x for x in z["wege"] if x.get("gut"))
        kurz = lambda t: f"{t.day}. {MONATE[t.month - 1]}"
        return [f"{x['name']}, {kurz(date.fromisoformat(x['tag']))}: {'gesetzlicher Feiertag' if x.get('frei') else 'kein gesetzlicher Feiertag'} {s['land']}. {x['darum']}" for x in feste] \
            + [f"Hier geht kein Urlaub: {kurz(date.fromisoformat(t))}. {warum}" for t, warum in (s.get("sperre") or {}).items()] \
            + [f"Die längste Brücke mit {s['bretter']} Tagen Urlaub: {', '.join(map(kurz, urlaub))}. Das sind {laenge} freie Tage am Stück, vom {kurz(tage[bester[0]])} bis zum {kurz(tage[bester[1] - 1])}.",
               f"{z['was']} – {gut['text']} {gut['darum']}", s["fertig"]]


class Freigeben(Aufgabe):
    """sharing a book: everybody gets the role they need, then the right older version (abenteuer-freigeben.js)."""
    art = "freigeben"
    gemeinsam_aus = "team"

    def pruefe(self):
        s, wo, txt, fail, gemeinsam, paarliste = self.s, self.wo, self.txt, self.fail, self.gemeinsam, self.paarliste
        team, rollen = gemeinsam or {}, dict(kein="Kein Zugriff", lesen="Betrachter", kommentieren="Kommentator", bearbeiten="Mitbearbeiter")
        if s.get("kulisse") not in ("bibliothek", "kueche", "turm"):
            fail(f"{wo}: 'kulisse' must be bibliothek, kueche or turm")
        for key in ("buch", "fertig"):
            txt(s.get(key), f"{wo}: '{key}'")
        gaeste = paarliste("gaeste", 4, 9)
        for q in gaeste:
            for key in ("sagt", "darum"):
                txt(q.get(key), f"{wo}: gaeste: '{key}'")
            if q.get("wer") not in team or q.get("rolle") not in rollen:
                fail(f"{wo}: gaeste: '{q['sagt']}' needs wer ({', '.join(team)}) and rolle ({', '.join(rollen)})")
        if len({q["wer"] for q in gaeste}) < len(gaeste) or len({q["rolle"] for q in gaeste}) < 3:
            fail(f"{wo}: 'gaeste' needs different people and at least three different roles")
        zeilen = [f"{team[q['wer']]['name']}: {q['sagt']} – {rollen[q['rolle']]}. {q['darum']}" for q in gaeste]
        v = s.get("zurueck")
        if v is not None:
            versionen = v.get("versionen") if isinstance(v, dict) else None
            if not isinstance(versionen, list) or not 3 <= len(versionen) <= 5 or sum(x.get("gut") is True for x in versionen) != 1:
                fail(f"{wo}: 'zurueck' needs 3 to 5 'versionen' (zeit, was), newest first, exactly one with gut: true")
            for t in (v.get("frage"), v.get("darum"), *(x.get(key) for x in versionen for key in ("zeit", "was"))):
                txt(t, f"{wo}: zurueck: 'frage', 'darum', 'zeit' and 'was'")
            zeilen.append(f"{v['frage']} – {next(x['zeit'] for x in versionen if x.get('gut'))}. {v['darum']}")
        return zeilen + [s["fertig"]]


class Wunsch(Aufgabe):
    """a wish for a genie who takes everything literally, then his answer is compared with the facts (abenteuer-wunsch.js)."""
    art = "wunsch"
    gemeinsam_aus = "team"

    def pruefe(self):
        s, wo, txt, fail, gemeinsam, paarliste = self.s, self.wo, self.txt, self.fail, self.gemeinsam, self.paarliste
        team = gemeinsam or {}
        if s.get("kulisse") not in ("garten", "laube", "fest"):
            fail(f"{wo}: 'kulisse' must be garten, laube or fest")
        if s.get("wer") not in team or s.get("geist") not in team:
            fail(f"{wo}: 'wer' and 'geist' must be one of {', '.join(team)}")
        for key in ("auftakt", "bitte", "erfuellt", "fertig"):
            txt(s.get(key), f"{wo}: '{key}'")
        saetze, antwort = paarliste("saetze", 5, 9), paarliste("antwort", 3, 6)
        for q in saetze:
            for key in ("text", "folge"):
                txt(q.get(key), f"{wo}: saetze: '{key}'")
            if q.get("art") not in ("gut", "privat", "unnoetig") or q.get("bild", "brief") not in DINGE:
                fail(f"{wo}: saetze: '{q['text']}' needs art (gut, privat or unnoetig); 'bild' must be one of {', '.join(sorted(DINGE))}")
        arten = [q["art"] for q in saetze]
        if arten.count("gut") < 3 or "privat" not in arten:
            fail(f"{wo}: 'saetze' needs at least three with art: gut and one with art: privat")
        for q in antwort:
            for key in ("text", "grund"):
                txt(q.get(key), f"{wo}: antwort: '{key}'")
        if not 0 < sum(q.get("falsch") is True for q in antwort) < len(antwort):
            fail(f"{wo}: 'antwort' needs made-up sentences (falsch: true) and right ones")
        if not isinstance(s.get("zettel"), list) or not 2 <= len(s["zettel"]) <= 5:
            fail(f"{wo}: 'zettel' needs 2 to 5 facts")
        for t in s["zettel"]:
            txt(t, f"{wo}: zettel")
        return [f"{team[s['wer']]['name']}: {s['bitte']}", "Der gute Wunsch: " + " ".join(q["text"] for q in saetze if q["art"] == "gut"),
                "Nicht hinein: " + " / ".join(q["text"] for q in saetze if q["art"] != "gut"), "Sicher ist: " + " ".join(s["zettel"]),
                *(f"{'Erfunden' if q.get('falsch') else 'Stimmt'}: „{q['text'].rstrip(',')}“ {q['grund']}" for q in antwort), s["fertig"]]


class Schwaerzen(Aufgabe):
    """a letter for a computer that keeps no secrets: black out what is private, then compare its explanation with the letter (abenteuer-schwaerzen.js)."""
    art = "schwaerzen"
    gemeinsam_aus = "team"

    def pruefe(self):
        s, wo, txt, fail, gemeinsam, paarliste = self.s, self.wo, self.txt, self.fail, self.gemeinsam, self.paarliste
        team = gemeinsam or {}
        if s.get("kulisse") not in ("salon", "keller", "dach"):
            fail(f"{wo}: 'kulisse' must be salon, keller or dach")
        if s.get("wer") not in team or s.get("rechner") not in team:
            fail(f"{wo}: 'wer' and 'rechner' must be one of {', '.join(team)}")
        for key in ("auftakt", "bitte", "fertig"):
            txt(s.get(key), f"{wo}: '{key}'")
        teile, antwort, dann = paarliste("teile", 5, 12), paarliste("antwort", 3, 7), s.get("dann")
        for name, liste, marke in (("teile", teile, "weg"), ("antwort", antwort, "falsch")):
            for q in liste:
                for key in ("text", "grund"):
                    txt(q.get(key), f"{wo}: {name}: '{key}'")
            if not 0 < sum(q.get(marke) is True for q in liste) < len(liste):
                fail(f"{wo}: '{name}' needs entries with {marke}: true and others without")
        if not isinstance(dann, dict) or not isinstance(dann.get("wege"), list) or len(dann["wege"]) != 3:
            fail(f"{wo}: 'dann' needs 'frage', 'darum' and three 'wege', the right one first")
        for t in (dann.get("frage"), dann.get("darum"), *dann["wege"]):
            txt(t, f"{wo}: dann: 'frage', 'darum' and 'wege'")
        return [f"{team[s['wer']]['name']}: {s['bitte']}", "Schwarz: " + " / ".join(q["text"] for q in teile if q.get("weg")), "Bleibt lesbar: " + " ".join(q["text"] for q in teile if not q.get("weg")),
                *(f"{'Falsch' if q.get('falsch') else 'Stimmt'}: „{q['text'].rstrip('.')}“ {q['grund']}" for q in antwort), f"{dann['frage']} – {dann['wege'][0]} {dann['darum']}", s["fertig"]]


class Schneidern(Aufgabe):
    """a CV made to measure: sort the lines of an advert, then sew an honest proof onto every demand (abenteuer-schneidern.js)."""
    art = "schneidern"
    gemeinsam_aus = "team"

    def pruefe(self):
        s, wo, txt, fail, gemeinsam, paarliste = self.s, self.wo, self.txt, self.fail, self.gemeinsam, self.paarliste
        team = gemeinsam or {}
        if s.get("kulisse") not in ("atelier", "stadt", "kueche"):
            fail(f"{wo}: 'kulisse' must be atelier, stadt or kueche")
        if s.get("wer") not in team or "wesen" in team[s["wer"]]["aussehen"]:
            fail(f"{wo}: 'wer' must be one of {', '.join(team)}, and a human being")
        for key in ("auftakt", "bitte", "stelle", "fertig"):
            txt(s.get(key), f"{wo}: '{key}'")
        zeilen, teile = paarliste("zeilen", 5, 8), paarliste("teile", 2, 4)
        for q in zeilen:
            for key in ("text", "grund"):
                txt(q.get(key), f"{wo}: zeilen: '{key}'")
        if {q.get("art") for q in zeilen} != {"muss", "kann", "angebot"}:
            fail(f"{wo}: 'zeilen': 'art' is muss, kann or angebot, and each of them must occur")
        for q in teile:
            if not isinstance(q.get("wege"), list) or len(q["wege"]) != 3:
                fail(f"{wo}: 'teile' need 'wunsch', 'darum' and three 'wege', the best one first")
            for t in (q.get("wunsch"), q.get("darum"), *q["wege"]):
                txt(t, f"{wo}: teile: 'wunsch', 'darum' and 'wege'")
        return [f"{team[s['wer']]['name']}: {s['bitte']}", f"{s['stelle']}: " + " / ".join(f"{q['text'].rstrip('.')} ({ {'muss': 'Muss', 'kann': 'Kann', 'angebot': 'Angebot'}[q['art']]})" for q in zeilen),
                *(f"{q['wunsch']} – „{q['wege'][0].rstrip('.')}“ {q['darum']}" for q in teile), s["fertig"]]


class Laufzettel(Aufgabe):
    """which offices does a founder need? one slip per person (abenteuer-laufzettel.js)."""
    art = "laufzettel"
    gemeinsam_aus = "team"

    def pruefe(self):
        s, wo, txt, fail, gemeinsam, paarliste = self.s, self.wo, self.txt, self.fail, self.gemeinsam, self.paarliste
        team, stationen = gemeinsam or {}, ("auslaenderbehoerde", "foerderung", "handwerksrolle", "erlaubnis", "gewerbeamt", "finanzamt")
        namen = dict(zip(stationen, ("Ausländerbehörde", "Fördergeld", "Handwerksrolle", "Erlaubnis", "Gewerbeamt", "Finanzamt")))
        if s.get("kulisse") not in ("wolken", "strasse", "abend"):
            fail(f"{wo}: 'kulisse' must be wolken, strasse or abend")
        for key in ("auftakt", "fertig"):
            txt(s.get(key), f"{wo}: '{key}'")
        zeilen = []
        for q in paarliste("gruender", 2, 5):
            if q.get("wer") not in team:
                fail(f"{wo}: gruender: 'wer' must be one of {', '.join(team)}")
            for key in ("sagt", "danach"):
                txt(q.get(key), f"{wo}: gruender: {q['wer']}: '{key}'")
            braucht, warum = q.get("braucht"), q.get("warum")
            if not isinstance(braucht, list) or not isinstance(warum, dict) or set(braucht) - set(stationen) or set(warum) - set(stationen) or "finanzamt" not in braucht:
                fail(f"{wo}: gruender: {q['wer']}: 'braucht' lists stations ({', '.join(stationen)}), always with finanzamt; 'warum' gives reasons by station")
            if {"handwerksrolle", "erlaubnis"} & set(braucht) and "gewerbeamt" not in braucht:
                fail(f"{wo}: gruender: {q['wer']}: a craft or a business with a licence also goes to the gewerbeamt")
            for x in set(braucht) - {"finanzamt"}:
                txt(warum.get(x), f"{wo}: gruender: {q['wer']}: 'warum' of {x}")
            zeilen.append(f"{team[q['wer']]['name']}: {q['sagt']} – " + " ".join(f"{namen[x]}: {warum.get(x) or 'Das braucht jede Firma.'}" for x in stationen if x in braucht))
        return zeilen + [s["fertig"]]


class Schalter(Aufgabe):
    """three doors and a queue: which door is the right one, and then one question (abenteuer-schalter.js)."""
    art = "schalter"
    gemeinsam_aus = "team"

    def pruefe(self):
        s, wo, txt, fail, team = self.s, self.wo, self.txt, self.fail, self.gemeinsam or {}
        if s.get("kulisse") not in ("eis", "tau", "sommer"):
            fail(f"{wo}: 'kulisse' must be eis, tau or sommer")
        for key in ("auftakt", "fertig"):
            txt(s.get(key), f"{wo}: '{key}'")
        tueren, zettel = s.get("tueren"), s.get("zettel", [])
        if not isinstance(tueren, list) or len(tueren) != 3 or len(set(map(str, tueren))) != 3:
            fail(f"{wo}: 'tueren' needs the names of the three doors")
        if not isinstance(zettel, list) or len(zettel) > 6:
            fail(f"{wo}: 'zettel' is a list of up to 6 facts")
        for t in (*tueren, *zettel):
            txt(t, f"{wo}: 'tueren' and 'zettel'")
        kunden, zeilen = self.paarliste("kunden", 3, 6), [*zettel]
        for q in kunden:
            for key in ("sagt", "darum"):
                txt(q.get(key), f"{wo}: kunden: '{key}'")
            if q.get("wer") not in team or type(q.get("tuer")) is not int or not 0 <= q["tuer"] <= 2:
                fail(f"{wo}: kunden: needs wer (a person: {', '.join(team)}) and tuer (0 to 2)")
            v = q.get("dann")
            if not isinstance(v, dict) or not isinstance(v.get("wege"), list) or len(v["wege"]) != 3 or len(set(map(str, v["wege"]))) != 3:
                fail(f"{wo}: kunden: {q['wer']}: 'dann' needs 'frage', 'darum' and three 'wege', the right one first")
            for t in (v.get("frage"), v.get("darum"), *v["wege"]):
                txt(t, f"{wo}: kunden: {q['wer']}: dann: 'frage', 'darum' and 'wege'")
            zeilen.append(f"{team[q['wer']]['name']}: {q['sagt']} – {tueren[q['tuer']]}. {q['darum']} {v['frage']} {v['wege'][0]} {v['darum']}")
        if len({q["tuer"] for q in kunden}) < 3:
            fail(f"{wo}: every door needs at least one customer")
        return zeilen + [s["fertig"]]


class Mischpult(Aufgabe):
    """profit and debts on a mixing desk, one fader per person (abenteuer-mischpult.js)."""
    art = "mischpult"
    gemeinsam_aus = "team"

    def pruefe(self):
        s, wo, txt, fail, gemeinsam, paarliste = self.s, self.wo, self.txt, self.fail, self.gemeinsam, self.paarliste
        team, zeilen = gemeinsam or {}, []
        if s.get("kulisse") not in ("proberaum", "wiese", "buehne"):
            fail(f"{wo}: 'kulisse' must be proberaum, wiese or buehne")
        for key in ("auftakt", "fertig"):
            txt(s.get(key), f"{wo}: '{key}'")
        for l in paarliste("lieder", 2, 5):
            hier = f"{wo}: lieder: {txt(l.get('titel'), f'{wo}: lieder: titel')}"
            for key in ("hinweis", "darum"):
                txt(l.get(key), f"{hier}: '{key}'")
            if not isinstance(l.get("zettel"), list) or not 2 <= len(l["zettel"]) <= 6:
                fail(f"{hier}: 'zettel' needs 2 to 6 facts")
            for x in l["zettel"]:
                txt(x, f"{hier}: zettel")
            betrag, schritt, kanaele = l.get("betrag"), l.get("schritt"), l.get("kanaele")
            if type(betrag) is not int or type(schritt) is not int or schritt < 1 or betrag % schritt or not 3 <= betrag // schritt <= 12:
                fail(f"{hier}: 'betrag' must be 3 to 12 times 'schritt'")
            if not isinstance(kanaele, list) or not 2 <= len(kanaele) <= 4 or len({k.get("wer") for k in kanaele}) < len(kanaele) or {k.get("wer") for k in kanaele} - set(team):
                fail(f"{hier}: 'kanaele' needs 2 to 4 different people of the team")
            if l.get("art") == "gewinn":
                if l.get("nach") not in ("anteile", "einlagen", "koepfe") or l["nach"] != "koepfe" and not all(type(k.get("teil")) is int and k["teil"] > 0 for k in kanaele):
                    fail(f"{hier}: 'nach' must be anteile or einlagen (everybody has a 'teil') or koepfe")
                teile = [1 if l["nach"] == "koepfe" else k["teil"] for k in kanaele]
                werte = [betrag * x / sum(teile) for x in teile]
            elif l.get("art") == "schuld":
                if not all(k.get("haftet") in ("voll", "nichts") or type(k.get("haftet")) is int and 0 < k["haftet"] < betrag for k in kanaele):
                    fail(f"{hier}: 'haftet' must be voll, nichts or a sum below the bill")
                werte = [{"voll": betrag, "nichts": 0}.get(k["haftet"], k["haftet"]) for k in kanaele]
            else:
                fail(f"{hier}: 'art' must be gewinn or schuld")
            if any(x % schritt for x in werte):
                fail(f"{hier}: every right value must be a multiple of 'schritt': {werte}")
            zeilen.append(f"{l['titel']} ({'Gewinn' if l['art'] == 'gewinn' else 'Rechnung'} {betrag} €): {' '.join(l['zettel'])} – "
                          + ", ".join(f"{team[k['wer']]['name']}: {int(x)} €" for k, x in zip(kanaele, werte)) + f". {l['darum']}")
        return zeilen + [s["fertig"]]


class Gruft(Aufgabe):
    """three coffins for three answers: every letter goes into the right one (abenteuer-gruft.js)."""
    art = "gruft"
    gemeinsam_aus = "team"

    def pruefe(self):
        s, wo, txt, fail, gemeinsam, paarliste = self.s, self.wo, self.txt, self.fail, self.gemeinsam, self.paarliste
        team = gemeinsam or {}
        if s.get("kulisse") not in ("keller", "garten", "saal"):
            fail(f"{wo}: 'kulisse' must be keller, garten or saal")
        for key in ("auftakt", "fertig"):
            txt(s.get(key), f"{wo}: '{key}'")
        faecher, zettel, r = s.get("faecher"), s.get("zettel", []), s.get("rechnung")
        if not isinstance(faecher, list) or len(faecher) != 3 or len(set(map(str, faecher))) != 3:
            fail(f"{wo}: 'faecher' needs the names of the three coffins")
        if not isinstance(zettel, list) or len(zettel) > 6:
            fail(f"{wo}: 'zettel' is a list of up to 6 facts")
        for t in (*faecher, *zettel):
            txt(t, f"{wo}: 'faecher' and 'zettel'")
        faelle = paarliste("faelle", 5, 9)
        for q in faelle:
            for key in ("was", "sagt", "darum"):
                txt(q.get(key), f"{wo}: faelle: '{key}'")
            if q.get("wer") not in team or "wesen" in team[q["wer"]]["aussehen"] or type(q.get("fach")) is not int or not 0 <= q["fach"] <= 2:
                fail(f"{wo}: faelle: '{q['was']}' needs wer (a person: {', '.join(team)}) and fach (0 to 2)")
        if len({q["fach"] for q in faelle}) < 3:
            fail(f"{wo}: every coffin needs at least one letter")
        zeilen = [*zettel, *(f"{q['was']} ({team[q['wer']]['name']}): {faecher[q['fach']]}. {q['darum']}" for q in faelle)]
        if r is not None:
            if not isinstance(r, dict) or not isinstance(r.get("wege"), list) or len(set(map(str, r["wege"]))) != 3:
                fail(f"{wo}: 'rechnung' needs 'frage', 'darum' and three 'wege', the right one first")
            for t in (r.get("frage"), r.get("darum"), *r["wege"]):
                txt(t, f"{wo}: rechnung: 'frage', 'darum' and 'wege'")
            zeilen.append(f"{r['frage']} – {r['wege'][0]} {r['darum']}")
        return zeilen + [s["fertig"]]
