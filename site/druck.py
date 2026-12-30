"""Worksheets and tests for the classroom: <slug>.druck.yaml next to a lesson becomes /…/teacher/druck/.

The build makes ten fixed versions (worksheet n belongs to test n), checks them and writes them into one page. In the browser of
the teacher druck.js only picks as many as there are people today and prints them as one document; nothing is made on the server.
Every learner gets whole sheets of paper: worksheet 2 pages, test 2 pages, no empty page. Format: CLAUDE.md, "Worksheets and tests".
"""
import itertools
import random
import re
from html import escape

import yaml

ZAHL = 10            # versions
KAESTCHEN = ((5, 1, 8), (3, 9, 4), (7, 2, 6))  # letters of the solution word that tasks 2, 3 and 4 give
BUCHSTABEN = "ADEGHILNORSTU"
FUELLER = "BDGKLMNPRTVW"  # letters around the words of the puzzle; no vowels, so no other words appear
ARTEN = {"abc": ("A, B oder C?", 6, 5), "janein": ("Ja oder nein?", 4, 3), "wort": ("Ein Wort oder eine Zahl", 5, 4)}
GITTER = 12


class Fehler(Exception):
    pass


def muss(ok, was):
    if not ok:
        raise Fehler(was)


def e(t):
    return escape(str(t))


def fett(t):
    return re.sub(r"\*\*(.+?)\*\*", r"<b>\1</b>", e(t))


def lese(path):
    d = yaml.safe_load(path.read_text(encoding="utf-8"))
    muss(isinstance(d, dict) and {"blatt", "raetsel", "test"} <= set(d), "needs 'blatt', 'raetsel' and 'test'")
    b = d["blatt"]
    fehlt = {"titel", "auftakt", "wissen", "rechnen", "wahl", "suche", "woerter", "spiel", "spickzettel"} - set(b)
    muss(not fehlt, f"blatt: missing {', '.join(sorted(fehlt))}")
    muss(len(b["wissen"]) >= 6 and all(len(x) == 2 and x[1] in ("ja", "nein") for x in b["wissen"]), "wissen: at least 6 times [sentence, ja/nein]")
    for name, felder in (("rechnen", 4), ("wahl", None)):
        plaetze = b[name]["plaetze"]
        muss(len(plaetze) == 3 and all(len(p["varianten"]) == 5 for p in plaetze), f"{name}: 3 'plaetze' with 5 'varianten' each")
        if felder:
            muss(all(len({str(x) for x in v[1:]}) == 3 for p in plaetze for v in p["varianten"]), f"{name}: every variant is [number, right, wrong, wrong]")
    muss(len(b["wahl"]["optionen"]) == 3, "wahl: 3 'optionen'")
    muss(4 <= len(b["spickzettel"]) <= 6, "spickzettel: 4 to 6 lines")
    muss(len(b["woerter"]) == 5 and all(re.fullmatch(r"[A-ZÄÖÜ]{9}", w) for w in b["woerter"]), "woerter: 5 words with 9 capital letters")
    muss(len(d["raetsel"]) >= 12 and all(re.fullmatch(rf"[A-ZÄÖÜ]{{3,{GITTER}}}", w) for _, w in d["raetsel"]), f"raetsel: at least 12 words with 3 to {GITTER} capital letters")
    for art, (_, plaetze, laenge) in ARTEN.items():
        t = d["test"][art]
        muss(len(t) == plaetze and all(len(p) == 5 for p in t), f"test, {art}: {plaetze} places with 5 questions each")
        for f in itertools.chain(*t):
            muss(len(f) == laenge and all(isinstance(x, str) and x for x in f), f"test, {art}: {laenge} texts in quotes: {f}")
            muss(art != "janein" or f[1] in ("ja", "nein"), f"test, janein: answer 'ja' or 'nein': {f[0]}")
            muss(art != "abc" or len(set(f[1:4])) == 3, f"test, abc: three different answers: {f[0]}")
    fragen = [f[0] for t in d["test"].values() for p in t for f in p]
    muss(len(set(fragen)) == len(fragen), "test: a question stands there twice")
    abc = [f for p in d["test"]["abc"] for f in p]
    lang = sum(len(f[1]) > max(len(f[2]), len(f[3])) for f in abc)
    muss(lang <= len(abc) * 0.4, f"test, abc: the right answer is the longest one in {lang} of {len(abc)} questions; that gives it away")
    return d


def wahl_nr(v, platz, versatz=0):
    """Which of the five variants stands at this place: versions 1 to 5 share nothing, and neither do 6 to 10."""
    return ((platz % 4 + 1) * (v % 5) + (2 * platz + 1) * (v // 5) + platz + versatz) % 5


# ---------- test
def verraten(fragen):
    """An answer in words must not stand in another question of the same test."""
    for f in fragen:
        if f["art"] != "wort":
            continue
        for w in [f["richtig"], *f["auch"].split(", ")]:
            if len(w) > 3 and not w[0].isdigit():
                for g in fragen:
                    if g is not f and w.lower() in " ".join([g["frage"], *g.get("opt", [])]).lower():
                        return f"{w!r} stands in {g['frage']!r}"
    return ""


def tests(d):
    plaetze = [(art, list(p)) for art in ARTEN for p in d["test"][art]]
    grund = ""
    lang = [f[1] for p in d["test"]["wort"] for f in p if len(f[1]) > 19]  # people write it by hand into a small box
    muss(not lang, f"test, wort: too long for the box (at most 19 letters): {', '.join(lang)}")
    for versuch in range(20000):
        alle = []
        for v in range(ZAHL):
            fragen = []
            for i, (art, p) in enumerate(plaetze):
                f = p[wahl_nr(v, i)]
                fragen.append({"art": art, "nr": i + 1, "frage": f[0], "richtig": f[1], "warum": f[-1],
                               **({"opt": f[1:4]} if art == "abc" else {"auch": f[2]} if art == "wort" else {})})
            grund = verraten(fragen)
            if grund or not 1 <= sum(f["richtig"] == "ja" for f in fragen) <= 3:
                break
            alle.append(fragen)
        if len(alle) == ZAHL:
            break
        for i, (_, p) in enumerate(plaetze):
            if i >= ARTEN["abc"][1]:
                random.Random(versuch * 100 + i).shuffle(p)
    else:
        raise Fehler(f"test: cannot mix ten versions, one question gives away another ({grund or 'only ja or only nein'})")
    folgen = set()
    for v, fragen in enumerate(alle):  # every letter is right twice, and no two versions have the same row of letters
        r = random.Random(700 + v)
        folge = r.sample("AABBCC", 6)
        while "".join(folge) in folgen:
            folge = r.sample("AABBCC", 6)
        folgen.add("".join(folge))
        for f in fragen:
            f["loesung"] = f["richtig"]
        for f, b in zip(fragen, folge):
            f["opt"] = r.sample(f["opt"][1:], 2)
            f["opt"].insert("ABC".index(b), f["richtig"])
            f["loesung"] = b
    return alle


def raetsel(d, v, fragen):
    """Eight words in a grid, from left to right or from top to bottom; none of them is an answer of this test."""
    tabu = {w.lower() for f in fragen if f["art"] == "wort" for w in [f["richtig"], *f["auch"].split(", ")]}
    r = random.Random(900 + v)
    frei = [x for x in d["raetsel"] if x[1].lower() not in tabu]
    muss(len(frei) >= 8, f"raetsel: too few words that are no answers of test {v + 1}")
    for _ in range(500):
        worte = sorted(r.sample(frei, 8), key=lambda x: -len(x[1]))
        g = [[""] * GITTER for _ in range(GITTER)]
        for _, w in worte:
            for _ in range(200):
                dx = r.random() < 0.5
                x = r.randrange(GITTER - (len(w) - 1 if dx else 0))
                y = r.randrange(GITTER - (0 if dx else len(w) - 1))
                stellen = [(y, x + k) if dx else (y + k, x) for k in range(len(w))]
                if all(g[a][b] in ("", w[k]) for k, (a, b) in enumerate(stellen)):
                    for k, (a, b) in enumerate(stellen):
                        g[a][b] = w[k]
                    break
            else:
                break
        else:
            g = [[c or r.choice(FUELLER) for c in z] for z in g]
            zeilen = ["".join(z) for z in g] + ["".join(z) for z in zip(*g)]
            if all(sum(z.count(w) for z in zeilen) == 1 for _, w in worte):
                r.shuffle(worte)
                return {"gitter": g, "worte": worte}
    raise Fehler("raetsel: the words do not fit into the grid")


# ---------- worksheet
def minuten(t):
    m = re.fullmatch(r"(\d+)(?::(\d+))?", str(t).replace(",", ":"))
    return (int(m[1]) * 60 + int(m[2] or 0)) if m else 0


def blaetter(d):
    b, aus = d["blatt"], []
    for versatz in range(5):  # not the same option three times on one worksheet
        if all(len({p["varianten"][wahl_nr(v, i + 3, versatz)]["richtig"] for i, p in enumerate(b["wahl"]["plaetze"])}) > 1 for v in range(ZAHL)):
            break
    else:
        raise Fehler("wahl: one version would have three times the same answer; change the order of the 'varianten'")
    for v in range(ZAHL):
        r = random.Random(300 + v)
        wort = b["woerter"][v % 5]
        ziel = [[wort[n - 1] for n in teil] for teil in KAESTCHEN]
        ja, nein = ([x for x in b["wissen"] if x[1] == a] for a in ("ja", "nein"))
        zahl = r.choice((1, 2, 3)) if min(len(ja), len(nein)) >= 3 else 2
        wissen = r.sample(ja, zahl) + r.sample(nein, 4 - zahl)
        r.shuffle(wissen)
        rechnen = [p["varianten"][wahl_nr(v, i)] for i, p in enumerate(b["rechnen"]["plaetze"])]
        richtig = [str(x[1]) for x in rechnen]
        muss(len(set(richtig)) == 3, f"rechnen: version {v + 1} has the same result twice")
        falsch = sorted({str(y) for x in rechnen for y in x[2:]} - set(richtig))
        muss(len(falsch) >= 4, f"rechnen: version {v + 1} needs 4 different wrong results")
        andere = [x for x in BUCHSTABEN if x not in ziel[0]]
        code = dict(zip(richtig, ziel[0])) | dict(zip(r.sample(falsch, 4), r.sample(andere, 4)))
        wahl = []
        for i, p in enumerate(b["wahl"]["plaetze"]):
            x = p["varianten"][wahl_nr(v, i + 3, versatz)]
            zeichen = r.sample([c for c in BUCHSTABEN if c != ziel[1][i]], 2)
            zeichen.insert(x["richtig"], ziel[1][i])
            wahl.append({**x, "person": p["person"], "zeichen": zeichen})
        suche = []
        for c in ziel[2]:
            moeglich = [(f, a, w, w.index(c) + 1) for f, a, w in b["suche"] if c in w[:7] and all(w != s[2] for s in suche)]
            muss(moeglich, f"suche: no word has the letter {c} among its first 7 letters (solution word {wort})")
            suche.append(r.choice(moeglich))
        aus.append({"wort": wort, "wissen": wissen, "rechnen": rechnen, "code": dict(sorted(code.items(), key=lambda x: (minuten(x[0]), x[0].lower()))),
                    "wahl": wahl, "suche": suche})
        gelesen = {}
        for teil, zeichen in zip(KAESTCHEN, ([code[x] for x in richtig], [w["zeichen"][w["richtig"]] for w in wahl], [w[n - 1] for _, _, w, n in suche])):
            gelesen.update(zip(teil, zeichen))
        muss("".join(gelesen[i] for i in range(1, 10)) == wort, f"version {v + 1}: the letters do not give {wort}")
    return aus


# ---------- pages of paper
def qr(adresse):
    import segno
    m = [list(z) for z in segno.make(adresse, error="m", micro=False).matrix]
    n = len(m) + 4
    pfad = "".join(f"M{x} {y}h1v1h-1z" for y, z in enumerate(m) for x, w in enumerate(z) if w)
    return f'<svg viewBox="-2 -2 {n} {n}" shape-rendering="crispEdges" role="img" aria-label="QR-Code zur Lektion"><path d="{pfad}"/></svg>'


def kopf(titel, unter, marken, rechts="", name=False):
    pillen = "".join(f' <span class="dr-pille">{e(m)}</span>' for m in marken)
    zeile = '<p class="dr-name">Name:<i></i>Datum:<i class="kurz-linie"></i></p>' if name else ""
    return (f'<div class="dr-kopf"><div><span class="dr-marke">Kursmaterial</span>{pillen}<p class="dr-titel">{e(titel)}</p>'
            f'<p class="dr-klein">{unter}</p>{zeile}</div>{rechts}</div>')


def kasten(nr, titel, zeit, inhalt, art=""):
    z = f'<span class="dr-zeit">{zeit}</span>' if zeit else ""
    return f'<div class="dr-kasten {art}"><p class="dr-aufgabe"><span class="dr-nr">{nr}</span>{e(titel)}{z}</p>{inhalt}</div>'


def bild(person):
    return f'<canvas class="dr-bild" width="192" height="192" data-kopf="{e(person)}"></canvas>'


def feld(n):
    return f'<span class="dr-feld"><sub>{n}</sub></span>'


def luecke(t, breite=22):
    return t.replace("____", f'<span class="dr-luecke" style="min-width:{breite}mm">&nbsp;</span>')


def ankreuzen():
    return '<span class="dr-kreuz"></span>'


def blatt_html(d, x, nr, l):
    b = d["blatt"]
    name = lambda p: e(re.match(r"(?:(?:Frau|Herr|Lady|Dr\.|Graf|Tante|Onkel|Dona|Käpt’n|Ritter) )*[^\s,]+", l["personen"][p])[0])
    a1 = "<table>" + "".join(f'<tr><td>{e(t)}</td><td class="dr-ja">{ankreuzen()} ja</td><td class="dr-ja">{ankreuzen()} nein</td></tr>' for t, _ in x["wissen"]) + "</table>"
    r = b["rechnen"]
    bsp = r["beispiel"]
    leiste = "".join(f'<span{" class=rand" if i in (0, len(bsp["leiste"]) - 1) else ""}>{e(t)}</span>' for i, t in enumerate(bsp["leiste"]))
    a2 = (f'<div class="dr-person">{bild(bsp["person"])}<div><b>Beispiel: {name(bsp["person"])}.</b> {fett(bsp["text"])}'
          f'<div class="dr-leiste">{leiste}</div></div></div>')
    for i, (p, v) in enumerate(zip(r["plaetze"], x["rechnen"])):
        tipp = f'<br><span class="dr-klein">{e(p["tipp"])}</span>' if p.get("tipp") else ""
        a2 += f'<div class="dr-person">{bild(p["person"])}<div><b>{name(p["person"])}.</b> {luecke(fett(p["text"].format(v[0])))}{tipp}</div>{feld(KAESTCHEN[0][i])}</div>'
    a2 += f'<p class="dr-luft">{e(r["anleitung"])}</p><div class="dr-code">' + "".join(f"<span>{e(z)} = <b>{c}</b></span>" for z, c in x["code"].items()) + "</div>"
    w = b["wahl"]
    von, bis = w.get("achse", (0, 24))
    teil = lambda t: round((t - von) / (bis - von) * 100, 2)
    a3 = f'<p>{e(w["anleitung"])}</p>'
    for i, v in enumerate(x["wahl"]):
        balken = ""
        if v.get("balken"):
            a, z, *pause = v["balken"]
            balken = f'<div class="dr-balken"><b style="left:{teil(a)}%;width:{round(teil(z) - teil(a), 2)}%"></b>'
            if pause:
                balken += f'<b class="pause" style="left:{teil(pause[0])}%;width:{max(3.1, round(teil(pause[1]) - teil(pause[0]), 2))}%">P</b>'
            balken += "</div>"
        optionen = "".join(f'<span>{ankreuzen()} {e(o)} <b>{c}</b></span>' for o, c in zip(w["optionen"], v["zeichen"]))
        a3 += (f'<div class="dr-person">{bild(v["person"])}<div><b>{name(v["person"])}:</b> {luecke(e(v["text"]), 10)}{balken}'
               f'<div class="dr-wahl">{optionen}</div></div>{feld(KAESTCHEN[1][i])}</div>')
    a4 = "<p>Scannen Sie den Code auf Seite 1. Schreiben Sie ein Wort in jede Zeile.</p>"
    for i, (f, ab, _, n) in enumerate(x["suche"]):
        a4 += (f'<div class="dr-person"><div>{e(f)} <span class="dr-klein">(Abschnitt&nbsp;{l["abschnitte"][ab]})</span><br>'
               f'<span class="dr-luecke dr-hoch" style="min-width:80mm">&nbsp;</span> <span class="dr-klein">{n}. Buchstabe:</span></div>{feld(KAESTCHEN[2][i])}</div>')
    a5 = ('<p>Jedes Kästchen hat eine kleine Nummer. Schreiben Sie die Buchstaben zur selben Nummer.</p>'
          f'<div class="dr-wort">{"".join(feld(i) for i in range(1, 10))}</div>'
          f'<p class="dr-klein dr-mitte">Kein Wort? Dann ist noch ein Fehler im Blatt. Fertig? Suchen Sie das Wort im Spiel „{e(b["spiel"])}“!</p>')
    a6 = "".join(f'<div class="dr-spick"><span>{e(v)}</span><i></i><em>{e(n)}</em></div>' for v, _, n in b["spickzettel"]) + '<div class="dr-platz">Platz für eigene Wörter</div>'
    rechts = f'<div class="dr-qr">{l["qr"]}Zur Lektion</div>'
    return (f'<section class="dr-seite">{kopf(b["titel"], fett(b["auftakt"]), [l["bereich"], "Arbeitsblatt", f"Variante {nr}"], rechts, True)}'
            f'{kasten(1, "Was glauben Sie?", "3 Min. · ohne Handy", a1)}{kasten(2, r["titel"], "8 Min.", a2)}{kasten(3, w["titel"], "8 Min.", a3)}'
            f'<p class="dr-fuss"><span>{e(l["adresse"])}</span><span>Seite 1 von 2 · bitte wenden</span></p></section>'
            f'<section class="dr-seite">{kasten(4, "Finden Sie das Wort in der Lektion.", "7 Min. · mit Handy", a4)}{kasten(5, "Das Lösungswort", "", a5, "dr-blau")}'
            f'{kasten(6, "Mein Spickzettel", "in der Lernkontrolle erlaubt", a6, "dr-behalten")}'
            f'<p class="dr-fuss"><span>Diesen Zettel dürfen Sie in der Lernkontrolle benutzen. Behalten Sie ihn!</span><span>Arbeitsblatt, Variante {nr} · Seite 2 von 2</span></p></section>')


def streifen(fragen, nr, thema, loesung=False):
    def zelle(f):
        t = f["loesung"] if loesung else ""
        art = ' role="button" tabindex="0"' if loesung else ""
        return f'<div data-n="{f["nr"]}"{art}{" class=eng" if len(t) > 13 else ""}><small>{f["nr"]}</small>{e(t)}</div>'
    oben = "<b>Lösung</b>" if loesung else "Name:<i></i>Punkte: ____ / 15"
    return (f'<div class="dr-streifen"><span class="dr-thema">{e(thema)}</span><p class="dr-oben"><span class="dr-version">Variante {nr}</span>{oben}</p>'
            f'<div class="dr-reihe">{"".join(map(zelle, fragen[:6]))}<span></span>{"".join(map(zelle, fragen[6:10]))}</div>'
            f'<div class="dr-worte">{"".join(map(zelle, fragen[10:]))}</div></div>')


def test_html(fragen, rae, nr, l):
    aus, art = "", ""
    for f in fragen:
        if f["art"] != art:
            art = f["art"]
            aus += f'<p class="dr-art">{ARTEN[art][0]}</p>'
        opt = "<ol>" + "".join(f"<li>{e(o)}</li>" for o in f["opt"]) + "</ol>" if art == "abc" else ""
        aus += f'<div class="dr-frage"><b>{f["nr"]}</b>{e(f["frage"])}{opt}</div>'
    gitter = "".join("<tr>" + "".join(f"<td>{c}</td>" for c in z) + "</tr>" for z in rae["gitter"])
    worte = "".join(f'<li>{e(h)}<br><span class="dr-luecke dr-hoch" style="min-width:52mm">&nbsp;</span> <span class="dr-klein">{len(w)} Buchstaben</span></li>' for h, w in rae["worte"])
    unter = "10 Minuten. Mit Arbeitsblatt, ohne Handy. Schreiben Sie alle Antworten <b>unten in den Streifen</b>."
    return (f'<section class="dr-seite dr-test">{kopf(l["titel"], unter, [l["bereich"], "Lernkontrolle", f"Variante {nr}"])}<div class="dr-fragen">{aus}</div>'
            f'<p class="dr-schnitt"><span>✂ Nur diesen Streifen abgeben</span></p>{streifen(fragen, nr, l["titel"])}</section>'
            f'<section class="dr-seite">{kopf("Schon fertig? Ein Rätsel!", "Im Gitter sind 8 Wörter. Suchen Sie von links nach rechts und von oben nach unten.", [l["bereich"], "Für Schnelle"])}'
            f'<table class="dr-gitter">{gitter}</table><ol class="dr-raetsel">{worte}</ol></section>')


def punkt(t):
    """The full stop after a text, unless it already ends like a sentence."""
    return "" if t.rstrip("“").endswith((".", "!", "?")) else "."


def loesung_html(d, x, fragen, rae, nr, thema):
    b = d["blatt"]
    zeile = lambda n, t: f"<p><b>{n}</b> {t}</p>"
    plaene = "".join(zeile(f"3, Zeile {i}:", f'{e(v["zahl"]) + " · " if v.get("zahl") else ""}{e(b["wahl"]["optionen"][v["richtig"]])}{punkt(b["wahl"]["optionen"][v["richtig"]])} {e(v["warum"])}') for i, v in enumerate(x["wahl"], 1))
    gruende = "".join(f'<li>{e(f["frage"])} <b>{e(f["richtig"])}</b>{punkt(f["richtig"])} {e(f["warum"])}{" Auch richtig: " + e(f["auch"]) + punkt(f["auch"]) if f.get("auch", "—") != "—" else ""}</li>' for f in fragen)
    return (f'<section class="dr-loesung" data-nr="{nr}"><h3>Variante {nr}: <span class="dr-gross">{x["wort"]}</span> <small class="dr-wer"></small></h3>'
            f'<div class="dr-rollen">{streifen(fragen, nr, thema, True)}</div><p class="dr-grund" aria-live="polite">Tippen Sie auf eine Antwort: Dann sehen Sie die Frage und den Grund.</p>'
            f'<ol class="dr-gruende" hidden>{gruende}</ol><details><summary>Arbeitsblatt und Rätsel: alle Antworten</summary>'
            f'{zeile("1:", " · ".join(a for _, a in x["wissen"]))}{zeile("2:", " · ".join(e(v[1]) for v in x["rechnen"]))}{plaene}'
            f'{zeile("4:", " · ".join(w for _, _, w, _ in x["suche"]))}{zeile("6:", " · ".join(str(s[1]) for s in b["spickzettel"]))}'
            f'{zeile("Rätsel:", " · ".join(w for _, w in rae["worte"]))}</details></section>')


def seite(d, lektion):
    """The page for the teacher. lektion: titel, bereich, adresse (with https://), url, personen {id: name}, koepfe {id: looks}, abschnitte {id: number}"""
    import json
    unbekannt = {p["person"] for t in ("rechnen", "wahl") for p in d["blatt"][t]["plaetze"]} | {d["blatt"]["rechnen"]["beispiel"]["person"]}
    muss(unbekannt <= set(lektion["personen"]), f"people not in the game: {unbekannt - set(lektion['personen'])}")
    muss({s[1] for s in d["blatt"]["suche"]} <= set(lektion["abschnitte"]), "suche: unknown section of the lesson")
    l = {**lektion, "qr": qr(lektion["adresse"]), "adresse": lektion["adresse"].removeprefix("https://")}
    bl, te = blaetter(d), tests(d)
    ra = [raetsel(d, v, f) for v, f in enumerate(te)]
    nummern = range(1, ZAHL + 1)
    loesungen = "".join(loesung_html(d, x, f, r, n, l["titel"]) for n, x, f, r in zip(nummern, bl, te, ra))
    seiten = "".join(f'<div data-art="blatt" data-nr="{n}">{blatt_html(d, x, n, l)}</div>' for n, x in zip(nummern, bl))
    seiten += "".join(f'<div data-art="test" data-nr="{n}">{test_html(f, r, n, l)}</div>' for n, f, r in zip(nummern, te, ra))
    koepfe = {p: lektion["koepfe"][p] for p in sorted(unbekannt)}
    return f"""<p class="lehrer-banner"><strong>Ansicht für die Lehrkraft</strong> · <a href="{l['url']}teacher/">Zurück zur Lektion</a></p>
<h1>Arbeitsblätter und Lernkontrolle drucken</h1>
<p class="meta">{e(l['titel'])}</p>
<section class="dr-karte" id="dr-start">
<p class="dr-zahl"><label for="dr-n">Heute sind da:</label> <button type="button" id="dr-weniger" aria-label="eine Person weniger">−</button><input id="dr-n" type="number" inputmode="numeric" min="1" max="30" value="5"><button type="button" id="dr-mehr" aria-label="eine Person mehr">+</button> Personen</p>
<p><button type="button" id="dr-drucken">Alles drucken</button></p>
<p id="dr-papier" aria-live="polite"></p>
<p><strong>Im Druckfenster:</strong> beidseitig drucken, an der langen Kante drehen, Größe A4.</p>
<noscript><p>Zum Drucken braucht diese Seite JavaScript.</p></noscript>
</section>
<h2>So geht es</h2>
<ol>
<li><strong>Austeilen:</strong> Die Seiten liegen schon richtig: zuerst Arbeitsblatt und Lernkontrolle für Person 1, dann für Person 2 und so weiter. Jede Person bekommt die nächsten 2 Blätter vom Stapel. Soll die Lernkontrolle erst später kommen? Dann geben Sie zuerst nur das obere Blatt aus.</li>
<li><strong>Arbeitsblatt (etwa 30 Minuten):</strong> Aufgabe 1 ohne Handy, dann mit der Lektion weiter. Nachbarn dürfen sich helfen, ihre Aufgaben sind verschieden.</li>
<li><strong>Schnelle Kontrolle:</strong> Lesen Sie nur das Lösungswort. Stimmt es, stimmen die Aufgaben 2 bis 4.</li>
<li><strong>Lernkontrolle (etwa 10 Minuten):</strong> Handy weg, Arbeitsblatt auf den Tisch. Wer den Spickzettel ausgefüllt hat, hat es leichter. Wer fertig ist, schneidet den Streifen ab und löst das Rätsel auf der Rückseite.</li>
<li><strong>Vergleichen:</strong> Legen Sie den Streifen neben die Lösung hier. Schreibfehler sind egal, wenn man das Wort versteht.</li>
</ol>
<h2>Lösungen für heute</h2>
<div id="dr-loesungen">{loesungen}</div>
<script id="dr-koepfe" type="application/json">{json.dumps(koepfe, ensure_ascii=False).replace("<", chr(92) + "u003c")}</script>
<template id="dr-vorrat">{seiten}</template>"""
