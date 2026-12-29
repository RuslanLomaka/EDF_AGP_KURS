#!/usr/bin/env python3
"""Builds the static site into site/dist/ (served at the domain root).

    python3 site/build.py

Content:
  site/content/artikel/*.md       articles (one per course handout); images in site/content/artikel/bilder/
  site/content/edv-kurs/*.md      interactive lessons with steps; images in site/content/edv-kurs/bilder/
  site/themen.yaml                allowed article topics, in display order
The build stops with "ERROR in <file>: <reason>" on any content mistake and checks every link and anchor
in the finished site. Needs: pandoc, PyYAML; segno for lessons with a worksheet (druck.py).
"""
import calendar
import functools
import hashlib
import html
import itertools
import json
import math
import os
import posixpath
import re
import shutil
import subprocess
import threading
import wave
import zipfile
from concurrent.futures import ThreadPoolExecutor, as_completed
from datetime import date, timedelta
from html.parser import HTMLParser
from pathlib import Path
from urllib.parse import quote, unquote, urlsplit

import yaml

import druck

# KURS_SITE: optional path to a site/ tree (for tests and vergleich.py). Default: this directory.
SITE = Path(os.environ["KURS_SITE"]).resolve() if os.environ.get("KURS_SITE") else Path(__file__).resolve().parent
REPO = SITE.parent
CONTENT = SITE / "content"
DIST = SITE / "dist"
# Where the site is served: "pi" (the owner's Pi behind Cloudflare) or "github-pages" (the copy built by
# site/pages.py). Only the hosting parts of the privacy texts depend on it.
HOSTING = os.environ.get("KURS_HOSTING", "pi")
ADRESSE = os.environ.get("KURS_ADRESSE", "edv.ruslanlomaka.org")
BRAND = "Kursmaterial"
NAV = [("start", "/", "Start"), ("lektionen", "/programm/", "Alle Lektionen")]
WOCHENTAGE = ["Montag", "Dienstag", "Mittwoch", "Donnerstag", "Freitag", "Samstag", "Sonntag"]
MONATE = ["Januar", "Februar", "März", "April", "Mai", "Juni", "Juli", "August", "September", "Oktober",
          "November", "Dezember"]
TYP = {".xlsx": "Excel", ".docx": "Word", ".pdf": "PDF", ".zip": "ZIP"}
BOXES = {"kurz", "ergaenzung", "info", "achtung", "schritte", "prinzip", "zeichen", "notiz", "prompt", "vorlage", "profi", "fall", "muster"}
# every area of the programme gets a colour (in programm.yaml order); its lessons use it everywhere. All readable as text on white.
FARBEN = ["#047857", "#4338ca", "#c2410c", "#be185d", "#0369a1", "#7c3aed", "#a16207", "#0f766e"]
SVG = ('<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" '
       'stroke-linejoin="round" aria-hidden="true">{}</svg>')
ICON_KURS = SVG.format('<rect x="3" y="4" width="18" height="12" rx="2"/><path d="M8 20h8M12 16v4"/>')
SYMBOLE = {  # icons of the programme areas (site/programm.yaml, 'symbol')
    "lupe": SVG.format('<circle cx="11" cy="11" r="7"/><path d="m20.5 20.5-4.5-4.5"/>'),
    "haus": SVG.format('<path d="M3 11.5 12 4l9 7.5"/><path d="M5.5 10v10h13V10"/><path d="M10 20v-6h4v6"/>'),
    "koffer": SVG.format('<rect x="3" y="7" width="18" height="13" rx="2"/><path d="M8.5 7V5a1.5 1.5 0 0 1 1.5-1.5h4A1.5 1.5 0 0 1 15.5 5v2M3 13h18"/>'),
    "computer": ICON_KURS,
    "hut": SVG.format('<path d="M12 5 2 10l10 5 10-5z"/><path d="M6 12.2V17c3.5 2.4 8.5 2.4 12 0v-4.8M22 10v5"/>'),
    "laden": SVG.format('<path d="M4.5 11v9h15v-9"/><path d="M3 10.5 5 4h14l2 6.5z"/><path d="M10 20v-5h4v5"/>'),
}
LEHRER = "teacher"  # /<page>/teacher/: the same page with the teacher's notes; behind a password, linked only from the start page
SLUG = re.compile(r"[a-z0-9]+(-[a-z0-9]+)*")
DATUM = re.compile(r"\d{4}-\d{2}-\d{2}")
DATEINAME = re.compile(r"[A-Za-z0-9][A-Za-z0-9._-]*")
# 'online' copy of a printout: a Google Docs/Sheets/Slides "make a copy" link, so learners never edit the master
ONLINE_KOPIE = re.compile(r"https://docs\.google\.com/(document|spreadsheets|presentation)/d/[A-Za-z0-9_-]+/copy")
ASSET_VERSION = {}

esc = html.escape


# ---------------------------------------------------------------- reading and checking content

def fail(path, msg, line=None):
    """Stop the build. Optional 1-based line number of the mistake in the source file."""
    where = path.relative_to(REPO) if path.is_absolute() else path
    if line is not None:
        raise SystemExit(f"ERROR in {where}:{line}: {msg}")
    raise SystemExit(f"ERROR in {where}: {msg}")


def line_of(text, needle):
    """1-based line of the first occurrence of needle in text, or None."""
    if not needle:
        return None
    idx = text.find(needle)
    if idx < 0:
        return None
    return text.count("\n", 0, idx) + 1


def fail_at(path, text, needle, msg):
    fail(path, msg, line=line_of(text, needle))


def read_source(path):
    """Returns (front matter dict, Markdown body)."""
    m = re.match(r"---\n(.*?)\n---\n(.*)", path.read_text(encoding="utf-8"), re.S)
    if not m:
        fail(path, "the file must start with front matter between two '---' lines")
    try:
        meta = yaml.safe_load(m.group(1))
    except yaml.YAMLError as e:
        fail(path, f"front matter is not valid YAML: {e}")
    if not isinstance(meta, dict):
        fail(path, "front matter must be 'key: value' lines")
    return meta, m.group(2)


def text(path, meta, key, required=True):
    value = meta.get(key)
    if value in (None, ""):
        if required:
            fail(path, f"'{key}' is missing")
        return ""
    if not isinstance(value, str):
        fail(path, f"'{key}' must be text (put it in quotes)")
    return value.strip()


def text_list(path, meta, key):
    value = meta.get(key) or []
    if not isinstance(value, list) or not all(isinstance(x, str) and x.strip() for x in value):
        fail(path, f"'{key}' must be a list with one entry per line, each starting with '- '")
    return [x.strip() for x in value]


def slug_of(path, meta):
    slug = text(path, meta, "slug")
    if slug != path.stem:
        fail(path, f"slug '{slug}' must equal the file name '{path.stem}'")
    if not SLUG.fullmatch(slug):
        fail(path, f"slug '{slug}' may only contain a-z, 0-9 and single hyphens (no umlauts, no spaces)")
    return slug


def datum_of(path, meta):
    value = meta.get("datum")
    if value in (None, ""):
        return ""
    value = str(value)  # YAML may already have parsed an unquoted date
    try:
        if not DATUM.fullmatch(value):
            raise ValueError
        date.fromisoformat(value)
    except ValueError:
        fail(path, f"datum '{value}' must be a real date written as YYYY-MM-DD, e.g. \"2026-10-30\"")
    return value


# Pronunciation hint after a hard word: [**Fach**·hoch·schul·rei·fe]{.aussprache} (syllables, stressed one bold).
AUSSPRACHE = re.compile(r"\[[^\[\]\n]*\]\{\.aussprache\}")


def pandoc(path, body, to):
    if to != "html5":
        body = AUSSPRACHE.sub("", body)  # hints stay out of the plain text (search index)
    # yaml_metadata_block is off: a '---' block inside the text must stay text, not vanish as metadata
    r = subprocess.run(["pandoc", "--from", "markdown-yaml_metadata_block", "--to", to, "--wrap=none",
                        "--fail-if-warnings"], input=body, capture_output=True, text=True)
    if r.returncode != 0:
        fail(path, "pandoc: " + (r.stderr.strip() or f"exit code {r.returncode}"))
    if to != "html5":
        return r.stdout
    # screen readers already read the word itself; the syllable hint is for the eyes
    return bild_version(r.stdout).replace('<span class="aussprache">', '<span class="aussprache" aria-hidden="true">')


def bild_version(html_text):
    """Pictures get ?v=<hash of the file>: after a change, browsers and Cloudflare load the new drawing at once
    instead of showing the old one from their cache."""
    def ersetze(m):
        datei = CONTENT / m.group(1).lstrip("/")
        if not datei.is_file():
            return m.group(0)  # the link check reports it
        return f'src="{m.group(1)}?v={hashlib.sha256(datei.read_bytes()).hexdigest()[:8]}"'
    return re.sub(r'src="(/(?:artikel|edv-kurs)/bilder/[^"?#]+)"', ersetze, html_text)


def split_notizen(path, body):
    """Teacher notes are '::: notiz' boxes. Returns (body without them, body with them).
    Only the plain form is stripped; odd spellings (:::: notiz, ::: {.notiz}) would reach
    pandoc and show on the public page – the built-site check catches that."""
    ohne, im_kasten = [], False
    for nr, line in enumerate(body.split("\n"), 1):
        if line.strip() == "::: notiz":
            if im_kasten:
                fail(path, f"line {nr}: '::: notiz' inside another '::: notiz' box")
            im_kasten = True
        elif im_kasten and line.startswith(":::"):
            if line.strip() != ":::":
                fail(path, f"line {nr}: a '::: notiz' box cannot contain other boxes")
            im_kasten = False
        elif not im_kasten:
            ohne.append(line)
    if im_kasten:
        fail(path, "a '::: notiz' box is not closed")
    return "\n".join(ohne), body


UEBUNG_BLOCK = re.compile(r"^```uebung[ \t]*\n(.*?)^```[ \t]*$", re.M | re.S)
STILLEPOST_BLOCK = re.compile(r"^```stillepost[ \t]*\n(.*?)^```[ \t]*$", re.M | re.S)
KARTEN_BLOCK = re.compile(r"^```karten[ \t]*\n(.*?)^```[ \t]*$", re.M | re.S)
ABENTEUER_BLOCK = re.compile(r"^```abenteuer[ \t]*\n(.*?)^```[ \t]*$", re.M | re.S)
UHR_BLOCK = re.compile(r"^```uhr[ \t]*\n(.*?)^```[ \t]*$", re.M | re.S)
FEIERTAGE_BLOCK = re.compile(r"^```feiertage[ \t]*\n(.*?)^```[ \t]*$", re.M | re.S)


def uebung_id(path, nr, d, gesehen):
    """Stable id for progress: optional YAML 'id', else slug from the question. Must be unique in the file."""
    raw = d.get("id")
    if raw is None or raw == "":
        basis = (d["frage"].lower()
                 .replace("ä", "ae").replace("ö", "oe").replace("ü", "ue").replace("ß", "ss"))
        basis = re.sub(r"[^a-z0-9]+", "-", basis).strip("-") or f"uebung-{nr}"
        uid = basis[:48]
    else:
        if not isinstance(raw, str) or not SLUG.fullmatch(raw):
            fail_at(path, path.read_text(encoding="utf-8"), str(raw),
                    f"exercise {nr}: 'id' may only contain a-z, 0-9 and single hyphens")
        uid = raw
    if uid in gesehen:
        fail(path, f"exercise {nr}: duplicate id '{uid}' (each exercise needs its own id)")
    gesehen.add(uid)
    return uid


def luecke_ok(antwort):
    """Decision 4: a gap holds one word, or one number with its unit (e.g. '48 Stunden', '3.000 Euro')."""
    a = antwort.strip()
    if not a or "\n" in a:
        return False
    teile = a.split()
    if len(teile) == 1:
        return True
    if len(teile) == 2 and re.fullmatch(r"[\d.,]+", teile[0]):
        return True
    return False


def uebungen(path, body, vorleser=None):
    """Exercises are ```uebung blocks (YAML). They become placeholders before pandoc and finished HTML afterwards."""
    fertig = []
    gesehen = set()
    def ersetze(m):
        try:
            daten = yaml.safe_load(m.group(1))
        except yaml.YAMLError as e:
            fail(path, f"exercise {len(fertig) + 1}: invalid YAML: {e}",
                 line=line_of(body, m.group(0)[:40]))
        fertig.append(uebung_html(path, len(fertig) + 1, daten, gesehen))
        return f"<!--uebung-{len(fertig) - 1}-->"
    def stillepost(m):
        try:
            daten = yaml.safe_load(m.group(1))
        except yaml.YAMLError as e:
            fail(path, f"stillepost: invalid YAML: {e}")
        fertig.append(stillepost_html(path, daten))
        return f"<!--uebung-{len(fertig) - 1}-->"
    def karten(m):
        try:
            daten = yaml.safe_load(m.group(1))
        except yaml.YAMLError as e:
            fail(path, f"karten: invalid YAML: {e}", line=line_of(body, m.group(0)[:40]))
        fertig.append(karten_html(path, daten))
        return f"<!--uebung-{len(fertig) - 1}-->"
    def abenteuer(m):
        fertig.append(abenteuer_html(path, m.group(1).strip(), vorleser))
        return f"<!--uebung-{len(fertig) - 1}-->"
    def uhr(m):
        try:
            daten = yaml.safe_load(m.group(1))
        except yaml.YAMLError as e:
            fail(path, f"uhr: invalid YAML: {e}")
        fertig.append(uhr_html(path, daten))
        return f"<!--uebung-{len(fertig) - 1}-->"
    body = UEBUNG_BLOCK.sub(ersetze, body)
    body = KARTEN_BLOCK.sub(karten, body)
    body = ABENTEUER_BLOCK.sub(abenteuer, body)
    body = UHR_BLOCK.sub(uhr, body)
    def feiertage(m):
        try:
            daten = yaml.safe_load(m.group(1))
        except yaml.YAMLError as e:
            fail(path, f"feiertage: invalid YAML: {e}")
        fertig.append(feiertage_html(path, daten))
        return f"<!--uebung-{len(fertig) - 1}-->"
    body = FEIERTAGE_BLOCK.sub(feiertage, body)
    return STILLEPOST_BLOCK.sub(stillepost, body), fertig


def karten_html(path, d):
    """```karten: a deck of cards for class games (role plays, pantomime). karten.js draws them one by one in a random
    order, in big print for a phone or the touch board. "titel" (required), "hinweis" (how to play), "verdeckt: true"
    (a drawn card stays covered until it is tapped, so only the player sees it), "tipps_verdeckt: true" (each tipp, for
    example a suggested solution, appears only after "Vorschlag zeigen"), "karten": 4 to 60 cards, each a text or
    {text, tipp}. Without JavaScript all cards are listed."""
    if not isinstance(d, dict) or not isinstance(d.get("titel"), str) or not d["titel"].strip():
        fail(path, "karten: needs 'titel' (text)")
    hinweis = d.get("hinweis", "")
    verdeckt = d.get("verdeckt", False)
    tipps_verdeckt = d.get("tipps_verdeckt", False)
    if not isinstance(hinweis, str) or not isinstance(verdeckt, bool) or not isinstance(tipps_verdeckt, bool):
        fail(path, f"karten '{d['titel']}': 'hinweis' must be text, 'verdeckt' and 'tipps_verdeckt' true or false")
    liste = d.get("karten")
    if not isinstance(liste, list) or not 4 <= len(liste) <= 60:
        fail(path, f"karten '{d['titel']}': 'karten' needs a list of 4 to 60 cards")
    karten = []
    for k in liste:
        if isinstance(k, str):
            k = {"text": k}
        if not isinstance(k, dict) or not isinstance(k.get("text"), str) or not k["text"].strip() \
                or not isinstance(k.get("tipp", ""), str) or set(k) - {"text", "tipp"}:
            fail(path, f"karten '{d['titel']}': every card is a text or has 'text' and an optional 'tipp': {k!r}")
        karten.append({"text": k["text"].strip(), "tipp": k.get("tipp", "").strip()})
    alle = "".join(f'<li>{esc(k["text"])}' + (f'<br><span class="hinweis">{esc(k["tipp"])}</span>' if k["tipp"] else "")
                   + "</li>" for k in karten)
    daten = esc(json.dumps(karten, ensure_ascii=False))
    return (f'<div class="karten" data-karten="{daten}"{" data-verdeckt" if verdeckt else ""}'
            f'{" data-tipps-verdeckt" if tipps_verdeckt else ""}>'
            f'<p class="karten-titel">{esc(d["titel"].strip())}</p>'
            + (f'<p class="karten-hinweis">{esc(hinweis.strip())}</p>' if hinweis.strip() else "")
            + '<div class="karten-spiel" hidden></div>'
            f'<details class="karten-alle"><summary>Alle Karten ansehen ({len(karten)})</summary><ol>{alle}</ol></details>'
            '</div>')


# ---------- the role-playing game (```abenteuer) and the clock (```uhr)

# Map letters. Floors: . office, "," kitchen, : meeting room, p pavement, g grass, s street. D door.
# Walls: # wall, W wall seen from the front, F with window, U with clock, w whiteboard.
# Things: c counter, M desk, S chair, t table, K kitchen, Q fridge, B birthday cake, R shelf, P plant, C copier,
# H bus stop, b bicycle, A tree, L lamp.
# Outside: E brick wall, f window, d closed door, Z pillar, X roof, h gravel path, v cycle path, a crossing, z fence, j hedge,
# i bench, m snowman, r slide (two tiles), ~ pond. Inside: N notice board, l lockers, x fuse box, d closed door, V vending
# machine, q machine, u cable drum, k toys, e work bench, G globe, y school cone.
# Fairy tale: _ stone floor, o wooden bridge, I wall with a torch, J forge, n toadstool, Y heap of forms. Circus: * sawdust ring. Detective story: O pile of parcels.
# Film studio: 1 film camera, 2 spotlight. Sailing ship and island: 3 open sea, 4 rail, 5 mast with sail (draws far up), 6 palm tree, 7 chest of coins. Weather factory: 8 open sky, 9 floor of cloud.
# Football ground: ( mown pitch, ) white line on it (joins its neighbours), / stand with fans, | goal (several side by side).
# Airport of the storks: Ω nest with eggs on a roof, ¥ windsock, ¢ trolley with suitcases.
# Workshop in winter: [ and ] back and front of a sleigh (side by side), ^ fir tree with candles.
# Stone Age: % cliff, ? mouth of a cave, ! wall inside the cave with paintings, = tent of hides, + campfire with a pot, & skull of a mammoth, @ boulder.
# Tailor's shop of the superheroes: Б tailor's dummy, Ц rail with costumes.
# Launderette of the secret service: Θ washing machine, Ж dish antenna on the roof.
# Allotment garden: Γ garden gnome, Φ sunflower, Π giant pumpkin, Λ beans on poles.
# Mount Olympus: Д amphora, Ю marble statue.
# Music festival: Э tower of loudspeakers, Ф drum kit, Ш tour bus (three or more side by side).
# Nursery: Ъ tower of building blocks, Й giant slipper. Aliens: Ы ripe wheat, Л flying saucer (needs two free tiles left and right), Я desk full of buttons.
# Castle of the vampires: Ч coffin, И tomatoes on a stake.
# Sea of the calendar: Ξ giant painted egg, Σ paper lantern on a pole (shines), Ψ maypole with ribbons.
BEGEHBAR = ".,:_*pgDhvao9()"
WESEN = ("drache", "geist", "irrlicht", "roboter", "yeti", "papagei", "schnecke", "ameise", "grille", "wespe", "marienkaefer", "muecke", "krake", "hai", "krabbe", "storch", "eule", "besen", "kannengeist", "zwerg", "maulwurf", "hase", "gans", "rechner", "fledermaus", "monster", "alien")
KASSENWORTE = {"behaelter", "muenzen", "karte", "oeffnen", "schliessen", "zu", "noch", "ab", "vorher", "weg", "rest"}  # own words of "art: kasse"
KACHELN = set(BEGEHBAR + "s#WFUwTcMStKQBRPCHbALkeGyEfdZXzjimr~NlxVquIJnYO0123456789%?!=+&@$/|[]^<>{};-Δ§£¦¤°ψƒµø¶Ω¥¢ΓΦΠΛΞΣΨΘЖБЦДЮЭФШЧИЪЙЫЛЯ")
REGIE = {"blick": {"an", "boden", "weg", "starr"}, "gesicht": {"laecheln", "ernst", "breit", "genervt"}, "haltung": {"aufrecht", "krumm", "hocke", "beugen"},
         "haende": {"offen", "geben", "tasche", "arme", "handy", "schulter", "zeigen"}, "abstand": {"arm", "nah", "weit"},
         "stimme": {"ruhig", "laut", "leise"}}  # settings of an actor; words and drawings: abenteuer-regie.js, pose() in abenteuer-bilder.js
KRAEFTE = ("mut", "geduld", "ordnung")
FRISUREN = {"kurz", "lang", "locken", "dutt", "glatze", "tuch"}
DINGE = set("handschuh stifte radierer schokolade seil ball kaffee hammer brokkoli brief buch schluessel ordner stempel mond sonne stern muenzen urkunde helm gruppe paket handy lupe klammer pfeife wurst glocke moehre blume ei laterne stiefel".split())  # abenteuer-bilder.js


def aufgabe_pruefen(s, wo, txt, ort, fail, gemeinsam=None):
    """The content of a task in a game (scene with "art"); returns its text version. The tasks run in abenteuer-spiele.js."""
    def paarliste(key, von, bis):
        x = s.get(key)
        if not isinstance(x, list) or not von <= len(x) <= bis:
            fail(f"{wo}: '{key}' needs {von} to {bis} entries")
        return x
    txt(s.get("frage"), f"{wo}: 'frage'")
    if s["art"] == "sammeln":
        for key in ("wahl", "ja", "nein", "tasche"):
            txt(s.get(key), f"{wo}: '{key}'")
        for x in paarliste("dinge", 4, 10):
            for key in ("name", "text"):
                txt(x.get(key), f"{wo}: dinge: '{key}'")
            if x.get("bild") not in DINGE:
                fail(f"{wo}: 'bild' must be one of {', '.join(sorted(DINGE))}")
            ort(x.get("bei"), f"{wo}: {x['name']}", frei=True)
        return [f"{x['name']}: {s['ja'] if x.get('gut') else s['nein']}. {x['text']}" for x in s["dinge"]]
    if s["art"] == "fangen":
        for x in paarliste("faellt", 6, 16):
            if len(txt(x.get("text"), f"{wo}: faellt: 'text'")) > 16:
                fail(f"{wo}: '{x['text']}' is too long to fall (at most 16 characters)")
        return ["Richtig: " + ", ".join(x["text"] for x in s["faellt"] if x.get("gut")),
                "Falsch: " + ", ".join(x["text"] for x in s["faellt"] if not x.get("gut"))]
    if s["art"] == "verbinden":
        txt(s.get("fertig"), f"{wo}: 'fertig'")
        for x in paarliste("paare", 3, 6):
            if not isinstance(x, list) or len(x) != 2:
                fail(f"{wo}: every entry of 'paare' is [left, right]")
            for t in x:
                txt(t, f"{wo}: paare")
        return [f"{a} – {b}" for a, b in s["paare"]]
    if s["art"] == "verteidigen":  # helpers, doubts and cards stand once in "verteidigung"; each level names what it uses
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
    if s["art"] == "wuerfeln":  # rounds against somebody; dice, backpack and cookies stand once in "wuerfel"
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
    if s["art"] == "akte":  # an advert or message: find the clues, check the company, stamp it ECHT or FAKE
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
    if s["art"] == "programm":  # put commands into the right order; a robot carries them out literally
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
    if s["art"] == "graben":  # an excavation: stations of a CV into layers, the newest on top; then find and explain the gap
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
    if s["art"] == "regie":  # a silent film: set the body language of an actor, film it, see what the other person understood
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
    if s["art"] == "abrechnen":  # payday: which lines of the slip and of the own time sheet count? The balance shows it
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
    if s["art"] == "kasse":  # pay day: who may take money from the gross pay? what is left is the net pay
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
    if s["art"] == "pfiff":  # referee at work: no card, a warning or dismissal possible? the same rules as karte() in abenteuer-pfiff.js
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
    if s["art"] == "sitzung":  # a meeting of the works council: step of the ladder, four doubts, the wording, the vote (abenteuer-sitzung.js)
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
    if s["art"] == "kochen":  # angry words become feedback: taste, three things into the pot, the four ears (abenteuer-kochen.js)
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
    if s["art"] == "tarif":  # collective bargaining: questions about the rules, then a package (abenteuer-tarif.js, same rules)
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
    if s["art"] == "schicht":  # a shift plan that must follow the law; the same rules as fehler() in abenteuer-schicht.js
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
    if s["art"] == "brief":  # reading a letter: which line, which last day, what to do? The deadline follows letzterTag() in abenteuer-brief.js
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
    if s["art"] == "bruecke":  # bridges of leave over the sea of days: which feasts are legal holidays here, then the longest chain (abenteuer-bruecke.js)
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
    if s["art"] == "freigeben":  # sharing a book: everybody gets the role they need, then the right older version (abenteuer-freigeben.js)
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
    if s["art"] == "wunsch":  # a wish for a genie who takes everything literally, then his answer is compared with the facts (abenteuer-wunsch.js)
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
    if s["art"] == "schwaerzen":  # a letter for a computer that keeps no secrets: black out what is private, then compare its explanation with the letter (abenteuer-schwaerzen.js)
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
    if s["art"] == "schneidern":  # a CV made to measure: sort the lines of an advert, then sew an honest proof onto every demand (abenteuer-schneidern.js)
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
    if s["art"] == "laufzettel":  # which offices does a founder need? one slip per person (abenteuer-laufzettel.js)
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
    if s["art"] == "mischpult":  # profit and debts on a mixing desk, one fader per person (abenteuer-mischpult.js)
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
    if s["art"] == "gruft":  # three coffins for three answers: every letter goes into the right one (abenteuer-gruft.js)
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
    fail(f"{wo}: unknown 'art' (sammeln, fangen, verbinden, verteidigen, wuerfeln, akte, programm, graben, regie, abrechnen, kasse, schicht, pfiff, sitzung, brief, tarif, kochen, freigeben, wunsch, bruecke, schwaerzen, schneidern, laufzettel, mischpult, gruft)")


def abenteuer_html(path, block, vorleser=None):
    """```abenteuer: a small role-playing game. The block names a YAML file next to the article ("datei: <slug>.abenteuer.yaml")
    with the map, the people, the scenes and hidden discoveries; abenteuer.js draws and runs it. Every scene is a talk with one
    person: 3 answers, worth 2 (very good), 1 (all right) and 0 points, each with a reaction ("wirkung"). "tipp" helps after a
    weak answer, "merke" explains the rule, "satz" is the phrase the learner collects. Scenes follow each other unless "weiter"
    (scene or answer) names another scene; "ende" ends the game. Without JavaScript the whole story can be read as text."""
    m = re.fullmatch(r"datei:\s*([a-z0-9-]+(?:\.en)?\.abenteuer\.yaml)", block)
    if not m:
        fail(path, "abenteuer: the block holds one line, 'datei: <slug>.abenteuer.yaml'")
    quelle = path.parent / m.group(1)
    if not quelle.is_file():
        fail(path, f"abenteuer: file not found: {m.group(1)}")
    try:
        d = yaml.safe_load(quelle.read_text(encoding="utf-8"))
    except yaml.YAMLError as e:
        fail(quelle, f"not valid YAML: {e}")

    def txt(x, wo):
        if not isinstance(x, str) or not x.strip():
            fail(quelle, f"{wo} must be text")
        return x.strip()
    if not isinstance(d, dict):
        fail(quelle, "must be 'key: value' lines")
    for key in ("titel", "einleitung"):
        txt(d.get(key), f"'{key}'")
    ende = d.get("ende")
    if not isinstance(ende, dict):
        fail(quelle, "'ende' needs titel (headline at the end), ort (e.g. \"im Büro\") and alle (all secrets found)")
    for key in ("titel", "ort", "alle"):
        txt(ende.get(key), f"ende: '{key}'")
    # places: "orte" ({id: {titel, wann, karte, start, …}}), or one place with karte, start and wetter at the top
    orte = d.pop("orte", None)
    if orte is None:
        orte = {"spielfeld": {"titel": d["titel"], "karte": d.pop("karte", None), "start": d.pop("start", None), "wetter": d.pop("wetter", "regen"),
                              "jahreszeit": "sommer"}}
        orte["spielfeld"]["jahreszeit"] = "winter" if orte["spielfeld"]["wetter"] == "schnee" else "sommer"
    if not isinstance(orte, dict) or not orte:
        fail(quelle, "'orte' needs the places by name")

    def ort(o, wo, frei=False, in_ort=None):
        karte = orte[in_ort or erster]["karte"]
        if not isinstance(o, list) or len(o) != 2 or not all(isinstance(v, int) for v in o) \
                or not (0 <= o[0] < len(karte[0]) and 0 <= o[1] < len(karte)):
            fail(quelle, f"{wo} must be a place on the map: [column, row], counted from 0")
        if frei and karte[o[1]][o[0]] not in BEGEHBAR:
            fail(quelle, f"{wo} {o} is '{karte[o[1]][o[0]]}', nobody can walk there")
        return o
    erster = next(iter(orte))
    for oid, o in orte.items():
        txt(o.get("titel"), f"{oid}: 'titel'")
        karte = o.get("karte")
        if not isinstance(karte, list) or len(karte) < 5 or not all(isinstance(z, str) and len(z) == len(karte[0]) for z in karte):
            fail(quelle, f"'karte' of {oid} needs at least 5 rows of the same length")
        if set("".join(karte)) - KACHELN:
            fail(quelle, f"'karte': unknown letters {sorted(set(''.join(karte)) - KACHELN)}")
        ort(o.get("start"), "'start'", True, oid)
        o["id"] = oid
        jahr = o.setdefault("jahreszeit", "sommer")
        o.setdefault("wetter", {"winter": "schnee", "herbst": "laub"}.get(jahr, "keins"))
        o.setdefault("licht", "tag")
        for key, erlaubt in (("jahreszeit", ("winter", "fruehling", "sommer", "herbst", "wueste", "meer")), ("wetter", ("regen", "schnee", "laub", "blasen", "konfetti", "keins")),
                             ("licht", ("tag", "abend", "nacht", "dunkel"))):
            if o[key] not in erlaubt:
                fail(quelle, f"{oid}: '{key}' must be {', '.join(erlaubt[:-1])} or {erlaubt[-1]}")
        for t in o.setdefault("tiere", []):
            if t.get("art") not in ("hund", "katze", "ente", "schmetterling", "mammut", "ren", "kamel", "fisch"):
                fail(quelle, f"{oid}: 'tiere' can be hund, katze, ente, schmetterling, ren (reindeer), kamel, fisch or mammut")
            ort(t.get("von"), f"{oid}: tiere 'von'", in_ort=oid)
            ort(t.get("bis"), f"{oid}: tiere 'bis'", in_ort=oid)
        for v in o.setdefault("verkehr", []):
            if v.get("art") not in ("rad", "auto") or v.get("richtung") not in ("links", "rechts") or not isinstance(v.get("reihe"), int) \
                    or not 0 < v["reihe"] < len(karte) - 1:
                fail(quelle, f"{oid}: 'verkehr' needs art (rad, auto), reihe (row, not the first or last) and richtung (links, rechts)")
            v.setdefault("tempo", 4)
            v.setdefault("abstand", 9)
            if v["reihe"] == o["start"][1]:
                fail(quelle, f"{oid}: nobody can start in the middle of the traffic")
        if any(set(karte[v["reihe"]]) & set(BEGEHBAR) for v in o["verkehr"]):  # people have to cross it
            txt(o.get("warnung"), f"{oid}: 'warnung' (what one reads at the edge of the lane)")
            if not isinstance(o.get("klingeln"), list) or not o["klingeln"]:
                fail(quelle, f"{oid}: 'klingeln' needs a list of lines for a crash")

    def liste(key, von, bis):
        x = d.get(key)
        if not isinstance(x, list) or not von <= len(x) <= bis or not all(isinstance(e, dict) for e in x):
            fail(quelle, f"'{key}' needs a list of {von} to {bis} entries")
        return x

    def aussehen(a, wo):
        if isinstance(a, dict) and "wesen" in a:
            if a["wesen"] not in WESEN:
                fail(quelle, f"{wo}: 'wesen' must be one of {', '.join(WESEN)}")
            if a["wesen"] in ("monster", "alien"):
                if not re.fullmatch(r"#[0-9a-f]{6}", str(a.get("farbe", "#000000"))):
                    fail(quelle, f"{wo}: 'farbe' of a monster or alien is a colour as #rrggbb")
                return
            if a.get("farbe", "weiss") not in ("weiss", "rosa"):
                fail(quelle, f"{wo}: 'farbe' of a ghost can be weiss or rosa")
            return
        if isinstance(a, dict) and a.get("hut", "helm") not in ("helm", "spitz", "krone", "kapitaen", "cowboy", "zipfel", "pharao", "koch", "narr") \
                or isinstance(a, dict) and not re.fullmatch(r"#[0-9a-f]{6}", str(a.get("hutfarbe", "#d92d20"))):
            fail(quelle, f"{wo}: 'hut' can be helm, spitz, krone, kapitaen, cowboy, pharao, koch, narr or zipfel (with hutfarbe as #rrggbb)")
        if not isinstance(a, dict) or a.get("frisur") not in FRISUREN \
                or not all(re.fullmatch(r"#[0-9a-f]{6}", str(a.get(k, ""))) for k in ("haut", "haar", "hemd", "hose")):
            fail(quelle, f"{wo}: 'aussehen' needs frisur ({', '.join(sorted(FRISUREN))}) and the colours haut, haar, hemd, hose as #rrggbb")
        if not all(re.fullmatch(r"#[0-9a-f]{6}", str(a.get(k, "#d92d20"))) for k in ("umhang", "maske")):
            fail(quelle, f"{wo}: 'umhang' (cape) and 'maske' are colours as #rrggbb")
    for h in liste("helden", 2, 6):
        for key in ("name", "vorname", "anrede"):
            txt(h.get(key), f"helden: '{key}'")
        aussehen(h.get("aussehen"), h["name"])
        if "wuerfel" in d and (not isinstance(h.get("kraft"), dict) or set(h["kraft"]) != set(KRAEFTE) or sum(h["kraft"].values()) != 6):
            fail(quelle, f"{h['name']}: 'kraft' needs {', '.join(KRAEFTE)}, together 6 points")
    worte = (d.get("kasse") or {}).get("worte")
    if worte is not None and (not isinstance(worte, dict) or set(worte) != KASSENWORTE or not all(isinstance(x, str) for x in worte.values())):
        fail(quelle, f"kasse: 'worte' needs texts for {', '.join(sorted(KASSENWORTE))}")
    for bid, b in ((d.get("kasse") or {}).get("boten") or {}).items():
        txt(b.get("name"), f"kasse: boten: {bid}: 'name'")
        aussehen(b.get("aussehen"), f"kasse: boten: {bid}")
    for bid, b in (d.get("team") or {}).items():
        for key in ("name", "rolle"):
            txt(b.get(key), f"team: {bid}: '{key}'")
        aussehen(b.get("aussehen"), f"team: {bid}")
    personen = {}
    for p in liste("personen", 1, 24):
        pid = txt(p.get("id"), "personen: 'id'")
        txt(p.get("name"), f"{pid}: 'name'")
        for t in p["nebenbei"] if isinstance(p.get("nebenbei"), list) and p["nebenbei"] else [p.get("nebenbei")]:
            txt(t, f"{pid}: 'nebenbei'")
        if "aussehen" in p:
            aussehen(p["aussehen"], pid)
        if p.setdefault("ort", erster) not in orte:
            fail(quelle, f"{pid}: unknown 'ort': {p['ort']}")
        ort(p.get("steht"), f"{pid}: 'steht'", "aussehen" in p, p["ort"])
        ort(p.get("treff"), f"{pid}: 'treff'", True, p["ort"])
        personen[pid] = p
    szenen = liste("szenen", 2, 20)
    ids = [txt(s.get("id"), "szenen: 'id'") for s in szenen]
    if len(set(ids)) < len(ids) or "ende" in ids or "start" in ids:
        fail(quelle, "every scene needs its own 'id' ('ende' and 'start' are reserved)")
    for i, s in enumerate(szenen):
        wo = f"scene '{s['id']}'"
        if s.get("bei") not in personen:
            fail(quelle, f"{wo}: 'bei' must be one of {', '.join(personen)}")
        for key in ("auftrag", "text", "tipp", "merke", "satz"):
            txt(s.get(key), f"{wo}: '{key}'")
        if not re.fullmatch(r"\d{1,2}:\d\d", str(s.get("uhr", ""))):
            fail(quelle, f"{wo}: 'uhr' must be a time in quotes, e.g. \"8:10\"")
        hier = s.setdefault("ort", personen[s["bei"]]["ort"])
        if hier not in orte:
            fail(quelle, f"{wo}: unknown 'ort': {hier}")
        if hier != personen[s["bei"]]["ort"] and s["bei"] not in (s.get("plaetze") or {}):
            fail(quelle, f"{wo}: {s['bei']} is not in {hier}; name the place under 'plaetze'")
        for pid, o in (s.get("plaetze") or {}).items():
            if pid not in personen:
                fail(quelle, f"{wo}: 'plaetze' names an unknown person: {pid}")
            ort(o, f"{wo}: place of {pid}", True, hier)
        if "treff" in s:
            ort(s["treff"], f"{wo}: 'treff'", True, hier)
        if "knopf" in s:
            txt(s["knopf"], f"{wo}: 'knopf'")
        if "art" in s:  # a task instead of a talk
            if s.get("person", s["bei"]) not in personen:
                fail(quelle, f"{wo}: 'person' must be one of {', '.join(personen)}")
            if s["art"] == "regie" and (s.get("partner") not in personen or s.get("spielt", s["bei"]) not in personen):
                fail(quelle, f"{wo}: 'partner' (and 'spielt', if somebody else than the learner acts) must be one of {', '.join(personen)}")
            if s["art"] == "abrechnen" and (s.get("kasse") not in personen or s.get("wer", s["kasse"]) not in personen):
                fail(quelle, f"{wo}: 'kasse' (who pays) and 'wer' (whose money it is, if not the learner's) must be one of {', '.join(personen)}")
            s["lesen"] = aufgabe_pruefen(s, wo, txt, lambda o, w, frei: ort(o, w, frei, hier), lambda t: fail(quelle, t), d.get({"wuerfeln": "wuerfel", "kasse": "kasse", "pfiff": "team", "sitzung": "team", "tarif": "team", "kochen": "team", "freigeben": "team", "wunsch": "team", "schwaerzen": "team", "schneidern": "team", "laufzettel": "team", "mischpult": "team", "gruft": "team"}.get(s["art"], "verteidigung")))
            if not isinstance(s.get("wirkung"), list) or len(s["wirkung"]) != 3 or not all(isinstance(t, str) and t.strip() for t in s["wirkung"]):
                fail(quelle, f"{wo}: 'wirkung' needs three reactions: for 0, 1 and 2 points")
        antworten = s.get("antworten") if "art" not in s else [{"punkte": 2 - n, "text": "–", "wirkung": s["wirkung"][2 - n]} for n in range(3)]
        if not isinstance(antworten, list) or len(antworten) != 3 or sorted(a.get("punkte", -1) for a in antworten) != [0, 1, 2]:
            fail(quelle, f"{wo}: needs 3 'antworten' worth 2, 1 and 0 points")
        for a in antworten:
            txt(a.get("text"), f"{wo}: answer 'text'")
            txt(a.get("wirkung"), f"{wo}: answer 'wirkung'")
        for ziel in [s.get("weiter")] + [a.get("weiter") for a in antworten]:
            if ziel and ziel != "ende" and (ziel not in ids or ids.index(ziel) <= i):
                fail(quelle, f"{wo}: 'weiter: {ziel}' must be a later scene or 'ende'")
    # the best way through the story: most points and most phrases one can collect
    beste = {"ende": (0, 0)}
    for i in range(len(szenen) - 1, -1, -1):
        s = szenen[i]
        danach = s.get("weiter") or (ids[i + 1] if i + 1 < len(ids) else "ende")
        wege = [(a["punkte"] + beste[a.get("weiter") or danach][0], (a["punkte"] == 2) + beste[a.get("weiter") or danach][1])
                for a in s.get("antworten", [{"punkte": 2}])]
        beste[s["id"]] = (max(w[0] for w in wege), max(w[1] for w in wege))
    d["punkte_max"], d["saetze_max"] = beste[ids[0]]
    stufen = liste("stufen", 2, 8)
    if [s.get("ab") for s in stufen] != sorted(s.get("ab", -1) for s in stufen) or stufen[0].get("ab") != 0 \
            or stufen[-1]["ab"] > d["punkte_max"]:
        fail(quelle, f"'stufen': 'ab' must rise from 0 to at most {d['punkte_max']} points")
    for s in stufen:
        txt(s.get("name"), "stufen: 'name'")
        txt(s.get("text"), "stufen: 'text'")
    for e in liste("entdeckungen", 0, 12):
        if e.setdefault("ort", erster) not in orte:
            fail(quelle, f"entdeckungen: unknown 'ort': {e['ort']}")
        ort(e.get("bei"), f"entdeckungen: {e.get('name')}", in_ort=e["ort"])
        txt(e.get("name"), "entdeckungen: 'name'")
        txt(e.get("text"), "entdeckungen: 'text'")
    d["begehbar"] = BEGEHBAR
    # side quests: somebody asks for help ("bitte"), the thing lies at "bei" (or is handed over at once), "an" gets it
    for q in d.setdefault("nebenaufgaben", []):
        wo = f"nebenaufgabe '{q.get('id')}'"
        q.setdefault("an", q.get("von"))
        for key in ("von", "an"):
            if q[key] not in personen:
                fail(quelle, f"{wo}: '{key}' must be one of {', '.join(personen)}")
        for key in ("id", "titel", "bitte", "wartet", "dank", "ding"):
            txt(q.get(key), f"{wo}: '{key}'")
        if q.get("bild") not in DINGE:
            fail(quelle, f"{wo}: 'bild' must be one of {', '.join(sorted(DINGE))}")
        if "bei" in q:
            txt(q.get("fund"), f"{wo}: 'fund'")
            q.setdefault("ort", personen[q["von"]]["ort"])
            ort(q["bei"], wo, True, q["ort"])
    for x in [s.get("gibt") for s in szenen] + [y.get("gibt") for s in szenen for y in s.get("dinge", [])]:
        if x and x not in (d.get("wuerfel") or {}).get("rucksack", {}):
            fail(quelle, f"'gibt' names something that is not in wuerfel: rucksack: {x}")
    if "enden" in ende:  # several endings: the first one whose conditions are met; the last one needs none
        for x in ende["enden"]:
            for key in ("titel", "text"):
                txt(x.get(key), f"ende: enden: '{key}'")
            if "szene" in x and (x["szene"] not in ids or x.get("punkte") not in (1, 2)):
                fail(quelle, f"ende: enden: '{x['titel']}': 'szene' must be a scene, 'punkte' 1 or 2")
        if {"szene", "geholfen"} & set(ende["enden"][-1]):
            fail(quelle, "ende: enden: the last ending must fit without conditions")
    if "epilog" in ende:
        txt(ende.get("spaeter"), "ende: 'spaeter' (headline, e.g. \"Ein Jahr später …\")")
        for x in ende["epilog"]:
            if x.get("szene") not in ids and not isinstance(x.get("aufgaben"), int):
                fail(quelle, f"ende: epilog: 'szene' must be a scene, or 'aufgaben' a number of side quests: {x.get('szene')}")
            txt(x.get("gut"), "ende: epilog: 'gut'")

    # every scene, thing and discovery can be reached on foot from the start of its place
    def erreichbar(oid, steht):
        karte = orte[oid]["karte"]
        frei = lambda x, y: 0 <= y < len(karte) and 0 <= x < len(karte[0]) and karte[y][x] in BEGEHBAR and (x, y) not in steht
        offen, da = [tuple(orte[oid]["start"])], {tuple(orte[oid]["start"])}
        while offen:
            x, y = offen.pop()
            neu = {n for n in ((x + 1, y), (x - 1, y), (x, y + 1), (x, y - 1)) if frei(*n)} - da
            da |= neu
            offen += neu
        return da
    for s in szenen:
        plaetze = s.get("plaetze") or {}
        da = erreichbar(s["ort"], {tuple(plaetze.get(pid) or p["steht"]) for pid, p in personen.items()
                                   if "aussehen" in p and (pid in plaetze or p["ort"] == s["ort"])})
        wer = personen[s["bei"]]
        if tuple(s.get("treff") or wer["treff"]) not in da:
            fail(quelle, f"scene '{s['id']}': nobody can walk to {wer['name']}, the way is blocked")
        for x in s.get("dinge", []):
            if tuple(x["bei"]) not in da:
                fail(quelle, f"scene '{s['id']}': nobody can walk to {x['name']}, the way is blocked")
    for q in d["nebenaufgaben"]:
        if "bei" in q and tuple(q["bei"]) not in erreichbar(q["ort"], {tuple(p["steht"]) for p in personen.values() if "aussehen" in p and p["ort"] == q["ort"]}):
            fail(quelle, f"nebenaufgabe '{q['id']}': nobody can walk to it, the way is blocked")
    for e in d["entdeckungen"]:
        da = erreichbar(e["ort"], {tuple(p["steht"]) for p in personen.values() if "aussehen" in p and p["ort"] == e["ort"]})
        x, y = e["bei"]
        if not {(x, y + 1), (x - 1, y), (x + 1, y), (x, y - 1)} & da:
            fail(quelle, f"entdeckungen: nobody can get close to {e['name']}")

    held = d["helden"][0]
    def lesbar(t):
        for key in ("name", "vorname", "anrede"):
            t = t.replace("{" + key + "}", held[key])
        return "<br>".join(esc(z) for z in t.split("\n"))
    text, wo_zuletzt = "", None
    for s in szenen:
        satz = s["satz"]
        url = vorleser.audio(satz) if vorleser else None
        ton = f' data-audio="{url}"' if url else ""
        knopf = (f'<button type="button" class="vorlesen" data-satz="{s["id"]}" data-text="{esc(satz)}"{ton} '
                 f'aria-label="{esc(satz)} vorlesen" title="Vorlesen" hidden>{LAUTSPRECHER}</button>')
        frage = "Was sagen oder tun Sie? (die beste Antwort steht oben)" if "art" not in s else lesbar(s["frage"])
        antworten = "".join(f"<li>{lesbar(t)}</li>" for t in s.pop("lesen")) if "art" in s else "".join(f'<li>{lesbar(a["text"])}<br><span class="hinweis">{lesbar(a["wirkung"])}</span></li>'
                            for a in sorted(s["antworten"], key=lambda a: -a["punkte"]))
        if s["ort"] != wo_zuletzt and len(orte) > 1:
            wo_zuletzt = s["ort"]
            text += (f'</ol><p class="ab-kapitel"><strong>{esc(orte[wo_zuletzt]["titel"])}</strong>'
                     + (f' ({esc(orte[wo_zuletzt]["wann"])})' if orte[wo_zuletzt].get("wann") else "") + "</p><ol>")
        text += (f'<li><p><strong>{s["uhr"]} Uhr, {esc(personen[s["bei"]]["name"])}.</strong> {lesbar(s["auftrag"])}</p>'
                 f'<p>{lesbar(s["text"])}</p><p>{frage}</p><ul>{antworten}</ul>'
                 f'<p><strong>Merken Sie sich:</strong> {esc(s["merke"])}</p><p>„{esc(satz)}“ {knopf}</p></li>')
    if ende.get("epilog"):
        text += (f'<li><p><strong>{esc(ende["spaeter"])}</strong> (so endet es, wenn alles gut geht)</p><ul>'
                 + "".join(f"<li>{lesbar(x['gut'])}</li>" for x in ende["epilog"]) + "</ul></li>")
    if ende.get("enden"):
        text += "<li><p><strong>So kann es enden</strong></p><ul>" + "".join(f"<li><strong>{lesbar(x['titel'])}:</strong> {lesbar(x['text'])}</li>" for x in ende["enden"]) + "</ul></li>"
    d["orte"] = list(orte.values())
    d.pop("verteidigung", None)  # each level has its share
    daten = esc(json.dumps(d, ensure_ascii=False, separators=(",", ":")))
    text = f"<ol>{text}</ol>".replace("<ol></ol>", "")
    return (f'<div class="abenteuer" data-abenteuer="{daten}"><p class="ab-titel">{esc(d["titel"])}</p>'
            '<div class="ab-spiel" hidden></div>'
            '<noscript><p class="hinweis">Für das Spiel muss JavaScript eingeschaltet sein. Die Geschichte können Sie auch lesen:</p></noscript>'
            f'<details class="ab-textfassung"><summary>Die ganze Geschichte als Text lesen</summary>{text}</details></div>')


def uhr_html(path, d):
    """```uhr: set the hands of a clock to a time that is said in words. "frage" and "zeiten" (4 to 20 times in quotes, in
    five-minute steps); the words ("halb zehn") come from kurs.uhrGesagt in kern.js. uhr.js runs it."""
    if not isinstance(d, dict) or not isinstance(d.get("frage"), str) or not d["frage"].strip():
        fail(path, "uhr: needs 'frage' (text)")
    zeiten = d.get("zeiten")
    if not isinstance(zeiten, list) or not 4 <= len(zeiten) <= 20 \
            or not all(isinstance(z, str) and re.fullmatch(r"(1?\d|2[0-3]):[0-5][05]", z) for z in zeiten):
        fail(path, "uhr: 'zeiten' needs 4 to 20 times in quotes, in five-minute steps, e.g. \"9:30\"")
    return (f'<div class="uhr-uebung" data-zeiten="{esc(json.dumps(zeiten))}"><p class="uhr-kopf"><span class="ue-marke">Übung</span> '
            f'{esc(d["frage"].strip())}</p><div class="uhr-spiel" hidden></div>'
            '<noscript><p class="hinweis">Für diese Übung muss JavaScript eingeschaltet sein.</p></noscript></div>')


LAENDER = {"BW": "Baden-Württemberg", "BY": "Bayern", "BE": "Berlin", "BB": "Brandenburg", "HB": "Bremen", "HH": "Hamburg",
           "HE": "Hessen", "MV": "Mecklenburg-Vorpommern", "NI": "Niedersachsen", "NW": "Nordrhein-Westfalen", "RP": "Rheinland-Pfalz",
           "SL": "Saarland", "SN": "Sachsen", "ST": "Sachsen-Anhalt", "SH": "Schleswig-Holstein", "TH": "Thüringen"}


def feiertage(jahr, land=None):
    """The legal holidays of a year as [(date, name, note)], for one Land or, without one, those that are free in all of Germany.
    "note" says where in the Land the day is free, if not everywhere. Source: the holiday laws of the Länder (list of the DGB)."""
    a, b, c = jahr % 19, jahr // 100, jahr % 100  # Easter Sunday (Gregorian calendar)
    h = (19 * a + b - b // 4 - (b - (b + 8) // 25 + 1) // 3 + 15) % 30
    n = (32 + 2 * (b % 4) + 2 * (c // 4) - h - c % 4) % 7
    m = (a + 11 * h + 22 * n) // 451
    ostern = date(jahr, (h + n - 7 * m + 114) // 31, (h + n - 7 * m + 114) % 31 + 1)
    nach = lambda tage: ostern + timedelta(days=tage)
    busstag = date(jahr, 11, 22) - timedelta(days=(date(jahr, 11, 22).weekday() - 2) % 7)  # the Wednesday from 16 to 22 November
    liste = [(date(jahr, 1, 1), "Neujahr", None), (date(jahr, 1, 6), "Heilige Drei Könige", "BW BY ST"), (date(jahr, 3, 8), "Internationaler Frauentag", "BE MV"),
             (nach(-2), "Karfreitag", None), (nach(0), "Ostersonntag", "BB"), (nach(1), "Ostermontag", None), (date(jahr, 5, 1), "Tag der Arbeit", None),
             (nach(39), "Christi Himmelfahrt", None), (nach(49), "Pfingstsonntag", "BB"), (nach(50), "Pfingstmontag", None),
             (nach(60), "Fronleichnam", "BW BY HE NW RP SL SN TH"), (date(jahr, 8, 8), "Augsburger Friedensfest", "BY"), (date(jahr, 8, 15), "Mariä Himmelfahrt", "BY SL"),
             (date(jahr, 9, 20), "Weltkindertag", "TH"), (date(jahr, 10, 3), "Tag der Deutschen Einheit", None),
             (date(jahr, 10, 31), "Reformationstag", "BB HB HH MV NI SN ST SH TH"), (date(jahr, 11, 1), "Allerheiligen", "BW BY NW RP SL"),
             (busstag, "Buß- und Bettag", "SN"), (date(jahr, 12, 25), "1. Weihnachtstag", None), (date(jahr, 12, 26), "2. Weihnachtstag", None)]
    if jahr == 2028:  # once only: 75 years after the uprising of 1953
        liste.append((date(2028, 6, 17), "Jahrestag des Volksaufstands", "BE"))
    nur = {("Fronleichnam", "SN"): "nur in einigen Gemeinden", ("Fronleichnam", "TH"): "nur in einigen Gemeinden", ("Augsburger Friedensfest", "BY"): "nur in der Stadt Augsburg",
           ("Mariä Himmelfahrt", "BY"): "nur in vielen Gemeinden, nicht überall", ("Jahrestag des Volksaufstands", "BE"): "einmalig"}
    return [(tag, name, nur.get((name, land), "")) for tag, name, wo in sorted(liste) if wo is None or land in (wo or "").split()]


def feiertage_html(path, d):
    """```feiertage: tap a Land and see its legal holidays. "jahre": one or two years, e.g. [2027, 2028]. No script needed."""
    jahre = d.get("jahre") if isinstance(d, dict) else None
    if not isinstance(jahre, list) or not 1 <= len(jahre) <= 2 or not all(type(j) is int and 2027 <= j <= 2040 for j in jahre):
        fail(path, "feiertage: needs 'jahre', a list with one or two years, e.g. [2027, 2028]")
    def zelle(tag):
        if tag is None:
            return "<td>–</td>"
        kurz = f"{WOCHENTAGE[tag.weekday()][:2]}, {tag.day}. {tag.month}."
        return f'<td class="wochenende">{kurz}</td>' if tag.weekday() > 4 else f"<td>{kurz}</td>"
    teile = []
    for code, land in LAENDER.items():
        listen = [{name: (tag, wo) for tag, name, wo in feiertage(j, code)} for j in jahre]
        namen = sorted({n for x in listen for n in x}, key=lambda n: next(x[n][0].replace(year=2000) for x in listen if n in x))
        werktags = [sum(tag.weekday() < 5 and not wo.startswith("nur in ") for tag, wo in x.values()) for x in listen]
        reihen = "".join(f'<tr><th scope="row">{n}' + (f" <small>({wo})</small>" if (wo := next(x[n][1] for x in listen if n in x)) else "") + "</th>"
                         + "".join(zelle(x[n][0] if n in x else None) for x in listen) + "</tr>" for n in namen)
        teile.append(f'<details class="feiertagsland"><summary>{land}</summary><div class="tabelle"><table><thead><tr><th scope="col">Feiertag</th>'
                     + "".join(f'<th scope="col">{j}</th>' for j in jahre) + f"</tr></thead><tbody>{reihen}</tbody></table></div>"
                     f'<p class="feiertagszahl">An einem Tag von Montag bis Freitag: {" · ".join(f"<strong>{n}</strong> im Jahr {j}" for n, j in zip(werktags, jahre))}</p></details>')
    return f'<div class="feiertage">{"".join(teile)}</div>'


def stillepost_html(path, d):
    """```stillepost: a guided start for the translation telephone game.
    "saetze": suggested German sentences; learners pick one or write their own ("mindestens" characters, default 50).
    In long words, "|" marks the word parts: the suggestions break only there (soft hyphens); the copied text has none.
    "vorlage": the prompt for the game leader with {satz} and the languages {1}, {2}, {3};
    "gruppen": three language families; "start": the link to the game leader (Gemini).
    stillepost.js picks one language per family in a random order, fills in sentence and languages, and copies the
    prompt only when the sentence is long enough; then the link appears. Without JavaScript the prompt is shown with the
    first sentence and the first language of each family."""
    if not isinstance(d, dict) or not isinstance(d.get("vorlage"), str) \
            or not all(f"{{{x}}}" in d["vorlage"] for x in ("1", "2", "3", "satz")):
        fail(path, "stillepost: needs 'vorlage' (text with the placeholders {satz}, {1}, {2} and {3})")
    gruppen = d.get("gruppen")
    if not isinstance(gruppen, dict) or len(gruppen) != 3 or not all(
            isinstance(v, list) and len(v) >= 2 and all(isinstance(x, str) and x.strip() for x in v) for v in gruppen.values()):
        fail(path, "stillepost: 'gruppen' needs exactly 3 language families, each a list of at least 2 languages")
    mindestens = d.get("mindestens", 50)
    if not isinstance(mindestens, int) or not 10 <= mindestens <= 200:
        fail(path, "stillepost: 'mindestens' must be a whole number from 10 to 200")
    saetze = d.get("saetze")
    if not isinstance(saetze, list) or len(saetze) < 3 or not all(isinstance(x, str) for x in saetze):
        fail(path, "stillepost: 'saetze' needs a list of at least 3 sentences")
    for x in saetze:
        if not mindestens <= len(x.replace("|", "").strip()) <= 300:
            fail(path, f"stillepost: every sentence needs {mindestens} to 300 characters: {x!r}")
    start = d.get("start", "")
    if not isinstance(start, str) or not start.startswith("https://"):
        fail(path, "stillepost: 'start' must be an https:// link (the AI that leads the game)")
    name = esc(d.get("start_name", "Gemini"))
    standard = [v[0] for v in gruppen.values()]
    text = d["vorlage"].strip().replace("{satz}", saetze[0].replace("|", "").strip())
    for i, sprache in enumerate(standard, 1):
        text = text.replace(f"{{{i}}}", sprache)
    daten = esc(json.dumps(list(gruppen.values()), ensure_ascii=False))
    satzdaten = esc(json.dumps([x.strip() for x in saetze], ensure_ascii=False))
    return (f'<div class="stillepost" data-vorlage="{esc(d["vorlage"].strip())}" data-gruppen="{daten}" '
            f'data-saetze="{satzdaten}" data-mindestens="{mindestens}">'
            '<ol class="sp-schritte">'
            '<li class="sp-schritt sp-satz-schritt" hidden><span class="sp-nr" aria-hidden="true"></span><div>'
            '<p class="sp-titel">Satz wählen</p>'
            '<p class="sp-klein">Tippen Sie auf einen Vorschlag – oder schreiben Sie unten Ihren eigenen Satz.</p>'
            '<div class="sp-vorschlaege"></div>'
            '<button type="button" class="sp-andere">🎲 Andere Vorschläge</button>'
            '<label class="sp-label" for="sp-satz">Ihr Satz:</label>'
            f'<textarea id="sp-satz" class="sp-satz" rows="3" maxlength="300" placeholder="Mindestens {mindestens} Zeichen. '
            'Ohne Namen, Adressen oder Telefonnummern." aria-describedby="sp-zaehler"></textarea>'
            '<div class="balken sp-balken" aria-hidden="true"><span></span></div>'
            '<p class="sp-zaehler" id="sp-zaehler" aria-live="polite"></p></div></li>'
            '<li class="sp-schritt sp-eins"><span class="sp-nr" aria-hidden="true"></span><div>'
            '<p class="sp-titel">Prompt kopieren</p>'
            '<p class="sp-sprachen">Die Reise: <strong class="sp-liste">Deutsch → '
            f'{" → ".join(esc(x) for x in standard)} → Deutsch</strong> '
            '<button type="button" class="sp-wuerfeln" hidden>🎲 Andere Sprachen</button></p>'
            '<button type="button" class="btn sp-kopieren" hidden>Prompt kopieren – hier klicken</button>'
            '<p class="sp-ohne-js">Öffnen Sie unten „Den ganzen Prompt ansehen“, markieren Sie alles und kopieren Sie es '
            '(Strg&nbsp;+&nbsp;C).</p></div></li>'
            f'<li class="sp-schritt sp-zwei"><span class="sp-nr" aria-hidden="true"></span><div>'
            f'<p class="sp-titel">{name} öffnen</p>'
            f'<a class="btn sp-start" href="{esc(start)}" target="_blank" rel="noopener">{name} öffnen ↗</a></div></li>'
            '<li class="sp-schritt sp-drei"><span class="sp-nr" aria-hidden="true"></span><div>'
            '<p class="sp-titel">Einfügen – und los!</p>'
            f'<p>Klicken Sie bei {name} ins Eingabefeld. Drücken Sie <strong>Strg&nbsp;+&nbsp;V</strong> '
            '(am Handy: lange tippen, dann „Einfügen“) und dann <strong>Enter</strong>. '
            f'{name} schickt Sie sofort zur ersten KI und sagt Ihnen jeden Schritt.</p></div></li>'
            '</ol>'
            f'<details class="sp-ganz"><summary>Den ganzen Prompt ansehen</summary><pre class="sp-text">{esc(text)}</pre></details>'
            '</div>')


def uebungen_einsetzen(html_text, fertig):
    for i, teil in enumerate(fertig):
        html_text = html_text.replace(f"<!--uebung-{i}-->", teil)
    return html_text


def uebung_html(path, nr, d, gesehen=None):
    """typ "zuordnen": cards into boxes ("gruppen": {box: [cards]}); "reihenfolge": "schritte" in the right order;
    "luecken": "text" with [[gaps]] plus wrong words in "ablenker"; "markieren": "text" where the [[right parts]]
    must be tapped."""
    def text(x):
        return isinstance(x, str) and x.strip()
    if not isinstance(d, dict) or d.get("typ") not in ("zuordnen", "reihenfolge", "luecken", "markieren") \
            or not text(d.get("frage")):
        fail(path, f"exercise {nr}: needs 'typ' (zuordnen, reihenfolge, luecken or markieren) and 'frage'")
    erkl = d.get("erklaerung", "")
    if erkl and not text(erkl):
        fail(path, f"exercise {nr}: 'erklaerung' must be text")
    uid = uebung_id(path, nr, d, gesehen if gesehen is not None else set())
    if d["typ"] == "zuordnen":
        gruppen = d.get("gruppen")
        if not isinstance(gruppen, dict) or not 2 <= len(gruppen) <= 5 or not all(
                text(g) and isinstance(k, list) and k and all(text(x) for x in k) for g, k in gruppen.items()):
            fail(path, f"exercise {nr}: 'gruppen' needs 2 to 5 boxes, each with a list of cards")
        karten = [(x, gi) for gi, k in enumerate(gruppen.values()) for x in k]
        if not 3 <= len(karten) <= 12:
            fail(path, f"exercise {nr}: needs 3 to 12 cards in total")
        loesung = [gi for _, gi in karten]
        pool = "".join(f'<button type="button" class="ue-karte" data-i="{i}">{esc(x)}</button>' for i, (x, _) in enumerate(karten))
        ziele = "".join(f'<div class="ue-ziel" data-g="{gi}"><p class="ue-ziel-titel">{esc(g)}</p><div class="ue-ablage"></div></div>'
                        for gi, g in enumerate(gruppen))
        inner = f'<div class="ue-pool">{pool}</div><div class="ue-ziele">{ziele}</div>'
        hinweis = "Ziehen Sie jede Karte in das passende Feld. Oder: erst auf eine Karte tippen, dann auf ein Feld."
        loesung_html = "<ul>" + "".join(f"<li><strong>{esc(g)}:</strong> {esc(', '.join(k))}</li>" for g, k in gruppen.items()) + "</ul>"
    elif d["typ"] in ("luecken", "markieren"):
        if not text(d.get("text")):
            fail(path, f"exercise {nr}: needs 'text' with [[...]] around the answers")
        teile = re.split(r"\[\[(.+?)\]\]", d["text"])
        antworten = teile[1::2]
        if not 1 <= len(antworten) <= 10 or len(d["text"].split()) > 120:
            fail(path, f"exercise {nr}: 'text' needs 1 to 10 [[answers]] and at most 120 words")
        loesung = antworten
        if d["typ"] == "luecken":
            ablenker = d.get("ablenker") or []
            if not isinstance(ablenker, list) or len(ablenker) > 6 or not all(text(x) for x in ablenker):
                fail(path, f"exercise {nr}: 'ablenker' must be a list of up to 6 wrong words")
            for ant in antworten:
                if not luecke_ok(ant):
                    # Enforced in tests; live multi-word gaps are fixed in Phase 6 (Decision 4).
                    if os.environ.get("KURS_STRICT_LUECKEN") == "1":
                        fail(path, f"exercise {nr}: gap [[{ant}]] must be one word or a number with its unit")
            satz = "".join(esc(x) if i % 2 == 0 else f'<span class="ue-luecke" data-wort="{esc(x)}"></span>'
                           for i, x in enumerate(teile))
            pool = "".join(f'<button type="button" class="ue-karte" data-i="{i}">{esc(x)}</button>'
                           for i, x in enumerate(antworten + ablenker))
            inner = f'<p class="ue-satz">{satz}</p><div class="ue-pool">{pool}</div>'
            hinweis = ("Ziehen Sie die passenden Wörter in die Lücken. Oder: erst ein Wort antippen, dann eine Lücke. "
                       "Nicht alle Wörter passen.")
            loesung_html = "<p>" + "".join(esc(x) if i % 2 == 0 else f"<strong>{esc(x)}</strong>"
                                           for i, x in enumerate(teile)) + "</p>"
        else:
            def woerter(abschnitt, gruppe=None):
                """Every word is its own button (so the answers do not stand out); punctuation stays plain text.
                Words of one [[answer]] share a group: tapping any of them finds the answer."""
                html = ""
                for w in re.split(r"(\s+)", abschnitt):
                    if not w:
                        continue
                    if re.fullmatch(r"\s+", w):
                        html += " "
                        continue
                    m = re.fullmatch(r"([„“\"'(\[–—-]*)(.*?)([.,:;!?…“\"')\]–—]*)", w)
                    vor, kern, nach = m.groups()
                    if not kern:  # punctuation right after an [[answer]] sticks to it
                        html += f'<span class="ue-nach">{esc(w)}</span>' if not html and gruppe is None else esc(w)
                        continue
                    z = f'data-z="1" data-g="{gruppe}"' if gruppe is not None else 'data-z="0"'
                    html += ((f'<span class="ue-vor">{esc(vor)}</span>' if vor else "")
                             + f'<button type="button" class="ue-wort" {z}>{esc(kern)}</button>'
                             + (f'<span class="ue-nach">{esc(nach)}</span>' if nach else ""))
                return html
            satz = "".join(woerter(x) if i % 2 == 0 else woerter(x, i // 2) for i, x in enumerate(teile))
            inner = f'<p class="ue-markiertext">{satz}</p>'
            hinweis = ("Tippen Sie die passenden Wörter an. Bei mehreren Wörtern, die zusammengehören, reicht eines. "
                       "Noch einmal tippen nimmt die Markierung weg.")
            loesung_html = "<ul>" + "".join(f"<li>{esc(x)}</li>" for x in antworten) + "</ul>"
    else:
        schritte = d.get("schritte")
        if not isinstance(schritte, list) or not 3 <= len(schritte) <= 8 or not all(text(x) for x in schritte):
            fail(path, f"exercise {nr}: 'schritte' needs 3 to 8 steps, in the right order")
        loesung = list(range(len(schritte)))
        items = "".join(f'<li class="ue-schritt" data-i="{i}"><span class="ue-griff" aria-hidden="true"></span>'
                        f'<span class="ue-text">{esc(x)}</span><span class="ue-pfeile">'
                        f'<button type="button" class="ue-hoch" aria-label="nach oben">↑</button>'
                        f'<button type="button" class="ue-runter" aria-label="nach unten">↓</button></span></li>'
                        for i, x in enumerate(schritte))
        inner = f'<ol class="ue-liste">{items}</ol>'
        hinweis = "Bringen Sie die Schritte in die richtige Reihenfolge: ziehen oder mit den Pfeilen verschieben."
        loesung_html = "<ol>" + "".join(f"<li>{esc(x)}</li>" for x in schritte) + "</ol>"
    erkl_html = f"<p>{esc(erkl)}</p>" if erkl else ""
    return (f'<div class="uebung" data-id="{esc(uid)}" data-typ="{d["typ"]}" '
            f'data-loesung="{esc(json.dumps(loesung))}" '
            f'data-erklaerung="{esc(erkl)}">'
            f'<p class="ue-kopf"><span class="ue-marke">Übung</span> {esc(d["frage"])}</p>'
            f'<p class="ue-hinweis">{hinweis}</p>{inner}'
            f'<p class="ue-steuerung"><button type="button" class="ue-pruefen">Prüfen</button> '
            f'<button type="button" class="ue-neu">Nochmal</button></p>'
            f'<div class="ue-ergebnis" aria-live="polite"></div>'
            f'<details class="ue-loesung"><summary>Lösung anzeigen</summary>{loesung_html}{erkl_html}</details></div>')


def check_body(path, body):
    if ":::" in body:
        fail(path, "a '::: box' is not closed or not written correctly (':::' would appear on the page)")
    if re.search(r"<script\b|\son[a-z]+\s*=|javascript:", body, re.I):
        fail(path, "scripts, on...= attributes and javascript: links are not allowed in content")
    for tag in re.findall(r"<img\b[^>]*>", body):
        for attr in ("alt", "width", "height"):
            if not re.search(rf'\s{attr}="[^"]+"', tag):
                fail(path, f'every <img> needs {attr}="...", also for screen readers: {tag[:90]}')
    for classes in re.findall(r'<div class="([^"]*)"', body):
        for c in classes.split():
            if c not in BOXES:
                fail(path, f"unknown box '{c}'; allowed: {', '.join(sorted(BOXES))}")


# ---------------------------------------------------------------- read-aloud buttons for glossary words

# With PIPER_MODEL pointing to a Piper voice (open source, runs offline), every glossary word is pre-rendered as an
# MP3 and served from our own server. Without it (e.g. a quick local build) the buttons use the browser's own voice.
AUDIO_CACHE = SITE / ".audio-cache"
SPRECHTEMPO = 1.15  # Piper length_scale: a little slower than normal speech, for learners
LAUTSPRECHER = ('<svg aria-hidden="true" viewBox="0 0 24 24" width="20" height="20"><path fill="currentColor" '
                'd="M3 9v6h4l5 4V5L7 9H3zm13.5 3A4.5 4.5 0 0 0 14 8v8a4.5 4.5 0 0 0 2.5-4zM14 3.2v2.1a7 7 0 0 1 '
                '0 13.4v2.1a9 9 0 0 0 0-17.6z"/></svg>')


class Vorleser:
    def __init__(self):
        self.voice, self.files = None, {}
        self._lock = threading.Lock()
        model = os.environ.get("PIPER_MODEL")
        if not model:
            return
        if not shutil.which("ffmpeg"):
            raise SystemExit("ERROR: PIPER_MODEL is set but ffmpeg is missing (needed to make MP3 files)")
        from piper import PiperVoice, SynthesisConfig  # pip install piper-tts
        self.voice = PiperVoice.load(model)
        self.config = SynthesisConfig(length_scale=SPRECHTEMPO)
        self.model_name = Path(model).name

    def audio(self, text):
        """URL of the MP3 for this text, rendered once and kept in site/.audio-cache/; None without a voice."""
        if not self.voice:
            return None
        key = hashlib.sha256(f"{self.model_name}|{SPRECHTEMPO}|{text}".encode()).hexdigest()[:16]
        mp3 = AUDIO_CACHE / f"{key}.mp3"
        with self._lock:
            if not mp3.is_file():
                AUDIO_CACHE.mkdir(parents=True, exist_ok=True)
                wav = mp3.with_suffix(".wav")
                with wave.open(str(wav), "wb") as wf:
                    self.voice.synthesize_wav(text, wf, syn_config=self.config)
                subprocess.run(["ffmpeg", "-loglevel", "error", "-y", "-i", str(wav), "-ac", "1", "-codec:a", "libmp3lame",
                                "-b:a", "48k", str(mp3)], check=True)
                wav.unlink()
            self.files[key] = mp3
        return f"/audio/{key}.mp3"

    def copy_to_dist(self):
        for key, mp3 in self.files.items():
            (DIST / "audio").mkdir(exist_ok=True)
            shutil.copy(mp3, DIST / "audio" / f"{key}.mp3")


def sprechtext(term_html):
    """What is read aloud for a glossary term: the words without grammar notes in brackets."""
    term_html = re.sub(r'<span class="aussprache"[^>]*>.*?</span>', "", term_html, flags=re.S)
    text = html.unescape(re.sub(r"<[^>]+>", "", term_html))
    text = re.sub(r"\([^)]*\)", "", text).replace(" /", ",").replace("/", ",")
    return " ".join(text.split()).strip(" ,")


def add_vorlesen(body, vorleser):
    def button(m):
        text = sprechtext(m.group(1))
        if not text:
            return m.group(0)
        url = vorleser.audio(text)
        audio = f' data-audio="{url}"' if url else ""
        # hidden until vorlesen.js knows it can play something (an MP3 or a German voice in the browser)
        return (f'<dt>{m.group(1)} <button type="button" class="vorlesen" data-text="{esc(text)}"{audio} '
                f'aria-label="{esc(text)} vorlesen" title="Vorlesen" hidden>{LAUTSPRECHER}</button></dt>')
    return re.sub(r"<dt>(.*?)</dt>", button, body, flags=re.S)


# ---------------------------------------------------------------- tips on words, help languages

# Articles with "worttipps: true" get: tips on every glossary word in the text (first use per section), extras written as
# [word]{#t-name .plus text="…" art="wissen|tipp|spass"}, and translations into the help languages. Every word is translated
# once, in site/woerter.yaml; the other texts of a page are in <slug>.sprachen.yaml. worttipps.js shows them.
PLUS_ART = {"wissen", "tipp", "spass"}


def load_woerter():
    path = SITE / "woerter.yaml"
    if not path.is_file():
        return {"sprachen": {}, "woerter": {}, "knoepfe": {}}
    try:
        w = yaml.safe_load(path.read_text(encoding="utf-8"))
    except yaml.YAMLError as e:
        fail(path, f"not valid YAML: {e}")
    if not isinstance(w, dict) or not all(isinstance(w.get(k), dict) for k in ("sprachen", "woerter", "knoepfe")):
        fail(path, "needs 'sprachen', 'woerter' and 'knoepfe'")
    for art in ("woerter", "knoepfe"):
        for wort, u in w[art].items():
            fehlt = [c for c in w["sprachen"] if not isinstance((u or {}).get(c), str) or not u[c].strip()]
            if fehlt:
                fail(path, f"'{wort}': translation missing for {', '.join(fehlt)}")
    return w


def grundformen(wort):
    """'das Thema, die Themen' -> ['Thema', 'Themen']; 'sich entschuldigen' -> ['entschuldigen']."""
    return [re.sub(r"^(der|die|das|sich) ", "", t.strip()) for t in re.split(r"[,;]", wort) if t.strip()]


def markiere_woerter(html_text, woerter):
    """Wraps the first use of every glossary word per section in <span class="wort">, except in headings, links, buttons,
    word lists, teacher's notes, pictures and other tips. woerter: {id: [forms]}."""
    form_zu_id = {f: wid for wid, formen in woerter.items() for f in formen}
    if not form_zu_id:
        return html_text
    muster = re.compile(r"(?<![\w-])(" + "|".join(re.escape(f) for f in sorted(form_zu_id, key=len, reverse=True)) + r")(?![\w-])")
    ohne = re.compile(r'<(h[1-6]|a|button|dl|summary|script|blockquote)\b|<(span|div|p) (?:id="[^"]*" )?class="(?:aussprache|plus|notiz|bild|prompt|zeit)"')
    raus, tiefe, sperre, gesehen = [], 0, None, set()
    for teil in re.split(r"(<[^>]+>)", html_text):
        if teil.startswith("<"):
            if sperre:
                if re.match(rf"<{sperre}\b", teil):
                    tiefe += 1
                elif teil.startswith(f"</{sperre}>"):
                    tiefe -= 1
                    if not tiefe:
                        sperre = None
            else:
                if teil.startswith("<h2"):
                    gesehen = set()
                m = ohne.match(teil)
                if m:
                    sperre, tiefe = m.group(1) or m.group(2), 1
        elif not sperre:
            def ersetze(m):
                wid = form_zu_id[m.group(1)]
                if wid in gesehen:
                    return m.group(0)
                gesehen.add(wid)
                return f'<span class="wort" data-w="{wid}">{m.group(1)}</span>'
            teil = muster.sub(ersetze, teil)
        raus.append(teil)
    return "".join(raus)


def worttipps(path, a, woerter, fertig):
    """Marks the words, checks the translations and returns the language choice; writes one small file per language."""
    if not woerter["sprachen"]:
        fail(path, "'worttipps: true' needs site/woerter.yaml")
    ids, formen, uebersetzt = {}, {}, {c: {} for c in woerter["sprachen"]}
    for dt in re.findall(r"<dt>(.*?)</dt>", a["body"], re.S):
        wort = sprechtext(re.sub(r"<button.*?</button>", "", dt, flags=re.S))
        if wort not in woerter["woerter"]:
            fail(SITE / "woerter.yaml", f"'{wort}' (word list of {path.name}) has no translation yet")
        wid = "w-" + re.sub(r"[^a-z0-9]+", "-", grundformen(wort)[0].lower().replace("ä", "ae").replace("ö", "oe").replace("ü", "ue").replace("ß", "ss")).strip("-")
        eintrag = woerter["woerter"][wort]
        ids[wort], formen[wid] = wid, grundformen(wort) + (eintrag.get("formen") or [])
        for c in uebersetzt:
            uebersetzt[c][wid] = eintrag[c]
    plus = {}
    for m in re.finditer(r'<span id="([^"]+)" class="plus"([^>]*)>', a["body"]):
        art = re.search(r'data-art="([^"]*)"', m.group(2))
        if not re.search(r'data-text="[^"]+"', m.group(2)) or (art and art.group(1) not in PLUS_ART):
            fail(path, f"tip '{m.group(1)}': needs text=\"…\", art is one of {', '.join(sorted(PLUS_ART))}")
        plus[m.group(1)] = True
    if len(re.findall(r'class="plus"', a["body"])) != len(plus):
        fail(path, 'every tip needs its own id: [word]{#t-name .plus text="…"}')
    datei = path.with_name(f"{a['slug']}.sprachen.yaml")
    if not datei.is_file():
        fail(datei, "missing: translations of this page (worttipps: true)")
    try:
        sprachen = yaml.safe_load(datei.read_text(encoding="utf-8")) or {}
    except yaml.YAMLError as e:
        fail(datei, f"not valid YAML: {e}")
    m = re.search(r'<div class="kurz">(.*?)</div>', a["body"], re.S)
    punkte = len(re.findall(r"<li>", m.group(1))) if m else 0
    szenen = {}
    for h in fertig:
        m = re.search(r'data-abenteuer="([^"]*)"', h)
        if m:
            szenen = {"start": 1, **{s["id"]: 3 for s in json.loads(html.unescape(m.group(1)))["szenen"]}}
    texte = {}
    for c in woerter["sprachen"]:
        t = sprachen.get(c)
        if not isinstance(t, dict):
            fail(datei, f"language '{c}' is missing")
        if len(t.get("kurz") or []) != punkte:
            fail(datei, f"{c}: 'kurz' needs {punkte} lines, one for each point of 'Kurz gesagt'")
        if set(t.get("plus") or {}) != set(plus):
            fail(datei, f"{c}: 'plus' must translate exactly these tips: {', '.join(sorted(plus))}")
        spiel = t.get("spiel") or {}
        if {k: len(v) for k, v in spiel.items()} != szenen:
            falsch = sorted(k for k in set(spiel) | set(szenen) if len(spiel.get(k) or []) != szenen.get(k))
            fail(datei, f"{c}: 'spiel' does not fit the scenes of the game: {', '.join(falsch)}")
        for x in [*t["kurz"], *(t.get("plus") or {}).values(), *(y for v in spiel.values() for y in v)]:
            if not isinstance(x, str) or not x.strip():
                fail(datei, f"{c}: every translation must be text, found {x!r}")
        texte[c] = json.dumps({"woerter": uebersetzt[c], "knoepfe": {k: v[c] for k, v in woerter["knoepfe"].items()}, "kurz": t["kurz"],
                               "plus": t.get("plus") or {}, "spiel": spiel}, ensure_ascii=False, separators=(",", ":"))
    for body in ("body", "body_lehrer"):
        a[body] = markiere_woerter(a[body], formen)
        for wort, wid in ids.items():
            a[body] = re.sub(r"<dt>(?=(?:<strong>)?" + re.escape(esc(wort)) + r"(?:</strong>)?[ <])", f'<dt id="{wid}">', a[body], count=1)
        # without JavaScript the browser shows the extra as a plain hint
        a[body] = re.sub(r'(<span id="[^"]+" class="plus"[^>]*?)data-text="([^"]*)"', r'\1data-text="\2" title="\2"', a[body])
    a["hilfe"], a["hilfe_namen"] = texte, list(woerter["sprachen"].values())
    version = hashlib.sha256("".join(texte.values()).encode()).hexdigest()[:8]
    optionen = "".join(f'<option value="{c}" lang="{"kmr" if c == "ku" else c}">{esc(n)}</option>' for c, n in woerter["sprachen"].items())
    a["sprachwahl"] = (f'<div class="hilfesprache" data-adresse="{a["url"]}hilfe-" data-version="{version}" hidden>'
                       '<p><label for="hilfe-sprache">Hilfe in meiner Sprache:</label> '
                       f'<select id="hilfe-sprache"><option value="">nur Deutsch</option>{optionen}</select></p>'
                       '<p class="hinweis"><span class="wort-muster">Unterstrichene Wörter</span> und <span class="plus-muster">Stellen mit Stern</span>: '
                       'mit der Maus darauf zeigen oder antippen. Die Übersetzungen hat ein Computer gemacht. Ihr Browser merkt sich die Sprache.</p></div>')


def repo_file(path, rel):
    """A download listed in front matter: must be a plain file inside the repository."""
    if not isinstance(rel, str) or rel.startswith("/") or "\\" in rel:
        fail(path, f"download path must be relative to the repository root: {rel!r}")
    src = (REPO / rel).resolve()
    if REPO not in src.parents or not src.is_file():
        fail(path, f"download file not found in the repository: {rel}")
    if not DATEINAME.fullmatch(src.name):
        fail(path, f"download file name '{src.name}' may only contain letters, digits, '.', '_' and '-'")
    return src


def datum_lang(iso):
    if not iso:
        return ""
    d = date.fromisoformat(iso)
    return f"{d.day}. {MONATE[d.month - 1]} {d.year}"


def datum_kurz(iso):
    return date.fromisoformat(iso).strftime("%d.%m.%Y") if iso else ""


def groesse(n):
    return f"{max(1, round(n / 1024))} KB" if n < 1024 * 1024 else f"{n / 1024 / 1024:.1f} MB".replace(".", ",")


def anzahl(n, eins, mehr):
    return f"1 {eins}" if n == 1 else f"{n} {mehr}"


def thema_slug(thema):
    s = thema.lower()
    for a, b in (("ä", "ae"), ("ö", "oe"), ("ü", "ue"), ("ß", "ss"), ("&", " und ")):
        s = s.replace(a, b)
    return "-".join(re.findall(r"[a-z0-9]+", s))


def stil(x):
    """style attribute that gives an element the colour of the lesson's area (used by CSS as --t)."""
    return f' style="--t:{x["programm"]["farbe"]}"'


def asset(name):
    return f"/assets/{name}?v={ASSET_VERSION[name]}"  # new URL whenever the file changes, so caches never serve old JS


# ---------------------------------------------------------------- page frame

def toc(body_html, extra=()):
    found = re.findall(r'<h2 id="([^"]+)">(.*?)</h2>', body_html) + list(extra)
    items = "".join(f'<li><a href="#{i}">{re.sub(r"<[^>]+>", "", t)}</a></li>' for i, t in found)
    if not items:
        return ""
    return f'<nav class="toc" aria-label="Inhalt"><details><summary>Inhalt</summary><ul>{items}</ul></details></nav>'


def blaettern(label, prev, nxt, prev_small="", next_small=""):
    if not (prev or nxt):
        return ""
    left = f'<a class="zurueck" href="{prev["url"]}"><small>{prev_small}</small>{esc(prev["title"])}</a>' if prev else "<span></span>"
    right = f'<a class="weiter" href="{nxt["url"]}"><small>{next_small}</small>{esc(nxt["title"])}</a>' if nxt else "<span></span>"
    return f'<nav class="blaettern" aria-label="{label}">{left}{right}</nav>'


def write(rel, content):
    out = DIST / rel
    out.parent.mkdir(parents=True, exist_ok=True)
    out.write_text(content, encoding="utf-8")


def layout(title, active, main, description="", scripts=(), noindex=False, farbe=None, sprache="de", andere=None, stile=()):
    """noindex: a page of the teacher view, so it also gets the door with the password.
    andere: {language: address} when the page exists in two languages (link rel="alternate")."""
    current = ' aria-current="page"'
    links = "".join(f'<a href="{href}"{current if key == active else ""}>{label}</a>' for key, href, label in NAV)
    full_title = BRAND if title == BRAND else f"{title} – {BRAND}"
    if 'class="uebung"' in main:
        scripts = (*scripts, "uebung.js")
    if 'class="stillepost"' in main:
        scripts = (*scripts, "stillepost.js")
    if 'class="prompt"' in main or 'class="vorlage"' in main:
        scripts = (*scripts, "kopieren.js")
    if 'class="schnellnav"' in main:
        scripts = (*scripts, "abschnitte.js")
    if 'class="karten"' in main:
        scripts = (*scripts, "karten.js")
    if 'class="uhr-uebung"' in main:
        scripts = (*scripts, "uhr.js")
    if 'class="hilfesprache"' in main:
        scripts = (*scripts, "worttipps.js")  # before the game, which asks it for translations
    if 'class="abenteuer"' in main:
        scripts = (*scripts, "abenteuer-bilder.js", "abenteuer-ton.js", "abenteuer-spiele.js",
                   *(["abenteuer-verteidigung.js"] if "&quot;art&quot;:&quot;verteidigen&quot;" in main else []),
                   *(["abenteuer-wuerfel.js"] if "&quot;art&quot;:&quot;wuerfeln&quot;" in main else []),
                   *(["abenteuer-akte.js"] if "&quot;art&quot;:&quot;akte&quot;" in main else []),
                   *(["abenteuer-programm.js"] if "&quot;art&quot;:&quot;programm&quot;" in main else []),
                   *(["abenteuer-graben.js"] if "&quot;art&quot;:&quot;graben&quot;" in main else []),
                   *(["abenteuer-regie.js"] if "&quot;art&quot;:&quot;regie&quot;" in main else []),
                   *(["abenteuer-bruecke.js"] if "&quot;art&quot;:&quot;bruecke&quot;" in main else []),
                   *(["abenteuer-brief.js"] if "&quot;art&quot;:&quot;brief&quot;" in main else []),
                   *(["abenteuer-abrechnen.js"] if "&quot;art&quot;:&quot;abrechnen&quot;" in main else []),
                   *(["abenteuer-kasse.js"] if "&quot;art&quot;:&quot;kasse&quot;" in main else []),
                   *(["abenteuer-schicht.js"] if "&quot;art&quot;:&quot;schicht&quot;" in main else []),
                   *(["abenteuer-pfiff.js"] if "&quot;art&quot;:&quot;pfiff&quot;" in main else []),
                   *(["abenteuer-freigeben.js"] if "&quot;art&quot;:&quot;freigeben&quot;" in main else []),
                   *(["abenteuer-wunsch.js"] if "&quot;art&quot;:&quot;wunsch&quot;" in main else []),
                   *(["abenteuer-schwaerzen.js"] if "&quot;art&quot;:&quot;schwaerzen&quot;" in main else []),
                   *(["abenteuer-schneidern.js"] if "&quot;art&quot;:&quot;schneidern&quot;" in main else []),
                   *(["abenteuer-laufzettel.js"] if "&quot;art&quot;:&quot;laufzettel&quot;" in main else []),
                   *(["abenteuer-mischpult.js"] if "&quot;art&quot;:&quot;mischpult&quot;" in main else []),
                   *(["abenteuer-gruft.js"] if "&quot;art&quot;:&quot;gruft&quot;" in main else []),
                   *(["abenteuer-kochen.js"] if "&quot;art&quot;:&quot;kochen&quot;" in main else []),
                   *(["abenteuer-tarif.js"] if "&quot;art&quot;:&quot;tarif&quot;" in main else []),
                   *(["abenteuer-sitzung.js"] if "&quot;art&quot;:&quot;sitzung&quot;" in main else []), "abenteuer.js")
    script_tags = "".join(f'<script src="{asset(s)}"></script>'
                          for s in ("tor.js", "kern.js", "hinweis.js", "animation.js", *scripts))
    # first in the list: it has to watch the page before the other scripts write their German labels
    if sprache == "en":
        script_tags = f'<script src="{asset("englisch.js")}"></script>' + script_tags
    alternativ = "".join(f'<link rel="alternate" hreflang="{c}" href="{u}">' for c, u in (andere or {}).items())
    seite = f"""<!doctype html>
<html lang="{sprache}">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<title>{esc(full_title)}</title>
<meta name="description" content="{esc(description)}">{'<meta name="robots" content="noindex, nofollow">' if noindex else ''}{alternativ}
<link rel="stylesheet" href="{asset('style.css')}">{"".join(f'<link rel="stylesheet" href="{asset(s)}">' for s in stile)}
</head>
<body{' class="zu"' if noindex else ""}>
<a class="skip" href="#inhalt">Zum Inhalt springen</a>
<header class="site-header">
  <a class="brand" href="/">{BRAND}</a>
  <nav aria-label="Hauptmenü">{links}</nav>
</header>
{tor_html() if noindex else ""}
<main id="inhalt"{f' style="--t:{farbe}"' if farbe else ''}>
{main}
</main>
<footer class="site-footer"><a href="/">{BRAND}</a> · <a href="/programm/">Alle Lektionen</a> · <a href="/artikel/">Suche</a> · <a href="/aufwaermen/">Aufwärmen</a> · <a href="/hinweis/">Hinweise</a>{RECHT_LINKS if BETREIBER else ""}</footer>
{HINWEIS_DIALOG}
{script_tags}
</body>
</html>
"""
    return auf_englisch(seite) if sprache == "en" else seite


# ---------------------------------------------------------------- the English version of a lesson

# A lesson may have a full English version: <slug>.en.md with <slug>.en.quiz.json (and <slug>.en.abenteuer.yaml), built at
# /artikel/<slug>/en/. Texts are written by hand; the labels of the page and of the scripts come from site/englisch.yaml:
# the build translates what stands in the HTML, englisch.js what the scripts write later. Parts with lang="de" stay German.
@functools.lru_cache(maxsize=1)
def load_englisch():
    path = SITE / "englisch.yaml"
    if not path.is_file():
        return {"texte": {}, "muster": [], "teile": []}
    try:
        d = yaml.safe_load(path.read_text(encoding="utf-8"))
    except yaml.YAMLError as e:
        fail(path, f"not valid YAML: {e}")
    if not isinstance(d, dict) or not isinstance(d.get("texte"), dict) or not isinstance(d.get("muster"), list) \
            or not all(isinstance(k, str) and isinstance(v, str) for k, v in d["texte"].items()) \
            or not all(isinstance(m, list) and len(m) == 2 and all(isinstance(x, str) for x in m) for m in d["muster"] + (d.get("teile") or [])):
        fail(path, "needs 'texte' (German: English) and 'muster' and 'teile' (lists of [pattern, English with $1])")
    return d


def englisch(text):
    """The English label for a German one, or the text itself. Same rules as in englisch.js."""
    kern = text.strip()
    d = load_englisch()
    neu = d["texte"].get(kern)
    if neu is None:
        for muster, ersatz in d["muster"]:
            m = re.fullmatch(muster, kern, re.S)
            if m:
                neu = re.sub(r"\$(\d)", lambda x: m.group(int(x.group(1))) or "", ersatz)
                break
    if neu is None:
        for muster, ersatz in d.get("teile") or []:
            text = re.sub(muster, lambda x: re.sub(r"\$(\d)", lambda y: x.group(int(y.group(1))) or "", ersatz), text)
        return text
    return text.replace(kern, neu, 1)


def auf_englisch(seite):
    """Translates the labels of a finished page: text and the attributes aria-label, title and placeholder. Skips scripts and lang="de"."""
    offen, teile = [], []  # open elements: (name, is German)
    for t in re.split(r"(<script\b.*?</script>|<!--.*?-->|<[^>]+>)", seite, flags=re.S):
        if t.startswith("<script") or t.startswith("<!"):
            teile.append(t)
            continue
        deutsch = bool(offen) and offen[-1][1]
        if t.startswith("</"):
            name = t[2:-1].strip().lower()
            while offen and offen.pop()[0] != name:
                pass
        elif t.startswith("<"):
            name = re.match(r"<([a-zA-Z0-9]+)", t).group(1).lower()
            lang = re.search(r'\slang="([a-z]+)"', t)
            deutsch = lang.group(1) == "de" if lang else deutsch
            if not deutsch:
                t = re.sub(r'(\s(?:aria-label|title|placeholder)=")([^"]*)"',
                           lambda m: m.group(1) + esc(englisch(html.unescape(m.group(2)))) + '"', t)
            if name not in LEERE_ELEMENTE and not t.endswith("/>"):
                offen.append((name, deutsch))
        elif t.strip() and not deutsch:
            t = html.escape(englisch(html.unescape(t)), quote=False)
        teile.append(t)
    woerterbuch = json.dumps({k: load_englisch()[k] for k in ("texte", "muster")}, ensure_ascii=False).replace("<", "\\u003c")
    return "".join(teile).replace('<script src=', f'<script id="englisch" type="application/json">{woerterbuch}</script>\n<script src=', 1)


LEERE_ELEMENTE = {"area", "base", "br", "col", "embed", "hr", "img", "input", "link", "meta", "source", "track", "wbr"}


def englische_fassung(a, vorleser):
    """<slug>.en.md next to an article: its full English version, or None. Same sections (#ids), pictures and prompts as the German one."""
    path = a["path"].with_name(f"{a['slug']}.en.md")
    if not path.is_file():
        return None
    meta, body = read_source(path)
    if meta.get("slug") != a["slug"]:
        fail(path, f"slug must be '{a['slug']}', like in the German lesson")
    en = {**a, "path": path, "title": text(path, meta, "title"), "kurz": text(path, meta, "kurz"), "quelle": text(path, meta, "quelle"),
          "dateien": download_list(path, meta, "dateien"), "url": f"{a['url']}en/", "worttipps": False, "sprachwahl": "", "hilfe": {},
          "englisch": None, "sprache": "en"}
    body, fertig = uebungen(path, body, None)  # no recorded voice: the recordings are German
    body, voll = split_notizen(path, body)
    for feld, quelltext in (("body", body), ("body_lehrer", voll)):
        h = pandoc(path, quelltext, "html5")
        check_body(path, h)
        # the glossary teaches German words: the word and its example are German, the explanation is English
        h = add_vorlesen(h, vorleser).replace("<dt>", '<dt lang="de">')
        h = re.sub(r"<dd>.*?</dd>", lambda m: m.group(0).replace("<em>", '<em lang="de">'), h, flags=re.S)
        h = h.replace('<div class="muster">', '<div class="muster" lang="de">')  # sample documents are German, a translation stands below
        en[feld] = uebungen_einsetzen(h, fertig)
    marken = lambda h: re.findall(r'<h[23] id="([^"]+)"', h)
    if marken(en["body"]) != marken(a["body"]):
        fehlt = [i for i in marken(a["body"]) if i not in marken(en["body"])]
        fail(path, "the English version needs the same sections (#ids) in the same order as the German one; "
             + (f"missing: {', '.join(fehlt)}" if fehlt else "the order differs or there are extra ones"))
    for art in ('class="prompt"', 'class="uebung"', 'class="notiz"', 'class="bild"', 'class="abenteuer"'):
        da, soll = en["body_lehrer"].count(art), a["body_lehrer"].count(art)
        if da != soll:
            fail(path, f"the English version has {da} times {art}, the German one {soll} times")
    en["quiz"] = load_quiz(path.with_name(f"{a['slug']}.en.quiz.json"))
    return en


# The same promises appear in the dialog (every visit) and on /hinweis/. They must stay true:
# no accounts, forms, cookies, analytics or external scripts; nginx keeps no access logs.
HINWEIS_PUNKTE = [
    "Diese Website ist nur zum Lesen und Lernen da.",
    "Sie brauchen kein Konto. Wir sammeln und speichern keine persönlichen Daten, setzen keine Cookies, "
    "nutzen kein Tracking und schicken keine E-Mails oder Werbung.",
    "Was Sie hier tun – Suche, Quiz, Haken in Lektionen –, bleibt in Ihrem Browser und wird nicht an uns gesendet.",
    "Wählen Sie eine Hilfssprache, merkt sich nur Ihr Browser diese Auswahl.",
    "Die Inhalte erklären öffentlich zugängliche Informationen, zum Beispiel Gesetze, in einfacher Sprache. "
    "Sie ersetzen keine Rechtsberatung.",
    "Die Website enthält keine persönlichen oder vertraulichen Daten über Menschen, Firmen oder andere "
    "Organisationen. Namen in Beispielen sind erfunden.",
]
TOR = {}  # salt, rounds and hash of the teacher's password (site/lehrkraft.yaml, written by passwort.py)


def load_tor():
    path = SITE / "lehrkraft.yaml"
    try:
        d = yaml.safe_load(path.read_text(encoding="utf-8"))
        ok = isinstance(d, dict) and set(d) == {"salz", "runden", "pruef"} and isinstance(d["runden"], int) and d["runden"] >= 100_000 \
            and all(re.fullmatch(r"[A-Za-z0-9+/]+=*", str(d[k])) for k in ("salz", "pruef"))
    except (OSError, yaml.YAMLError):
        ok = False
    if not ok:
        fail(path, "missing or damaged: password of the teacher view; set one with python3 site/passwort.py")
    return d


def tor_html():
    """The door in front of every teacher page (assets/tor.js). CSS hides the page behind it until it is open."""
    return (f'<form id="tor" class="tor" data-salz="{TOR["salz"]}" data-runden="{TOR["runden"]}" data-pruef="{TOR["pruef"]}">\n'
            '<h1>Für Lehrkräfte</h1>\n<p>Diese Seite ist mit einem Passwort geschützt.</p>\n'
            '<input type="text" autocomplete="username" value="Lehrkraft" hidden>\n'
            '<label for="tor-wort">Passwort</label>\n<input id="tor-wort" type="password" autocomplete="current-password" required>\n'
            '<button type="submit">Öffnen</button>\n<p role="status"></p>\n'
            '<noscript><p>Zum Öffnen braucht diese Seite JavaScript.</p></noscript>\n<p><a href="/">Zur Startseite</a></p>\n</form>')


HINWEIS_DIALOG = """<dialog id="hinweis-dialog" class="hinweis-dialog" aria-label="Hinweis zu dieser Website" tabindex="-1">
<p><strong>Hinweis:</strong> Diese Website ist nur zum Lesen und Lernen da. Kein Konto, keine Cookies, kein Tracking.
<a href="/hinweis/">Mehr dazu</a></p>
<button type="button">Verstanden</button>
</dialog>"""


# Legal pages. They need the owner's real name, address and e-mail (Impressum duty) from site/betreiber.yaml.
# The build fails without that file so Impressum/Datenschutz cannot disappear silently.
BETREIBER = None
RECHT_LINKS = ' · <a href="/impressum/">Impressum</a> · <a href="/datenschutz/">Datenschutz</a>'


def load_betreiber():
    path = SITE / "betreiber.yaml"
    if not path.is_file():
        fail(path, "missing: Impressum and Datenschutz need the owner's name, address and e-mail "
             "(see CLAUDE.md). Without this file the legal pages would disappear silently.")
    try:
        meta = yaml.safe_load(path.read_text(encoding="utf-8"))
    except yaml.YAMLError as e:
        fail(path, f"not valid YAML: {e}")
    if not isinstance(meta, dict):
        fail(path, "must be 'key: value' lines")
    b = {key: text(path, meta, key) for key in ("name", "strasse", "ort", "email")}
    b["telefon"] = text(path, meta, "telefon", required=False)
    b["websites"] = text_list(path, meta, "websites")
    if not re.fullmatch(r"[^@\s]+@[^@\s]+\.[a-z]{2,}", b["email"], re.I):
        fail(path, f"email '{b['email']}' is not an e-mail address")
    return b


def build_rechtliches(b):
    anschrift = f"{esc(b['name'])}<br>{esc(b['strasse'])}<br>{esc(b['ort'])}"
    # email_off: Cloudflare must not swap the address for "[email protected]" plus its own decoding script;
    # the Impressum has to show it plainly, and the site promises no third-party scripts.
    kontakt = f'E-Mail: <!--email_off--><a href="mailto:{esc(b["email"])}">{esc(b["email"])}</a><!--/email_off-->'
    if b["telefon"]:
        kontakt += f"<br>Telefon: {esc(b['telefon'])}"
    websites = ""
    if b["websites"]:
        websites = ("<p>Dieses Impressum gilt für folgende Websites:</p><ul>"
                    + "".join(f"<li>{esc(w)}</li>" for w in b["websites"]) + "</ul>")
    impressum = f"""<h1>Impressum</h1>
<h2>Angaben gemäß § 5 DDG und § 18 Abs. 1 MStV</h2>
<p>{anschrift}</p>
{websites}
<h2>Kontakt</h2>
<p>{kontakt}</p>
<h2>Verantwortlich für den Inhalt nach § 18 Abs. 2 MStV</h2>
<p>{esc(b['name'])}, Anschrift wie oben</p>
<h2>Hinweise zu den Inhalten</h2>
<p>Die Texte erklären allgemeine, öffentlich zugängliche Informationen in einfacher Sprache. Sie sind keine Rechtsberatung. Trotz sorgfältiger Prüfung übernehmen wir keine Gewähr für Richtigkeit, Vollständigkeit und Aktualität.</p>
<h2>Links zu anderen Websites</h2>
<p>Für die Inhalte verlinkter Seiten sind allein deren Betreiber verantwortlich. Wenn uns Rechtsverstöße auf verlinkten Seiten bekannt werden, entfernen wir die Links umgehend.</p>
<h2>Urheberrecht</h2>
<p>Die Texte auf dieser Website sind eigene Erklärungen. Die Aussprache der Wörter wurde mit der freien Software Piper und der Stimme „Thorsten“ (Datensatz unter CC0) erzeugt.</p>"""
    write("impressum/index.html", layout("Impressum", "", impressum, "Impressum dieser Website."))

    if HOSTING == "github-pages":
        auslieferung = """<h2>3. Auslieferung der Website über GitHub Pages</h2>
<p>Die Seiten werden über GitHub Pages ausgeliefert, einen Dienst der GitHub, Inc. (88 Colin P. Kelly Jr. St., San Francisco, CA 94107, USA). Dabei verarbeitet GitHub technisch notwendige Verbindungsdaten, insbesondere Ihre IP-Adresse, Datum und Uhrzeit des Abrufs, die aufgerufene Adresse sowie Angaben zu Browser und Betriebssystem. GitHub speichert die IP-Adresse aus Sicherheitsgründen in Protokollen. Das ist nötig, um die Seiten auszuliefern und den Dienst vor Angriffen zu schützen.</p>
<p>Rechtsgrundlage ist Art. 6 Abs. 1 lit. f DSGVO. Unser berechtigtes Interesse ist eine sichere und zuverlässige Bereitstellung der Website. GitHub kann Daten auch in den USA verarbeiten. GitHub ist nach dem EU-US Data Privacy Framework zertifiziert; dafür gilt der Angemessenheitsbeschluss der EU-Kommission (Art. 45 DSGVO).</p>
<p>Mehr dazu: <a href="https://docs.github.com/de/site-policy/privacy-policies/github-general-privacy-statement">Datenschutzerklärung von GitHub</a> · <a href="https://docs.github.com/de/pages/getting-started-with-github-pages/what-is-github-pages#data-collection">Datenerhebung bei GitHub Pages</a></p>
<h2>4. Kein eigener Webserver</h2>
<p>Für diese Adresse betreiben wir keinen eigenen Server. Wir erhalten von GitHub keine Zugriffsprotokolle und speichern selbst keine IP-Adressen.</p>"""
        vorlesen_quelle = "wird zusammen mit der Website geladen"
    else:
        auslieferung = """<h2>3. Auslieferung der Website über Cloudflare</h2>
<p>Die Seiten werden über das Netzwerk von Cloudflare ausgeliefert (Cloudflare, Inc., 101 Townsend St., San Francisco, CA 94107, USA). Dabei werden technisch notwendige Verbindungsdaten verarbeitet, insbesondere Ihre IP-Adresse, Datum und Uhrzeit des Abrufs, die aufgerufene Adresse sowie Angaben zu Browser und Betriebssystem. Das ist nötig, um die Seiten auszuliefern und die Website vor Angriffen zu schützen.</p>
<p>Rechtsgrundlage ist Art. 6 Abs. 1 lit. f DSGVO. Unser berechtigtes Interesse ist eine sichere und zuverlässige Bereitstellung der Website. Cloudflare kann Daten auch in den USA verarbeiten. Cloudflare ist nach dem EU-US Data Privacy Framework zertifiziert; dafür gilt der Angemessenheitsbeschluss der EU-Kommission (Art. 45 DSGVO). Nur wenn Cloudflare eine Sicherheitsprüfung anzeigt, kann Cloudflare dafür ein technisch notwendiges Cookie setzen.</p>
<p>Mehr dazu: <a href="https://www.cloudflare.com/de-de/privacypolicy/">Datenschutzerklärung von Cloudflare</a></p>
<h2>4. Unser Webserver</h2>
<p>Die Website liegt auf einem eigenen Server des Betreibers. Dieser Server speichert keine Zugriffsprotokolle und damit auch keine IP-Adressen.</p>"""
        vorlesen_quelle = "wird von unserem Server geladen"
    datenschutz = f"""<h1>Datenschutzerklärung</h1>
<p class="meta">für {esc(ADRESSE)} · Stand: Dezember 2026</p>
<h2>1. Verantwortlicher</h2>
<p>{anschrift}<br>{kontakt}</p>
<h2>2. Das Wichtigste in Kürze</h2>
<p>Diese Website ist ein reines Leseangebot. Es gibt keine Konten, keine Formulare, die etwas an uns senden, keine Cookies von uns, kein Tracking und keine Analyse-Werkzeuge. Wir selbst erheben und speichern keine personenbezogenen Daten.</p>
{auslieferung}
<h2>5. Speicherung in Ihrem Browser</h2>
<p>Vier kleine Angaben werden nur in Ihrem Browser gespeichert. Wir bekommen diese Einträge nicht:</p>
<ul>
<li><strong>Fortschritt in Lektionen</strong> (welche Schritte Sie abgehakt, welche Übungen Sie gelöst und welche Abschnitte Sie als erledigt markiert haben, dazu
die Zahl der erledigten Aufgaben für die Übersicht auf der Startseite) im „Local Storage“ Ihres Browsers. Sie können ihn auf der Lektionsseite mit „Fortschritt zurücksetzen“ oder in den Einstellungen Ihres Browsers löschen.</li>
<li><strong>Ob Sie den kurzen Hinweis heute schon gesehen haben</strong>: nur das heutige Datum, im „Local Storage“. An einem neuen Tag erscheint der Hinweis einmal wieder.</li>
<li><strong>Ihre Hilfssprache</strong>, wenn Sie auf einer Seite eine auswählen: nur das Kürzel der Sprache (zum Beispiel „uk“), im „Local Storage“. Mit „nur Deutsch“ löschen Sie die Auswahl. Die Übersetzungen lädt Ihr Browser als Datei von dieser Website, nicht von einem Übersetzungsdienst.</li>
<li><strong>Nur für Lehrkräfte:</strong> Wer das Passwort für die Seiten der Lehrkraft richtig eingibt, muss es nicht auf jeder Seite wiederholen. Das merkt sich der „Session Storage“ Ihres Browsers, bis Sie den Tab schließen. Ihr Browser prüft das Passwort selbst; es wird nicht gespeichert und nicht an uns gesendet.</li>
</ul>
<p>Diese Speicherung ist für die Funktionen, die Sie selbst nutzen, unbedingt erforderlich (§ 25 Abs. 2 Nr. 2 TDDDG). Suche, Quiz und Spiele speichern nichts.</p>
<h2>6. Vorlesen</h2>
<p>Die Aussprache der Wörter wurde vorab aufgenommen und {vorlesen_quelle}. Fehlt eine Aufnahme, liest eine Stimme vor, die auf Ihrem Gerät installiert ist. Ganze Abschnitte liest nur eine Stimme auf Ihrem Gerät vor; gibt es keine, erscheint der Knopf nicht. Dabei werden keine Daten an andere Anbieter übertragen.</p>
<h2>7. Keine Inhalte anderer Anbieter</h2>
<p>Wir binden keine Schriftarten, Skripte, Videos, Karten oder Social-Media-Funktionen anderer Anbieter ein und verschicken keine Newsletter.</p>
<h2>8. Links zu anderen Websites</h2>
<p>Die Website enthält Links, zum Beispiel zu Gesetzestexten. Erst wenn Sie einen Link anklicken, verlassen Sie diese Website; dort gelten die Datenschutzregeln des jeweiligen Anbieters.</p>
<h2>9. Kontakt per E-Mail</h2>
<p>Wenn Sie uns eine E-Mail schreiben, verwenden wir Ihre Angaben nur, um Ihre Anfrage zu beantworten (Art. 6 Abs. 1 lit. f DSGVO), und löschen sie, wenn sie dafür nicht mehr gebraucht werden.</p>
<h2>10. Ihre Rechte</h2>
<p>Sie haben das Recht auf Auskunft (Art. 15 DSGVO), Berichtigung (Art. 16 DSGVO), Löschung (Art. 17 DSGVO), Einschränkung der Verarbeitung (Art. 18 DSGVO), Datenübertragbarkeit (Art. 20 DSGVO) und Widerspruch gegen die Verarbeitung (Art. 21 DSGVO). Wenden Sie sich dafür an die oben genannte Adresse. Außerdem können Sie sich bei einer Datenschutz-Aufsichtsbehörde beschweren (Art. 77 DSGVO), zum Beispiel bei der Behörde Ihres Wohnorts.</p>"""
    write("datenschutz/index.html", layout("Datenschutzerklärung", "", datenschutz, "Datenschutzerklärung dieser Website."))


def build_aufwaermen(articles):
    """/aufwaermen/: 5 questions from 5 different article quizzes, new on every load – a warm-up at the start of a day."""
    fragen = [{**q, "artikel": {"title": a["title"], "url": a["url"]}} for a in articles for q in a["quiz"]["questions"]]
    daten = json.dumps({"title": "Aufwärmen", "auswahl": 5, "questions": fragen}, ensure_ascii=False).replace("<", "\\u003c")
    main = f"""<header class="kopf"><h1>Aufwärmen</h1>
<p class="lead">5 Fragen aus 5 verschiedenen Lektionen – zum Wiederholen am Anfang des Tages.
Bei jedem Laden kommen neue Fragen. Ihre Antworten werden nirgends gespeichert.</p></header>
<section class="quiz" aria-label="Aufwärmen">
<div class="quiz-box" data-quiz></div>
<noscript><p class="hinweis">Für das Aufwärmen muss JavaScript eingeschaltet sein.</p></noscript>
<script id="quiz-daten" type="application/json">{daten}</script>
</section>
<p><a href="/programm/">Alle Lektionen</a></p>"""
    write("aufwaermen/index.html", layout("Aufwärmen", "", main, "5 gemischte Fragen aus allen Lektionen.", ["quiz.js"]))


def build_hinweis():
    punkte = "".join(f"<li>{esc(t)}</li>" for t in HINWEIS_PUNKTE)
    if HOSTING == "github-pages":
        technik = """<li>Die Seiten werden über GitHub Pages ausgeliefert (GitHub, Inc., USA). Dabei werden technisch nötige Verbindungsdaten verarbeitet; GitHub speichert die IP-Adresse aus Sicherheitsgründen in Protokollen.</li>
<li>Wir selbst erhalten keine Zugriffsprotokolle und speichern keine IP-Adressen.</li>
<li>Vorlesen: Die Wörter wurden vorab aufgenommen und werden mit der Website geladen."""
    else:
        technik = """<li>Die Seiten werden über Cloudflare ausgeliefert. Dabei werden technisch nötige Verbindungsdaten, zum Beispiel die IP-Adresse, verarbeitet. Nur wenn Cloudflare eine Sicherheitsprüfung zeigt, kann Cloudflare dafür ein technisch nötiges Cookie setzen.</li>
<li>Unser Webserver speichert keine Zugriffsprotokolle.</li>
<li>Vorlesen: Die Wörter wurden vorab aufgenommen und kommen von unserem Server."""
    main = f"""<h1>Hinweise &amp; Datenschutz</h1>
<ul>{punkte}</ul>
<h2>Was in Ihrem Browser bleibt</h2>
<ul>
<li><strong>Fortschritt in Lektionen:</strong> Haken, gelöste Übungen und erledigte Abschnitte werden nur auf Ihrem Gerät gespeichert (im Speicher Ihres Browsers). Sie können ihn mit „Fortschritt zurücksetzen“ oder über die Einstellungen Ihres Browsers löschen.</li>
<li><strong>Der kurze Hinweis unten auf der Seite:</strong> Ihr Browser merkt sich nur das heutige Datum, damit der Hinweis einmal am Tag erscheint.</li>
<li><strong>Ihre Hilfssprache:</strong> Wählen Sie auf einer Seite eine Sprache für Übersetzungen, merkt sich Ihr Browser diese Auswahl. Mit „nur Deutsch“ löschen Sie sie.</li>
<li><strong>Passwort für Lehrkräfte:</strong> Ihr Browser prüft es selbst und merkt sich bis zum Schließen des Tabs nur, dass es richtig war. Das Passwort wird nicht gespeichert und nicht gesendet.</li>
<li><strong>Suche, Quiz und Spiele:</strong> Es wird nichts gespeichert.</li>
</ul>
<h2>Technik</h2>
<ul>
{technik} Fehlt eine Aufnahme, liest eine Stimme vor, die auf Ihrem Gerät installiert ist. Ganze Abschnitte liest nur eine Stimme auf Ihrem Gerät vor. Es werden keine Texte an andere Dienste geschickt.</li>
<li>Links zu anderen Websites, zum Beispiel zu Gesetzestexten, führen zu Angeboten mit eigenen Datenschutzregeln.</li>
</ul>
<h2>Inhalte</h2>
<p>Alle Angaben ohne Gewähr. Die Texte erklären allgemeine Regeln und ersetzen keine Beratung im Einzelfall.</p>
{'<p>Ausführlich: <a href="/datenschutz/">Datenschutzerklärung</a> · <a href="/impressum/">Impressum</a></p>' if BETREIBER else ''}"""
    write("hinweis/index.html", layout("Hinweise & Datenschutz", "", main, "Hinweise zu dieser Website und zum Datenschutz."))


# ---------------------------------------------------------------- articles

def load_themen():
    path = SITE / "themen.yaml"
    try:
        themen = yaml.safe_load(path.read_text(encoding="utf-8"))
    except yaml.YAMLError as e:
        fail(path, f"not valid YAML: {e}")
    if not isinstance(themen, list) or not themen or not all(isinstance(t, str) and t.strip() for t in themen):
        fail(path, "must be a non-empty list of topics, one per line starting with '- '")
    return themen


# The date of the current standard for every lesson (what it asks for: CLAUDE.md, "The standard for every lesson"). A page that
# meets it says so in its front matter: standard: "<date>". When the standard changes, change this date together with the
# text in CLAUDE.md: every page is then due again, and the morning job brings one page a day up to date.
STANDARD = "2026-12-22"


def standard_of(path, meta):
    s = meta.get("standard", "")
    if s and (not isinstance(s, str) or not re.fullmatch(r"\d{4}-\d\d-\d\d", s) or s > STANDARD):
        fail(path, f"'standard' must be the date in quotes of a standard this page meets, at most \"{STANDARD}\"")
    return s


def pruefe_standard(x):
    """A page that claims the current standard must have at least its countable parts."""
    if x["standard"] != STANDARD:
        return
    body = x["body"]
    arten = set(re.findall(r'class="uebung"[^>]*?data-typ="([a-z]+)"', body)) | {
        k for k in ("karten", "abenteuer", "uhr-uebung", "stillepost") if f'class="{k}"' in body}
    andere = {m for m in re.findall(r'href="(/(?:artikel|edv-kurs)/[a-z0-9-]+/)', body) if m != x["url"]}
    fehlt = [was for da, was in (
        (len(re.findall(r'class="prompt"', body)) >= 3, "at least 3 '::: prompt' boxes"),
        (x["worttipps"], "'worttipps: true' (tips on words, help languages)"),
        (x.get("nummern", True), "'abschnittsnummern: true'"),
        (len(arten) >= 3, f"at least 3 kinds of activities (found: {', '.join(sorted(arten)) or 'none'})"),
        ('class="abenteuer"' in body, "an own game (```abenteuer)"),
        (len(andere) >= 2, "links to at least 2 other lessons in the text"),
        ("<img " in body, "an own drawing"),
        (x["body_lehrer"].count('<div class="notiz">') >= 3, "at least 3 teacher notes"),
        (x["quiz"], "a quiz"),
    ) if not da]
    if fehlt:
        fail(x["path"], f"does not meet the standard {STANDARD} yet, missing: " + "; ".join(fehlt))


def standard_stand(programm):
    """One line at the end of the build: how many pages meet the current standard, and which one is next (in programme order)."""
    seiten = [x for b in programm for x in seiten_von(b)]
    offen = [x for x in seiten if x["standard"] < STANDARD]
    return (f"standard {STANDARD}: {len(seiten) - len(offen)} of {len(seiten)} lessons"
            + (f"; next: {offen[0]['path'].relative_to(CONTENT.parent.parent)}" if offen else "") + "\n" + abdeckung(seiten))


def abdeckung(seiten):
    """What the lessons have, in per cent, and which one gets a worksheet next (in programme order)."""
    ohne = [x["slug"] for x in seiten if not druck_datei(x).is_file()]
    da = [("game", lambda x: 'class="abenteuer"' in x["body"]), ("quiz", lambda x: x["quiz"]), ("help languages", lambda x: x["hilfe"]),
          ("worksheets and tests", lambda x: x["slug"] not in ohne)]
    zahlen = [(name, sum(bool(hat(x)) for x in seiten)) for name, hat in da]
    return ("coverage: " + ", ".join(f"{name} {n} ({round(100 * n / len(seiten))} %)" for name, n in zahlen)
            + (f"; no worksheet yet: {', '.join(ohne)}" if ohne else ""))


def suchtext(plain):
    """Plain text of a lesson for the search, without ASCII table borders and lone pipes."""
    return " ".join(re.sub(r"[-=+|]+", " ", plain).split())


def _load_one_article(path, themen, vorleser, woerter):
    meta, body = read_source(path)
    a = {
        "slug": slug_of(path, meta),
        "title": text(path, meta, "title"),
        "thema": text(path, meta, "thema"),
        "kurz": text(path, meta, "kurz"),
        "quelle": text(path, meta, "quelle"),
        "datum": datum_of(path, meta),
        "stichwoerter": text_list(path, meta, "stichwoerter"),
        "reihenfolge": meta.get("reihenfolge", 0),
        "bereich": "artikel",
        "path": path,
        "standard": standard_of(path, meta),
        "dateien": download_list(path, meta, "dateien"),
        "nummern": meta.get("abschnittsnummern", False),
        "worttipps": meta.get("worttipps", False),
        "sprachwahl": "", "hilfe": {}, "fortschritt": False,
    }
    if not isinstance(a["worttipps"], bool):
        fail(path, "'worttipps' must be true or false (tips on words and translations, see CLAUDE.md)")
    if not isinstance(a["nummern"], bool):
        fail(path, "'abschnittsnummern' must be true or false (numbered sections and quick navigation, like lessons)")
    namen = [d["src"].name for d in a["dateien"]]
    if len(set(namen)) < len(namen):
        fail(path, "two downloads in 'dateien' have the same file name")
    if a["thema"] not in themen:
        fail(path, f"thema '{a['thema']}' is not in site/themen.yaml (add it there first)")
    if not isinstance(a["reihenfolge"], int) or isinstance(a["reihenfolge"], bool):
        fail(path, "'reihenfolge' must be a whole number (position of the handout within its class day)")
    saetze = [s for s in re.split(r"(?<=(?<!\d)[.!?])\s+", a["kurz"].strip()) if s.strip()]
    if len(saetze) > 2:
        fail(path, f"'kurz' must be at most 2 sentences (found {len(saetze)})",
             line=line_of(path.read_text(encoding="utf-8"), a["kurz"][:40]))
    if not a["stichwoerter"]:
        fail(path, "'stichwoerter' needs at least one entry")
    a["pfad"] = path
    a["serie"], a["teil"], a["serie_teile"] = text(path, meta, "serie", required=False), meta.get("teil"), []
    if a["serie"] or a["teil"] is not None:
        if not a["serie"]:
            fail(path, "'teil' needs 'serie' (the name of the series)")
        if not isinstance(a["teil"], int) or isinstance(a["teil"], bool) or a["teil"] < 1:
            fail(path, "'teil' must be a whole number from 1 (the part of the series)")
    else:
        a["teil"] = 0
    body, fertig = uebungen(path, body, vorleser)
    body, voll = split_notizen(path, body)
    # three pandoc runs for one article: parallel within the article
    with ThreadPoolExecutor(max_workers=3) as pool:
        f_html = pool.submit(pandoc, path, body, "html5")
        f_lehrer = pool.submit(pandoc, path, voll, "html5")
        f_plain = pool.submit(pandoc, path, body, "plain")
        a["body"] = f_html.result()
        a["body_lehrer"] = f_lehrer.result()
        plain = f_plain.result()
    check_body(path, a["body"])
    check_body(path, a["body_lehrer"])
    a["body"], a["body_lehrer"] = add_vorlesen(a["body"], vorleser), add_vorlesen(a["body_lehrer"], vorleser)
    a["url"] = f"/artikel/{a['slug']}/"
    if a["worttipps"]:
        worttipps(path, a, woerter, fertig)
    a["body"], a["body_lehrer"] = uebungen_einsetzen(a["body"], fertig), uebungen_einsetzen(a["body_lehrer"], fertig)
    if not re.search(r'id="woerter"', a["body"]):
        fail(path, "article needs a 'Wörter' section with {#woerter}")
    if not re.search(r'id="fragen"', a["body"]):
        fail(path, "article needs a 'Fragen zum Text' section with {#fragen}")
    a["text"] = suchtext(plain)
    a["minuten"] = max(1, math.ceil(len(a["text"].split()) / 100))
    a["quiz"] = load_quiz(path.with_name(f"{a['slug']}.quiz.json"))
    a["sprache"], a["englisch"] = "de", englische_fassung(a, vorleser)
    return a


def load_articles(themen, vorleser):
    woerter = load_woerter()
    paths = sorted(p for p in (CONTENT / "artikel").glob("*.md") if not p.name.endswith(".en.md"))
    for p in (CONTENT / "artikel").glob("*.en.md"):
        if not p.with_name(p.name.replace(".en.md", ".md")).is_file():
            fail(p, "an English version needs its German lesson")
    workers = min(8, max(1, len(paths)))
    articles = []
    with ThreadPoolExecutor(max_workers=workers) as pool:
        futs = {pool.submit(_load_one_article, p, themen, vorleser, woerter): p for p in paths}
        for fut in as_completed(futs):
            articles.append(fut.result())
    articles.sort(key=lambda a: a["slug"])
    link_series(articles)
    return articles


def link_series(articles):
    """Parts of a series are numbered 1, 2, 3 … without gaps and share one topic."""
    serien = {}
    for a in articles:
        if a["serie"]:
            serien.setdefault(a["serie"], []).append(a)
    for name, teile in serien.items():
        teile.sort(key=lambda a: a["teil"])
        nummern = [a["teil"] for a in teile]
        if nummern != list(range(1, len(teile) + 1)):
            fail(teile[0]["pfad"], f"series '{name}': 'teil' must run 1 to {len(teile)} without gaps or doubles, found {nummern}")
        if len({a["thema"] for a in teile}) > 1:
            fail(teile[0]["pfad"], f"series '{name}': all parts need the same 'thema'")
        for a in teile:
            a["serie_teile"] = teile


def anker(a):
    """A series stays together in lists: its parts sit where its first part of that day would sit."""
    if not a["serie"]:
        return a["reihenfolge"]
    return min(b["reihenfolge"] for b in a["serie_teile"] if b["datum"] == a["datum"])


def teil_badge(a):
    return f' <span class="badge">Teil {a["teil"]} von {len(a["serie_teile"])}</span>' if a["serie"] else ""


def load_quiz(path):
    """Every article has a quiz in Quiz Forger's JSON format (quiz.ruslanlomaka.org), one correct answer per question.
    "mode": "test" (optional, used by lessons) shows the results only at the end, scored per area: every question then
    names its "area", and "areas" maps each area to a short tip for people who should practise it."""
    if not path.is_file():
        fail(path, "missing: every article needs a quiz file <slug>.quiz.json (see CLAUDE.md)")
    try:
        quiz = json.loads(path.read_text(encoding="utf-8"))
    except json.JSONDecodeError as e:
        fail(path, f"not valid JSON: {e}")
    if not isinstance(quiz, dict) or not isinstance(quiz.get("title"), str) or not isinstance(quiz.get("questions"), list):
        fail(path, "needs 'title' (text) and 'questions' (list)")
    if not 5 <= len(quiz["questions"]) <= 30:
        fail(path, "needs between 5 and 30 questions")
    for n, q in enumerate(quiz["questions"], start=1):
        if not isinstance(q, dict) or not isinstance(q.get("question"), str) or not q["question"].strip():
            fail(path, f"question {n}: 'question' must be text")
        answers = q.get("answers")
        if not isinstance(answers, list) or not 3 <= len(answers) <= 4:
            fail(path, f"question {n}: needs 3 or 4 'answers'")
        for a in answers:
            if not isinstance(a, dict) or not isinstance(a.get("text"), str) or not a["text"].strip() \
                    or not isinstance(a.get("correct"), bool):
                fail(path, f"question {n}: every answer needs 'text' and 'correct': true/false")
        if sum(a["correct"] for a in answers) != 1:
            fail(path, f"question {n}: exactly one answer must be correct")
        expl = q.get("explanation")
        if not isinstance(expl, str) or not expl.strip():
            fail(path, f"question {n}: 'explanation' must be non-empty text",
                 line=None)
        for s in q.get("sources") or []:
            if not isinstance(s, dict) or not re.fullmatch(r"https?://[^\s<>\"']+", str(s.get("url", ""))):
                fail(path, f"question {n}: every source needs an http(s) 'url'")
    if quiz.get("mode", "lernen") not in ("lernen", "test"):
        fail(path, "'mode' must be 'lernen' (feedback after each question) or 'test' (results at the end)")
    if quiz.get("mode") == "test":
        areas = quiz.get("areas")
        if not isinstance(areas, dict) or not areas or not all(isinstance(v, str) and v.strip() for v in areas.values()):
            fail(path, "a test needs 'areas': {\"<area>\": \"<tip for practising it>\"}")
        for n, q in enumerate(quiz["questions"], start=1):
            if q.get("area") not in areas:
                fail(path, f"question {n}: 'area' must be one of: {', '.join(areas)}")
    return quiz


def nummeriere(body):
    """Lessons (and articles with 'abschnittsnummern: true'): every section (h2) gets a number, so the class can say
    "we are at 5" and everyone taps 5.
    Help gets "?". Returns the numbered body, the entries for the quick navigation and the last number."""
    eintraege, n = [], 0
    def h2(m):
        nonlocal n
        hid, inner = m.group(1), m.group(2)
        if hid == "hilfe":
            marke = "?"
        else:
            n += 1
            marke = str(n)
        eintraege.append((marke, hid, " ".join(re.sub(r"<[^>]+>", "", inner).split())))
        return f'<h2 id="{hid}"><span class="nr">{marke}</span> {inner}</h2>'
    return re.sub(r'<h2 id="([^"]+)">(.*?)</h2>', h2, body, flags=re.S), eintraege, n


def schnellnav(eintraege):
    eintraege = sorted(eintraege, key=lambda e: e[0] == "?")  # help ("?") always last
    items = "".join(f'<li><a href="#{hid}" title="{esc(titel)}"><span class="nr">{marke}</span>'
                    f'<span class="titel">{esc(titel)}</span></a></li>' for marke, hid, titel in eintraege)
    ampel = ('<button type="button" class="ampel-knopf" aria-haspopup="dialog" hidden>'
             '<span class="ampel-icon" aria-hidden="true"><i></i><i></i><i></i></span><span class="ampel-text">Hilfe-Ampel</span></button>')
    # on phones and tablets: one slim bar (back, section on the screen, next); a tap on the section opens the list
    # above the bar. On wide screens the list stands beside the text, in the Tafelansicht all numbers are at the bottom.
    pfeil = lambda art, text: (f'<button type="button" class="sn-pfeil sn-{art}" aria-label="{text}">'
                               f'<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M{"15 5l-7 7 7 7" if art == "vor" else "9 5l7 7-7 7"}"/></svg></button>')
    zahl = sum(1 for e in eintraege if e[0] != "?")
    leiste = (f'<div class="sn-leiste" data-zahl="{zahl}">{pfeil("vor", "Vorheriger Abschnitt")}'
              '<button type="button" class="sn-jetzt" aria-expanded="false" aria-controls="sn-blatt"><span class="nr"></span>'
              '<span class="sn-text"><span class="sn-titel"></span><span class="sn-klein"><span class="sn-ort"></span><span class="sn-stand"></span></span></span>'
              '<svg class="sn-auf" viewBox="0 0 24 24" aria-hidden="true"><path d="M5 15l7-7 7 7"/></svg></button>'
              f'{pfeil("nach", "Nächster Abschnitt")}</div>')
    return (f'<nav class="schnellnav" aria-label="Abschnitte">{ampel}<div class="sn-blatt" id="sn-blatt"><p class="schnellnav-titel">Abschnitte</p>'
            f'<ol>{items}</ol></div>{leiste}</nav>')


def quiz_section(quiz, nummer=None):
    data = json.dumps(quiz, ensure_ascii=False).replace("<", "\\u003c")
    if quiz.get("mode") == "test":
        titel = "Abschlusstest"
        hinweis = (f"{len(quiz['questions'])} Fragen. Beantworten Sie alle Fragen und klicken Sie dann auf „Auswerten“. "
                   "Danach sehen Sie Ihre Punkte, Ihre Stärken und alle Fehler mit Erklärung. Ihre Antworten werden nirgends gespeichert.")
    else:
        titel = "Quiz"
        hinweis = (f"{len(quiz['questions'])} Fragen mit je einer richtigen Antwort. Fragen und Antworten werden jedes Mal neu "
                   "gemischt. Ihre Antworten werden nirgends gespeichert.")
    nr = f'<span class="nr">{nummer}</span> ' if nummer else ""
    return f"""<section class="quiz" aria-labelledby="quiz">
<h2 id="quiz">{nr}{titel}</h2>
<p class="hinweis">{hinweis}</p>
<div class="quiz-box" data-quiz></div>
<noscript><p class="hinweis">Für das Quiz muss JavaScript eingeschaltet sein.</p></noscript>
<script id="quiz-daten" type="application/json">{data}</script>
</section>"""


def tag(a):
    return date.fromisoformat(a["datum"]).toordinal()


def nachbarn(x):
    """Previous and next lesson: the order of the area in the programme (parts of a series stand there in their order)."""
    reihe = seiten_von(x["programm"])
    i = reihe.index(x)
    def wort(y, d, teil, lektion):
        return teil if y and x["serie"] and y["serie"] == x["serie"] and y["teil"] == x["teil"] + d else lektion
    vor, nach = reihe[i - 1] if i else None, reihe[i + 1] if i + 1 < len(reihe) else None
    return blaettern("Weitere Lektionen", vor, nach, wort(vor, -1, "Vorheriger Teil", "Vorherige Lektion"),
                     wort(nach, 1, "Nächster Teil", "Nächste Lektion"))


def mehr_im_bereich(x):
    """Up to five more lessons of the area, the nearest in the programme first; without those already linked right here."""
    b, reihe = x["programm"], seiten_von(x["programm"])
    i = reihe.index(x)
    andere = sorted((y for y in reihe if y not in x["passt"] and abs(reihe.index(y) - i) > 1), key=lambda y: abs(reihe.index(y) - i))
    if not andere:
        return ""
    zeilen = "".join(f'<li><a href="{y["url"]}">{esc(y["title"])}</a></li>' for y in andere[:5])
    return (f'<section class="mehr"><h2>Mehr aus „{esc(b["titel"])}“</h2><ul class="liste">{zeilen}</ul>'
            f'<p><a href="/programm/#{b["id"]}">Alle Lektionen in diesem Bereich</a></p></section>')


def build_article_pages(articles):
    for a in articles:
        serie, weiter = "", ""
        if a["serie"]:
            teile, n = a["serie_teile"], a["teil"]
            punkte = "".join(f'<li aria-current="page"><strong>{esc(b["title"])}</strong></li>' if b is a
                             else f'<li><a href="{b["url"]}">{esc(b["title"])}</a></li>' for b in teile)
            # folded: on a phone the list of parts would push "Kurz gesagt" off the first screen
            serie = (f'<nav class="serie" aria-label="Serie"><details><summary><strong>Serie „{esc(a["serie"])}“</strong> · '
                     f'Teil {n} von {len(teile)}</summary><ol>{punkte}</ol></details></nav>')
            if n < len(teile):
                weiter = (f'<p class="serie-weiter"><a class="btn" href="{teile[n]["url"]}">Weiter mit Teil {n + 1}: '
                          f'{esc(teile[n]["title"])}</a></p>')
            else:
                weiter = (f'<p class="serie-weiter">Das war der letzte Teil der Serie „{esc(a["serie"])}“. '
                          f'<a href="{teile[0]["url"]}">Zurück zu Teil 1</a></p>')
        for lehrer in (False, True):
            write_article(a, lehrer, serie, weiter)
            if a["englisch"]:
                a["englisch"]["programm"] = a["programm"]
                write_article(a["englisch"], lehrer, "", "")
    bilder = CONTENT / "artikel" / "bilder"
    if bilder.is_dir():
        shutil.copytree(bilder, DIST / "artikel" / "bilder")


SEITEN = set()  # URLs of all articles and lessons, filled in main()


def lehrer_links(main):
    """On a teacher page, links to other articles and lessons stay in the teacher view."""
    def ziel(m):
        url, rest = m.group(1), m.group(2) or ""
        return f'href="{url}{LEHRER}/{rest}"' if url in SEITEN else m.group(0)
    return re.sub(r'href="(/(?:artikel|edv-kurs)/[a-z0-9-]+/)(#[^"]*)?"', ziel, main)


def lehrer_banner(page_url, notizen, druck_url=""):
    """The card at the top of a teacher page: what it holds, the way to the notes and to the sheets to print."""
    zahl = anzahl(notizen, "Notiz", "Notizen") if notizen else "noch keine Notizen"
    plan = '<a class="knopf" href="#notizen">Notizen und Ablauf lesen</a>' if notizen else ""
    blatt = f'<a class="knopf" href="{druck_url}">Arbeitsblätter und Lernkontrolle drucken</a>' if druck_url else ""
    return (f'<div class="lehrer-banner"><p><strong>Ansicht für die Lehrkraft</strong> · {zahl} '
            f'· <a href="{page_url}">Ansicht der Teilnehmenden</a> · <a href="/{LEHRER}/">Alle Seiten</a></p>'
            f'<p class="lehrer-knoepfe">{blatt}{plan}</p>'
            f'<p><strong>Ohne Beamer:</strong> Sagen Sie die Nummer des Abschnitts („Wir sind bei 5“) – alle tippen unten auf die Leiste, dann auf die 5, und '
            f'sehen dasselbe Bild auf ihrem Gerät. „Alle schauen auf die 1“ heißt: Sagen Sie „Schauen Sie im Bild auf die 1“.<br>'
            f'<strong>Hilfe-Ampel:</strong> „Wer fertig ist oder Hilfe braucht: Ampel antippen und das Handy hochhalten.“ '
            f'Grün = fertig, Rot = Hilfe, die große Zahl ist der Abschnitt.</p></div>')


def notizen_anker(main):
    """The first note, usually the plan, is where the button at the top leads."""
    return main.replace('<div class="notiz">', '<div class="notiz" id="notizen">', 1)


def write_article(a, lehrer, serie, weiter):
    # sources come after the quiz: the quiz is the part with feedback, the list of laws is for looking things up
    inhalt, quellen = (a["body_lehrer"] if lehrer else a["body"]), ""
    m = re.search(r'<h2 id="quellen">', inhalt)
    if m:
        inhalt, quellen = inhalt[:m.start()], f'<section class="quellen inhalt">{inhalt[m.start():]}</section>'
    # printable files (front matter 'dateien'): absolute links, so the teacher page reaches them too
    ausdrucken, ausdrucken_titel, dateien = "", "", ""
    if a["dateien"]:
        ausdrucken_titel, dateien = vorlagen(a)
    # 'abschnittsnummern: true': numbered sections and the quick navigation of lessons (without progress), in reading
    # order: the text, then printouts, quiz and sources
    eintraege, n = [], 0
    if a["nummern"]:
        inhalt, eintraege, n = nummeriere(inhalt)
    def nummer(hid, titel):
        nonlocal n
        if not a["nummern"]:
            return "", titel
        n += 1
        eintraege.append((str(n), hid, titel))
        return f'<span class="nr">{n}</span> ', f"{n} {titel}"
    extra = []
    if dateien:
        nr, label = nummer("ausdrucken", ausdrucken_titel)
        ausdrucken = f'<section class="downloads"><h2 id="ausdrucken">{nr}{ausdrucken_titel}</h2>{dateien}</section>'
        extra.append(("ausdrucken", label))
    quiz_nr = n + 1 if a["nummern"] else None
    extra.append(("quiz", nummer("quiz", "Quiz")[1]))
    if quellen:
        nr, label = nummer("quellen", "Quellen")
        quellen = quellen.replace('<h2 id="quellen">', f'<h2 id="quellen">{nr}', 1)
        extra.append(("quellen", label))
    leiste = ('<div class="fortschritt nur-abschnitt" hidden><p class="fs-abschnitt"><span class="fs-nr"></span>'
              '<span class="fs-titel"></span></p></div>') if a["nummern"] else ""
    chips = "".join(f'<li><a href="/artikel/?q={quote(k)}">{esc(k)}</a></li>' for k in a["stichwoerter"])
    stand = a["datum"][:4] if a["datum"] else str(date.today().year)
    en = a["sprache"] == "en"
    wechsel, andere = "", None  # a lesson in two languages: a link under the title, and one for search engines
    if en or a["englisch"]:
        deutsch = a["url"].removesuffix("en/")
        ziel = (deutsch if en else f"{deutsch}en/") + (f"{LEHRER}/" if lehrer else "")
        wechsel = (f'<p class="sprachlink"><a href="{ziel}" lang="{"de" if en else "en"}" hreflang="{"de" if en else "en"}">'
                   f'{"Diese Lektion auf Deutsch" if en else "This lesson in English"}</a></p>')
        andere = None if lehrer else {"de": deutsch, "en": f"{deutsch}en/"}
    meta_line = " · ".join(x for x in [f"ca. {a['minuten']} Min. Lesezeit", datum_kurz(a["datum"])] if x)
    # the lists of other lessons are German: the English version ends with a link back instead
    schluss = wechsel if en else f"""{passt_dazu(a)}
{f'<h2>Stichwörter</h2><ul class="chips">{chips}</ul>' if chips else ''}
{mehr_im_bereich(a)}
{nachbarn(a)}"""
    grundlage = (f"Basis: {esc(a['quelle'])}. Written in our own words, as of {stand}, without guarantee. This is not legal advice." if en else
                 f"Grundlage: {esc(a['quelle'])}. Der Inhalt ist in eigenen Worten erklärt. Kästen mit „Ergänzung“ enthalten zusätzliche "
                 f"Informationen (Stand {stand}, ohne Gewähr). Keine Rechtsberatung.")
    main = f"""<p class="crumbs">{krumen(a)}</p>
<h1>{esc(a['title'])}</h1>
<p class="meta">{meta_line}</p>
{wechsel}
{serie}
{leiste}
{a["sprachwahl"]}
{toc(inhalt, extra)}
{schnellnav(eintraege) if eintraege else ""}
<article class="inhalt">
{inhalt}
</article>
{ausdrucken}
{quiz_section(a['quiz'], quiz_nr)}
{quellen}
{weiter}
{schluss}
<p class="quelle">{grundlage}</p>"""
    skripte = ["quiz.js", "vorlesen.js"]
    ordner = a["url"].strip("/")
    if lehrer:
        blatt = ""
        if not en and druck_datei(a).is_file():
            write_druck(a)
            blatt = f'{a["url"]}{LEHRER}/druck/'
        main = lehrer_banner(a["url"], inhalt.count('<div class="notiz">'), blatt) + "\n" + lehrer_links(notizen_anker(main))
        write(f"{ordner}/{LEHRER}/index.html", layout(f"Lehrkraft: {a['title']}", "lektionen", main, a["kurz"], skripte, noindex=True,
                                                      farbe=a["programm"]["farbe"], sprache=a["sprache"]))
    else:
        for code, daten in a["hilfe"].items():
            write(f"{ordner}/hilfe-{code}.json", daten)
        write(f"{ordner}/index.html", layout(a["title"], "lektionen", main, a["kurz"], skripte, farbe=a["programm"]["farbe"],
                                             sprache=a["sprache"], andere=andere))


def write_druck(a):
    """/…/teacher/druck/: worksheets and tests to print, made in advance from <slug>.druck.yaml (druck.py). Only the teacher view links to it."""
    path = druck_datei(a)
    spiel = path.with_name(f"{a['slug']}.abenteuer.yaml")
    if not spiel.is_file():
        fail(path, "the worksheet needs the game of the lesson (people, solution words)")
    text = spiel.read_text(encoding="utf-8")
    personen = {p["id"]: p for p in yaml.safe_load(text)["personen"]}
    abschnitte = {hid: nr for nr, hid, _ in nummeriere(a["body"])[1]} if a.get("nummern", True) else {}  # step lessons are always numbered
    try:
        d = druck.lese(path)
        flach = re.sub(r"[\s\u00ad]+", " ", text).lower()
        for w in d["blatt"]["woerter"]:
            druck.muss(w.lower() in flach, f"woerter: {w} does not appear in the game")
        for _, hid, w in d["blatt"]["suche"]:
            m = re.search(rf'<h2 id="{re.escape(hid)}">.*?(?=<h2 |$)', a["body"], re.S)
            druck.muss(m and w.lower() in re.sub(r"<[^>]+>|\u00ad", "", m.group(0)).lower(), f"suche: {w} does not stand in the section #{hid}")
        main = druck.seite(d, {"titel": re.split(r": | – (?=.{25})", a["title"])[0], "bereich": a["programm"]["titel"], "adresse": f"https://{ADRESSE}{a['url']}",
                               "url": a["url"], "abschnitte": abschnitte, "personen": {k: p["name"] for k, p in personen.items()},
                               "koepfe": {k: p["aussehen"] for k, p in personen.items() if "aussehen" in p}})
    except (druck.Fehler, KeyError, TypeError, ValueError, yaml.YAMLError) as f:
        fail(path, f"{type(f).__name__ + ': ' if not isinstance(f, druck.Fehler) else ''}{f}")
    write(f"{a['url'].strip('/')}/{LEHRER}/druck/index.html",
          layout(f"Drucken: {a['title']}", "lektionen", main, "Arbeitsblätter und Lernkontrollen für die Lehrkraft.", ["abenteuer-bilder.js", "druck.js"],
                 noindex=True, farbe=a["programm"]["farbe"], stile=["druck.css"]))


def newest_first(articles):
    """Latest day first, lessons of one day in their order; undated ones at the very end."""
    dated = sorted((a for a in articles if a["datum"]), key=lambda a: (-tag(a), anker(a), a["teil"], a["reihenfolge"], a["title"]))
    return dated + sorted((a for a in articles if not a["datum"]), key=lambda a: a["title"])


def bereich_badge(x):
    return f' <span class="badge thema">{esc(x["programm"]["titel"])}</span>'


def grouped_list(ordered, open_days):
    """Lessons grouped by the day they were added, each day foldable; the first `open_days` dated days start open."""
    groups = []
    for a in ordered:
        if not groups or groups[-1][0] != a["datum"]:
            groups.append((a["datum"], []))
        groups[-1][1].append(a)
    parts = []
    for i, (datum, items) in enumerate(groups):
        rows = "".join(f'<li{stil(a)}><a href="{a["url"]}">{esc(a["title"])}</a>{teil_badge(a)}{bereich_badge(a)}</li>' for a in items)
        if not datum:  # undated articles: a plain list, no date label at all
            parts.append(f'<ul class="liste">{rows}</ul>')
            continue
        offen = " open" if open_days is None or i < open_days else ""
        parts.append(f'<details class="tag"{offen}><summary>{esc(datum_lang(datum))} '
                     f'<span class="zahl">({len(items)})</span></summary><ul class="liste">{rows}</ul></details>')
    return "".join(parts)


def build_suche(seiten, bereiche):
    """/artikel/: the search over all lessons. Without a word it lists them by date, the newest first."""
    ordered = newest_first(seiten)
    # full texts live in their own file, loaded only when someone searches
    volltext = json.dumps({x["url"]: x["text"] for x in ordered}, ensure_ascii=False)
    write("artikel/suchindex.json", volltext)
    daten = {"lektionen": [{"title": x["title"], "url": x["url"], "datum": x["datum"], "datumLang": datum_lang(x["datum"]),
                            "bereich": x["programm"]["id"], "kurz": x["kurz"], "stichwoerter": x["stichwoerter"],
                            "serie": x["serie"], "teil": x["teil"], "teile": len(x["serie_teile"])} for x in ordered],
             "bereiche": [{"id": b["id"], "titel": b["titel"], "farbe": b["farbe"]} for b in bereiche if seiten_von(b)],
             "volltext": f"/artikel/suchindex.json?v={hashlib.sha256(volltext.encode()).hexdigest()[:8]}"}
    # every "<" escaped: no text can end the <script> element or switch the parser into script-escape mode
    payload = json.dumps(daten, ensure_ascii=False).replace("<", "\\u003c")
    main = f"""<header class="kopf"><h1>Suche</h1>
<p class="lead">Schreiben Sie ein kurzes Wort, zum Beispiel „Kündigung“. Ohne Wort sehen Sie die neuesten Lektionen zuerst.</p></header>
<form class="suchfeld" action="/artikel/" method="get" role="search">
  <input id="suche" class="search" type="search" name="q" placeholder="Was suchen Sie?" aria-label="Lektionen durchsuchen" autocomplete="off">
  <noscript><button type="submit">Suchen</button></noscript>
</form>
<ul id="bereiche" class="chips themen" aria-label="Bereiche">{bereich_chips(bereiche, "/programm/")}</ul>
<p id="anzahl" class="count" aria-live="polite"></p>
<div id="liste">{grouped_list(ordered, open_days=2)}</div>
<script id="daten" type="application/json">{payload}</script>"""
    write("artikel/index.html", layout("Suche", "", main, "Suche in allen Lektionen.", ["suche.js"]))


def build_topic_pages(articles, themen):
    """/artikel/thema/<topic>/: addresses from before the programme existed. They keep working; no page links to them."""
    for t in themen:
        items = [a for a in newest_first(articles) if a["thema"] == t]
        if not items:
            continue
        # series first, each in reading order, so part 1 is always found first
        serien = []
        for a in items:
            if a["serie"] and a["serie_teile"] not in serien:
                serien.append(a["serie_teile"])
        bloecke = "".join(f'<section class="serie-block"><h2>Serie „{esc(teile[0]["serie"])}“</h2><ol class="liste">'
                          + "".join(f'<li{stil(b)}><a href="{b["url"]}">{esc(b["title"])}</a><br><span class="hinweis">{esc(b["kurz"])}</span></li>'
                                    for b in teile) + "</ol></section>" for teile in serien)
        rest = [a for a in items if not a["serie"]]
        weitere = (("<h2>Weitere Lektionen</h2>" if serien else "") + grouped_list(rest, open_days=None)) if rest else ""
        main = f"""<p class="crumbs"><a href="/programm/">Alle Lektionen</a></p>
<header class="kopf"><h1>{esc(t)}</h1>
<p class="lead">{anzahl(len(items), "Lektion", "Lektionen")} zu diesem Thema.</p></header>
{bloecke}
{weitere}"""
        write(f"artikel/thema/{thema_slug(t)}/index.html", layout(t, "lektionen", main, f"Alle Lektionen zum Thema {t}."))


# ---------------------------------------------------------------- programme and links between pages

def seiten_von(b):
    """The finished lessons of one area, in reading order (without upcoming topics)."""
    return [x for key in ("wissen", "gut") for x in b[key] if not isinstance(x, str)]


def link_passt_dazu(seiten):
    """Links work both ways: a page shows every page whose text links to it ("Passt dazu"), so old lessons learn about
    new articles by themselves. Left out: pages it already links to in its own text, and parts of the same series."""
    ziele = {x["url"]: set(re.findall(r'href="(/(?:artikel|edv-kurs)/[a-z0-9-]+/)(?:#[^"]*)?"', x["body"])) for x in seiten}
    for x in seiten:
        x["passt"] = [y for y in seiten if y is not x and x["url"] in ziele[y["url"]] and y["url"] not in ziele[x["url"]]
                      and not (x.get("serie") and x["serie"] == y.get("serie"))]


def passt_dazu(x):
    if not x["passt"]:
        return ""
    zeilen = "".join(f'<li{stil(y)}><a href="{y["url"]}">{esc(y["title"])}</a></li>' for y in x["passt"])
    return f'<section class="mehr passt"><h2>Passt dazu</h2><ul class="liste">{zeilen}</ul></section>'


def load_programm(seiten):
    """site/programm.yaml: areas with "wissen" (must know) and "gut" (good to know). Every page is listed exactly once."""
    path = SITE / "programm.yaml"
    if not path.is_file():
        fail(path, "file is missing (areas of the programme page, see the comment in the original file)")
    try:
        bereiche = yaml.safe_load(path.read_text(encoding="utf-8"))
    except yaml.YAMLError as e:
        fail(path, f"not valid YAML: {e}")
    if not isinstance(bereiche, list) or not bereiche or not all(isinstance(b, dict) for b in bereiche):
        fail(path, "must be a list of areas, each with 'id', 'titel', 'kurz', 'symbol' and 'wissen' and/or 'gut'")
    nach_slug, ids, gesehen = {}, set(), set()
    for x in seiten:
        if x["slug"] in nach_slug:
            fail(path, f"a lesson and an article share the slug '{x['slug']}'; the programme needs different ones")
        nach_slug[x["slug"]] = x
    for i, b in enumerate(bereiche):
        name = b.get("id") or f"number {i + 1}"
        for key in ("id", "titel", "kurz", "symbol"):
            if not isinstance(b.get(key), str) or not b[key].strip():
                fail(path, f"area {name}: '{key}' is missing")
        if not SLUG.fullmatch(b["id"]) or b["id"] in ids:
            fail(path, f"area {name}: 'id' must be unique, lowercase a-z, 0-9 and hyphens")
        ids.add(b["id"])
        if b["symbol"] not in SYMBOLE:
            fail(path, f"area {name}: unknown symbol '{b['symbol']}' (allowed: {', '.join(SYMBOLE)})")
        unbekannt = set(b) - {"id", "titel", "kurz", "symbol", "wissen", "gut"}
        if unbekannt or not (b.get("wissen") or b.get("gut")):
            fail(path, f"area {name}: needs 'wissen' and/or 'gut' and nothing else" + (f" (found {sorted(unbekannt)})" if unbekannt else ""))
        b["farbe"] = FARBEN[i % len(FARBEN)]
        for key in ("wissen", "gut"):
            eintraege = b.get(key) or []
            if not isinstance(eintraege, list):
                fail(path, f"area {name}: '{key}' must be a list")
            b[key] = []
            for e in eintraege:
                if isinstance(e, dict) and set(e) == {"bald"} and isinstance(e["bald"], str) and e["bald"].strip():
                    b[key].append(e["bald"].strip())
                    continue
                if not isinstance(e, str) or e not in nach_slug:
                    fail(path, f"area {name}: '{e}' is no lesson or article (an upcoming topic is written 'bald: <Titel>')")
                if e in gesehen:
                    fail(path, f"area {name}: '{e}' is listed twice")
                gesehen.add(e)
                nach_slug[e]["programm"] = b
                b[key].append(nach_slug[e])
    fehlt = sorted(set(nach_slug) - gesehen)
    if fehlt:
        fail(path, f"not in the programme yet: {', '.join(fehlt)} (add the slug to one area)")
    return bereiche


def krumen(x):
    b = x["programm"]
    return f'<a href="/programm/">Alle Lektionen</a> › <a href="/programm/#{b["id"]}">{esc(b["titel"])}</a>'


def lektionen_zahl(b):
    n = len(seiten_von(b))
    bald = len(b["wissen"]) + len(b["gut"]) - n
    return " · ".join(x for x in (anzahl(n, "Lektion", "Lektionen") if n else "",
                                  f"{bald} bald" if n and bald else "kommt bald" if bald else "") if x)


def merkmale(x):
    """The small line under a title in the list: what to expect."""
    dauer = re.sub(r" *\(.*\)", "", x["dauer"]) if x["fortschritt"] else f"ca. {x['minuten']} Min. lesen"
    teil = f"Teil {x['teil']} von {len(x['serie_teile'])}" if x["serie"] else ""
    return " · ".join(esc(t) for t in (teil, dauer) if t)


# Small pictures in the lists: what a lesson offers. id: (name, drawing); the text on hover comes from angebote().
ANGEBOTE = {
    "spiel": ("Spiel", '<rect x="2" y="7" width="20" height="11" rx="5"/><path d="M7 10.5v4M5 12.5h4M15.5 14h.01M18 11.5h.01"/>'),
    "quiz": ("Quiz", '<circle cx="12" cy="12" r="9"/><path d="M9.6 9.6a2.5 2.5 0 1 1 3.5 2.3c-.8.4-1.1.9-1.1 1.7M12 16.8h.01"/>'),
    "sprachen": ("Hilfe in Ihrer Sprache", '<circle cx="12" cy="12" r="9"/><path d="M3 12h18M12 3c2.6 2.6 3.8 5.6 3.8 9s-1.2 6.4-3.8 9c-2.6-2.6-3.8-5.6-3.8-9S9.400 5.600 12 3z"/>'),
    "englisch": ("Englisch", '<rect x="2" y="5" width="20" height="14" rx="3"/><path d="M10 9H6v6h4M6 12h3.200M13.500 15V9l4.500 6V9"/>'),
    "dateien": ("Dateien zum Herunterladen", '<path d="M3 18V6a1.500 1.500 0 0 1 1.500-1.500H9l2 2.500h8.500A1.500 1.500 0 0 1 21 8.500V18a1.500 1.500 0 0 1-1.500 1.500h-15A1.500 1.500 0 0 1 3 18zM12 10v6M9.500 13.700 12 16.200l2.500-2.500"/>'),
    "blatt": ("Arbeitsblätter zum Drucken", '<path d="M18 11V4.500A1.500 1.500 0 0 0 16.500 3h-11A1.500 1.500 0 0 0 4 4.500v15A1.500 1.500 0 0 0 5.500 21H10M7 8l1.300 1.300L10.500 7M13 8h2M7 14l1.300 1.300 2.200-2.300M13.500 21l.6-2.700 5.400-5.400a1.300 1.300 0 0 1 2 2l-5.400 5.400z"/>'),
}


def druck_datei(x):
    return x["path"].with_name(f'{x["slug"]}.druck.yaml')


def angebote(x, lehrer=False):
    """What this lesson offers, worked out from its content: {id: text on hover}. Worksheets are only named in the teacher view."""
    n = len(x["quiz"]["questions"]) if x["quiz"] else 0
    da = {
        "spiel": "Mit Spiel: Diese Lektion hat ein interaktives Spiel." if 'class="abenteuer"' in x["body"] else "",
        "quiz": f"Mit Quiz: {n} Fragen online, mit Auswertung und Erklärung." if n else "",
        "sprachen": f"Hilfe in {len(x['hilfe'])} Sprachen: {', '.join(f'\u2068{n}\u2069' for n in x['hilfe_namen'])}." if x["hilfe"] else "",
        "englisch": "Diese Lektion gibt es auch ganz auf Englisch." if x.get("englisch") else "",
        "dateien": "Dateien zum Herunterladen: Vorlagen und Materialien, die Sie selbst benutzen." if x["dateien"] else "",
        "blatt": "Arbeitsblätter zum Drucken: mit Lernkontrolle und Lösungen. Sie wählen, für wie viele Personen; es gibt zehn Varianten."
                 if lehrer and druck_datei(x).is_file() else "",
    }
    return {k: v for k, v in da.items() if v}


def zeichen(k):
    return f'<svg viewBox="0 0 24 24" aria-hidden="true">{ANGEBOTE[k][1]}</svg>'


def angebote_html(x, lehrer=False):
    return ('<span class="angebote">' + "".join(
        f'<span class="angebot" role="img" aria-label="{esc(ANGEBOTE[k][0])}" data-tipp="{esc(t)}">{zeichen(k)}</span>'
        for k, t in angebote(x, lehrer).items()) + "</span>")


def angebote_legende(seiten, lehrer=False):
    """One line that explains the pictures: on a phone there is no mouse to hover with."""
    da = {k for x in seiten for k in angebote(x, lehrer)}
    return ('<p class="legende"><span class="legende-titel">Das bietet eine Lektion:</span> ' + " ".join(
        f'<span>{zeichen(k)} {esc(name)}</span>' for k, (name, _) in ANGEBOTE.items() if k in da) + "</p>")


def bereich_chips(bereiche, seite=""):
    return "".join(f'<li><a href="{seite}#{b["id"]}">{esc(b["titel"])}</a></li>' for b in bereiche)


def build_programm(bereiche):
    def zeile(x):
        if isinstance(x, str):  # upcoming: plain text, nothing to click
            return f'<li class="bald"><span class="prog-titel">{esc(x)}</span><small>Kommt bald</small></li>'
        return (f'<li><a href="{x["url"]}"><span class="prog-titel">{esc(x["title"])}</span><small>{merkmale(x)}</small>{angebote_html(x)}</a>'
                + (stand_platz(x) if x["fortschritt"] else "") + "</li>")
    teile = ""
    for b in bereiche:
        listen = "".join(f'<div><h3>{titel}</h3><ul class="prog-liste">{"".join(map(zeile, b[key]))}</ul></div>'
                         for key, titel in (("wissen", "Das müssen Sie wissen"), ("gut", "Gut zu wissen")) if b[key])
        teile += (f'<section class="prog-bereich" style="--t:{b["farbe"]}"><h2 id="{b["id"]}"><span class="icon">{SYMBOLE[b["symbol"]]}</span>'
                  f'{esc(b["titel"])}</h2><p class="prog-kurz">{esc(b["kurz"])}</p><div class="prog-spalten">{listen}</div></section>\n')
    main = f"""<header class="kopf"><h1>Alle Lektionen</h1>
<p class="lead">{anzahl(sum(len(seiten_von(b)) for b in bereiche), "Lektion", "Lektionen")} in {anzahl(len(bereiche), "Bereich", "Bereichen")}. <strong>Grau</strong> heißt: Diese Lektion kommt bald.</p></header>
{SUCHFORMULAR}
<ul class="chips" aria-label="Bereiche">{bereich_chips(bereiche)}</ul>
{angebote_legende([x for b in bereiche for x in seiten_von(b)])}
{teile}"""
    html = layout("Alle Lektionen", "lektionen", main, "Alle Lektionen, nach Bereichen sortiert.", ["stand.js"])
    write("programm/index.html", html)
    write("edv-kurs/index.html", html)  # an old address that people have saved: it shows the same list


# ---------------------------------------------------------------- lessons

def download_list(path, meta, key):
    items = meta.get(key) or []
    if not isinstance(items, list):
        fail(path, f"'{key}' must be a list of downloads")
    result = []
    for item in items:
        if not isinstance(item, dict) or not isinstance(item.get("datei"), str) or not isinstance(item.get("titel"), str):
            fail(path, f"every entry in '{key}' needs 'datei' (path) and 'titel' (text)")
        if not isinstance(item.get("text", ""), str):
            fail(path, f"'text' of '{item['titel']}' in '{key}' must be text")
        online = item.get("online", "")
        if online and not (isinstance(online, str) and ONLINE_KOPIE.fullmatch(online)):
            fail(path, f"'online' of '{item['titel']}' must be a Google Docs copy link "
                       "(https://docs.google.com/document/d/<id>/copy)")
        result.append({"src": repo_file(path, item["datei"]), "titel": item["titel"], "text": item.get("text", ""),
                       "online": online})
    return result


def _load_one_lesson(path, vorleser, woerter):
    meta, body = read_source(path)
    l = {
        "path": path,
        "slug": slug_of(path, meta),
        "title": text(path, meta, "title"),
        "kurz": text(path, meta, "kurz"),
        "untertitel": text(path, meta, "untertitel", required=False),
        "dauer": text(path, meta, "dauer", required=False),
        "niveau": text(path, meta, "niveau", required=False),
        "ziele": text_list(path, meta, "ziele"),
        "abschnitte": [m.group(1) for m in re.finditer(r"^## +(.+?)(?: *\{[^}]*\})? *$", body, re.M)],
        "kapitel": re.findall(r"^## +(.+?) *\{#([a-z0-9-]+)\} *$", body, re.M),
        "datum": datum_of(path, meta),
        "serie": "", "teil": 0, "serie_teile": [], "reihenfolge": 0, "fortschritt": True,
        "dateien": download_list(path, meta, "dateien"),
        "lehrkraft": download_list(path, meta, "lehrkraft"),
        "paket": None,
        "standard": standard_of(path, meta),
        "worttipps": meta.get("worttipps", False),
        "sprachwahl": "", "hilfe": {},
        "url": f"/edv-kurs/{path.stem}/",
    }
    if not isinstance(l["worttipps"], bool):
        fail(path, "'worttipps' must be true or false (tips on words and translations, see CLAUDE.md)")
    l["stichwoerter"] = [t for t in [l["untertitel"], *l["ziele"], *l["abschnitte"]] if t]
    if meta.get("paket") is not None:
        p = meta["paket"]
        if not isinstance(p, dict) or not isinstance(p.get("name"), str) or not isinstance(p.get("titel"), str) \
                or not isinstance(p.get("dateien"), list) or not p["dateien"]:
            fail(path, "'paket' needs 'name' (file name ending in .zip), 'titel' and a list 'dateien'")
        if not DATEINAME.fullmatch(p["name"]) or not p["name"].endswith(".zip"):
            fail(path, f"paket name '{p['name']}' must be a plain file name ending in .zip")
        l["paket"] = {"name": p["name"], "titel": p["titel"], "dateien": [repo_file(path, f) for f in p["dateien"]]}
    if any(d["online"] for d in l["dateien"] + l["lehrkraft"]):
        fail(path, "'online' (Google Docs copy) is only supported for article printouts")
    names = [d["src"].name for d in l["dateien"] + l["lehrkraft"]] + ([l["paket"]["name"]] if l["paket"] else [])
    dupes = sorted({n for n in names if names.count(n) > 1})
    if dupes:
        fail(path, f"two downloads would have the same file name: {', '.join(dupes)}")
    body, fertig = uebungen(path, body, vorleser)
    body, voll = split_notizen(path, body)
    with ThreadPoolExecutor(max_workers=3) as pool:
        f_html = pool.submit(pandoc, path, body, "html5")
        f_lehrer = pool.submit(pandoc, path, voll, "html5")
        f_plain = pool.submit(pandoc, path, body, "plain")
        l["body"] = f_html.result()
        l["text"] = suchtext(f_plain.result())
        # the teacher page lives one folder deeper: relative download links must still reach dateien/
        l["body_lehrer"] = f_lehrer.result().replace('href="dateien/', 'href="../dateien/')
    for key in ("body", "body_lehrer"):
        check_body(path, l[key])
        l[key] = add_vorlesen(l[key], vorleser)
    if l["worttipps"]:
        worttipps(path, l, woerter, fertig)
    for key in ("body", "body_lehrer"):
        l[key] = uebungen_einsetzen(l[key], fertig)
    quizdatei = path.with_name(f"{l['slug']}.quiz.json")
    l["quiz"] = load_quiz(quizdatei) if quizdatei.is_file() else None
    return l


def load_lessons(vorleser):
    woerter = load_woerter()
    paths = sorted((CONTENT / "edv-kurs").glob("*.md"))
    workers = min(8, max(1, len(paths)))
    lessons = []
    with ThreadPoolExecutor(max_workers=workers) as pool:
        futs = {pool.submit(_load_one_lesson, p, vorleser, woerter): p for p in paths}
        for fut in as_completed(futs):
            lessons.append(fut.result())
    lessons.sort(key=lambda l: l["slug"])
    return lessons


def lesson_meta(lesson):
    return " · ".join(esc(x) for x in [lesson["dauer"], lesson["niveau"]] if x)


def copy_download(seite, src):
    """seite: a lesson, or an article ('bereich': 'artikel'); files land in <bereich>/<slug>/dateien/ (English version: <slug>/en/dateien/)."""
    dest = DIST / seite.get("bereich", "edv-kurs") / seite["slug"] / ("en" if seite.get("sprache") == "en" else "") / "dateien" / src.name
    dest.parent.mkdir(parents=True, exist_ok=True)
    shutil.copy(src, dest)
    return dest


def file_list(seite, items, basis="dateien/"):
    rows = []
    for item in items:
        src = item["src"]
        copy_download(seite, src)
        typ = TYP.get(src.suffix.lower(), src.suffix.lstrip(".").upper())
        dl = "" if src.suffix.lower() == ".pdf" else " download"  # PDFs open in the browser
        rows.append(f'<li><a href="{basis}{src.name}"{dl}>{esc(item["titel"])}</a> '
                    f'<span class="typ">{esc(typ)} · {groesse(src.stat().st_size)}</span>'
                    f'<br><span class="dateiname">{src.name}</span>'
                    f'<br><span class="hinweis">{esc(item["text"])}</span></li>')
    return f'<ul class="dateiliste">{"".join(rows)}</ul>'


def vorlagen(a):
    """An article's printouts. Forms ('online' set) offer two ways: the PDF for paper and pen, or an own copy in
    Google Docs to fill in on a phone or PC. Everything else is a plain PDF for reading, printing or cutting out."""
    basis = a["url"] + "dateien/"
    formulare = [d for d in a["dateien"] if d["online"]]
    andere = [d for d in a["dateien"] if not d["online"]]
    if not formulare:
        return "Zum Ausdrucken", file_list(a, andere, basis)
    karten = []
    for d in formulare:
        src = d["src"]
        copy_download(a, src)
        karten.append(
            f'<li class="formular"><strong>{esc(d["titel"])}</strong><span class="hinweis">{esc(d["text"])}</span>'
            f'<span class="zwei-wege">'
            f'<a class="weg" href="{basis}{src.name}"><strong>Auf Papier</strong>'
            f'<span>PDF öffnen, ausdrucken und mit dem Stift ausfüllen</span>'
            f'<span class="typ">PDF · {groesse(src.stat().st_size)}</span></a>'
            f'<a class="weg" href="{esc(d["online"])}"><strong>Am Handy oder PC</strong>'
            f'<span>In Ihrem Google Drive speichern, dort schreiben und für später aufheben</span>'
            f'<span class="typ">Google Docs · Google-Konto nötig</span></a></span></li>')
    lektion = ('<p>Mehr über Google Docs lernen Sie in der <a href="/edv-kurs/google-docs/">Lektion zu Google Docs</a>.</p>'
               if "/edv-kurs/google-docs/" in SEITEN else "")
    html_text = (
        '<h3>Formulare zum Ausfüllen</h3>'
        '<p>Jedes Formular können Sie auf <strong>zwei Wegen</strong> ausfüllen. Wählen Sie einen:</p>'
        f'<ul class="formulare">{"".join(karten)}</ul>'
        '<h3>So geht „Am Handy oder PC“</h3>'
        '<ol class="so-gehts">'
        '<li>Tippen Sie beim Formular auf <strong>Am Handy oder PC</strong>.</li>'
        '<li>Fragt Google nach Ihrem Konto? Melden Sie sich mit Ihrem Google-Konto an.</li>'
        '<li>Google fragt: „Dokument kopieren?“ Tippen Sie auf <strong>Kopie erstellen</strong>.</li>'
        '<li>Jetzt gehört das Formular <strong>Ihnen</strong>. Schreiben Sie hinein – Google speichert alles von selbst.</li>'
        '<li>Später finden Sie es in Google Drive unter <strong>Meine Ablage</strong>. Der Name beginnt mit '
        '„Kopie von …“.</li></ol>'
        '<p>Ihre Kopie sehen nur Sie, solange Sie sie nicht teilen. Die Vorlage selbst bleibt unverändert.</p>'
        + lektion)
    if andere:
        html_text += '<h3>Nur zum Ausdrucken</h3>' + file_list(a, andere, basis)
    return "Vorlagen", html_text


def zip_button(lesson):
    p = lesson["paket"]
    if not p:
        return ""
    zpath = DIST / "edv-kurs" / lesson["slug"] / "dateien" / p["name"]
    zpath.parent.mkdir(parents=True, exist_ok=True)
    with zipfile.ZipFile(zpath, "w") as z:
        for src in p["dateien"]:
            info = zipfile.ZipInfo(src.name, date_time=(2020, 1, 1, 0, 0, 0))  # fixed time: same input, same ZIP
            info.compress_type = zipfile.ZIP_DEFLATED
            info.external_attr = 0o644 << 16
            z.writestr(info, src.read_bytes())
    return (f'<a class="btn" href="dateien/{p["name"]}" download>{esc(p["titel"])} '
            f'<span>ZIP · {groesse(zpath.stat().st_size)}</span></a>')


def build_lessons(lessons):
    for l in lessons:
        ziele = "".join(f"<li>{esc(z)}</li>" for z in l["ziele"])
        ziele = f'<section class="ziele"><h2>Das lernen Sie</h2><ul>{ziele}</ul></section>' if ziele else ""
        downloads = ""
        if l["paket"] and l["dateien"]:
            downloads = (f'<section class="downloads"><h2>Dateien</h2>{zip_button(l)}'
                         f'<details class="einzeln"><summary>Einzelne Dateien ({len(l["dateien"])})</summary>'
                         f'{file_list(l, l["dateien"])}</details></section>')
        elif l["paket"] or l["dateien"]:
            downloads = f'<section class="downloads"><h2>Dateien</h2>{zip_button(l)}{file_list(l, l["dateien"])}</section>'
        lehrkraft = ""
        if l["lehrkraft"]:
            lehrkraft = f'<section class="lehrkraft"><h2>Für Lehrkräfte</h2>{file_list(l, l["lehrkraft"])}</section>'
        nav = nachbarn(l)
        for lehrer in (False, True):
            body = l["body_lehrer"] if lehrer else l["body"]
            teile = (ziele, downloads, lehrkraft, nav)
            if lehrer:  # one folder deeper
                teile = tuple(x.replace('href="dateien/', 'href="../dateien/') for x in teile)
            write_lesson(l, lehrer, body, *teile)
    bilder = CONTENT / "edv-kurs" / "bilder"
    if bilder.is_dir():
        shutil.copytree(bilder, DIST / "edv-kurs" / "bilder")


def zeitplan(body_html):
    """Teacher view: the rows "| 8:30 | … |" of the first timetable in a teacher note, for the "Jetzt" bar."""
    for notiz in re.findall(r'<div class="notiz">(.*?)</div>', body_html, re.S):
        zeilen = re.findall(r'<tr[^>]*>\s*<td[^>]*>\s*(\d{1,2}:\d{2})\s*</td>\s*<td[^>]*>(.*?)</td>', notiz, re.S)
        if len(zeilen) >= 2:
            return [[t, " ".join(re.sub(r"<[^>]+>", "", html.unescape(x)).split())] for t, x in zeilen]
    return []


def jetzt_leiste(plan):
    if not plan:
        return ""
    daten = esc(json.dumps(plan, ensure_ascii=False))
    return (f'<div class="jetzt" data-plan="{daten}"><p class="jetzt-text">Zeitplan wird geladen …</p>'
            '<p class="jetzt-knoepfe"><button type="button" class="jetzt-start" hidden>▶ Start</button>'
            '<button type="button" class="jetzt-timer" data-min="15">⏱ 15 Min.</button>'
            '<button type="button" class="jetzt-timer" data-min="5">5 Min.</button></p></div>')


def write_lesson(l, lehrer, body, ziele, downloads, lehrkraft, nav):
    body, eintraege, n = nummeriere(body)
    quiz = ""
    if l["quiz"]:
        quiz = quiz_section(l["quiz"], n + 1)
        eintraege.append((str(n + 1), "quiz", "Abschlusstest" if l["quiz"].get("mode") == "test" else "Quiz"))
    main = f"""<p class="crumbs">{krumen(l)}</p>
<h1>{esc(l['title'])}</h1>
{f'<p class="untertitel">{esc(l["untertitel"])}</p>' if l['untertitel'] else ''}
<p class="meta">{lesson_meta(l)}</p>
<p class="lead">{esc(l['kurz'])}</p>
{ziele}
{downloads}
<p class="fs-legende" hidden><strong>So sammeln Sie Fortschritt:</strong> Schritte abhaken, Übungen lösen,
Abschnitte mit „Geschafft“ abschließen. Jede Nummer hat einen Ring: Er füllt sich und wird <strong>grün ✓</strong>,
wenn der Abschnitt fertig ist. Alles bleibt nur auf diesem Gerät.
<strong>Fertig oder Hilfe nötig?</strong> Tippen Sie auf die <strong>Ampel</strong> (am Handy unten links, am PC links oben)
und halten Sie das Handy hoch.</p>
<div class="fortschritt" data-lektion="{l['slug']}" hidden>
  {jetzt_leiste(zeitplan(body)) if lehrer else ""}
  <p class="fs-abschnitt"><span class="fs-nr"></span><span class="fs-titel"></span><span class="fs-zahl"></span></p>
  <div class="balken"><span></span></div>
  <p class="zahl"></p>
</div>
{l["sprachwahl"]}
{toc(body, [("quiz", eintraege[-1][0] + " " + eintraege[-1][2])] if l["quiz"] else ())}
{schnellnav(eintraege)}
<article class="inhalt lektion">
{body}
</article>
{quiz}
{passt_dazu(l)}
<p class="zuruecksetzen" hidden><button type="button" class="reset">Fortschritt zurücksetzen</button></p>
{lehrkraft}
{mehr_im_bereich(l)}
{nav}"""
    skripte = ["lektion.js", "quiz.js", "vorlesen.js"] if l["quiz"] else ["lektion.js", "vorlesen.js"]
    if lehrer and 'class="jetzt"' in main:
        skripte = [*skripte, "jetzt.js"]
    if lehrer:
        blatt = ""
        if druck_datei(l).is_file():
            write_druck(l)
            blatt = f'{l["url"]}{LEHRER}/druck/'
        main = lehrer_banner(l["url"], body.count('<div class="notiz">'), blatt) + "\n" + lehrer_links(notizen_anker(main))
        write(f"edv-kurs/{l['slug']}/{LEHRER}/index.html",
              layout(f"Lehrkraft: {l['title']}", "lektionen", main, l["kurz"], skripte, noindex=True, farbe=l["programm"]["farbe"]))
    else:
        for code, daten in l["hilfe"].items():
            write(f"edv-kurs/{l['slug']}/hilfe-{code}.json", daten)
        write(f"edv-kurs/{l['slug']}/index.html", layout(l["title"], "lektionen", main, l["kurz"], skripte, farbe=l["programm"]["farbe"]))


def build_lehrer_index(programm):
    """/teacher/: every page that has a teacher view. Only the start page links to it; the password opens it."""
    def zeile(x):
        n = x["body_lehrer"].count('<div class="notiz">')
        blatt = f' · <a href="{x["url"]}{LEHRER}/druck/">Arbeitsblätter und Lernkontrolle drucken</a>' if druck_datei(x).is_file() else ""
        return (f'<li><a href="{x["url"]}{LEHRER}/">{esc(x["title"])}</a> '
                f'<span class="meta">{anzahl(n, "Notiz", "Notizen") if n else "noch keine Notizen"}{blatt}</span>{angebote_html(x, True)}</li>')
    listen = "".join(f'<h2>{esc(b["titel"])}</h2><ul class="liste">{"".join(map(zeile, seiten_von(b)))}</ul>\n' for b in programm if seiten_von(b))
    main = f"""<p class="lehrer-banner"><strong>Ansicht für die Lehrkraft</strong></p>
<h1>Seiten mit Notizen für die Lehrkraft</h1>
<p>Hierher kommen Sie immer über „Ich bin Lehrkraft“ auf der Startseite. Noch schneller geht es in einer Lektion: Tippen Sie <strong>fünfmal schnell unten auf die dunkle Fußzeile</strong>, neben die Links. Dann
öffnet sich diese Lektion mit Ihren Notizen (lila Kästen) und, wenn es sie gibt, mit den Blättern zum Drucken.</p>
{angebote_legende([x for b in programm for x in seiten_von(b)], True)}
{listen}"""
    write(f"{LEHRER}/index.html", layout("Lehrkraft", "", main, "Notizen für die Lehrkraft.", noindex=True))


def stand_platz(l):
    """Filled by stand.js from the lesson progress in this browser: "Weiter bei Abschnitt n"."""
    return f'<p class="stand" data-stand="{l["slug"]}" data-url="{l["url"]}" hidden></p>'


def nachlesen_aufloesen(lessons):
    """Test questions may name where to read up: "nachlesen": "#id" (same lesson) or "<lesson-slug>#id".
    The build checks the section exists and turns it into a link with the section number and title."""
    nach_slug = {l["slug"]: l for l in lessons}
    for l in lessons:
        for n, q in enumerate((l["quiz"] or {}).get("questions", []), 1):
            ziel = q.get("nachlesen")
            if ziel is None:
                continue
            m = re.fullmatch(r"([a-z0-9-]*)#([a-z0-9-]+)", ziel) if isinstance(ziel, str) else None
            andere = nach_slug.get(m.group(1) or l["slug"]) if m else None
            kapitel = [k for k in (andere or {}).get("kapitel", [])]
            treffer = [i for i, (_, hid) in enumerate(kapitel) if m and hid == m.group(2)]
            if not treffer:
                fail(l["path"].with_suffix(".quiz.json"), f"question {n}: 'nachlesen' must be '#<section id>' or "
                     f"'<lesson slug>#<section id>' of an existing section, not {ziel!r}")
            titel, hid = kapitel[treffer[0]]
            nr = "?" if hid == "hilfe" else str(sum(1 for _, x in kapitel[:treffer[0] + 1] if x != "hilfe"))
            vorne = "" if andere is l else f"Lektion „{andere['title'].split(':')[0]}“, "
            q["nachlesen"] = {"url": f"{andere['url']}#{hid}", "text": f"{vorne}Abschnitt {nr}: {titel}"}


# ---------------------------------------------------------------- start + 404

SUCHFORMULAR = """<form class="startsuche" action="/artikel/" method="get" role="search">
  <input class="search" type="search" name="q" placeholder="Suchen in allen Lektionen …" aria-label="Lektionen durchsuchen">
</form>"""


def build_start(programm):
    seiten = [x for b in programm for x in seiten_von(b)]
    letzter = max((x["datum"] for x in seiten), default="")
    neu = [x for x in newest_first(seiten) if x["datum"] == letzter]  # everything added on the latest day
    neue = "".join(f'<li{stil(x)}><a href="{x["url"]}">{esc(x["title"])}</a>{bereich_badge(x)}</li>' for x in neu)
    # stand.js shows the lessons that were started on this device, and the section only if there is one
    weiter = "".join(f'<li{stil(x)} hidden><a href="{x["url"]}">{esc(x["title"])}</a>{stand_platz(x)}</li>' for x in seiten if x["fortschritt"])
    kacheln = "".join(f'<a class="bereich" href="/programm/#{b["id"]}" style="--t:{b["farbe"]}"><span class="icon">{SYMBOLE[b["symbol"]]}</span>'
                      f'<strong>{esc(b["titel"])}</strong><span>{esc(b["kurz"])}</span><small>{lektionen_zahl(b)}</small></a>' for b in programm)
    main = f"""<section class="hero">
<h1>{BRAND}</h1>
<p class="lead">Arbeit, Alltag und Computer in Deutschland: einfach erklärt, mit Übungen und Spielen.</p>
{SUCHFORMULAR}
<p class="lehrer-tuer"><a href="/{LEHRER}/" rel="nofollow">Ich bin Lehrkraft</a></p>
</section>
<section id="weiter" hidden>
<h2>Weitermachen</h2>
<ul class="liste">{weiter}</ul>
</section>
<h2>Was möchten Sie lernen?</h2>
<div class="bereiche">{kacheln}</div>
<p><a href="/programm/">Alle Lektionen ansehen</a></p>
<h2>{"Neue Lektion" if len(neu) == 1 else "Neue Lektionen"}</h2>
<ul class="liste">{neue}</ul>
<p class="aufwaermen-link"><a class="btn" href="/aufwaermen/">Aufwärmen <span>5 Fragen aus allen Lektionen</span></a></p>"""
    write("index.html", layout(BRAND, "start", main, "Arbeit, Alltag und Computer in Deutschland: einfach erklärt.", ["stand.js"]))
    write("404.html", layout("Seite nicht gefunden", "", f"""<h1>Seite nicht gefunden</h1>
<p class="lead">Diese Seite gibt es nicht. Vielleicht finden Sie sie mit der Suche:</p>
{SUCHFORMULAR}
<p><a href="/">Start</a> · <a href="/programm/">Alle Lektionen</a></p>"""))


# ---------------------------------------------------------------- final check of the built site

class Links(HTMLParser):
    def __init__(self):
        super().__init__()
        self.ids, self.doppelt, self.links = set(), set(), []

    def handle_starttag(self, tag, attrs):
        attrs = dict(attrs)
        if attrs.get("id"):
            (self.doppelt if attrs["id"] in self.ids else self.ids).add(attrs["id"])
        for key in ("href", "src", "action"):
            if attrs.get(key):
                self.links.append(attrs[key])


def check_links():
    pages = {}
    for f in DIST.rglob("*.html"):
        parser = Links()
        parser.feed(f.read_text(encoding="utf-8"))
        pages[f] = parser
    errors = []
    for f, parser in pages.items():
        here = "/" + f.relative_to(DIST).as_posix()
        errors += [f"{here}: the id #{x} is used twice, also by the page itself: choose another one" for x in sorted(parser.doppelt)]
        for link in parser.links:
            u = urlsplit(link)
            if u.scheme in ("http", "https", "mailto", "tel"):
                continue
            if u.scheme or u.netloc:
                errors.append(f"{here}: link type not allowed: {link}")
                continue
            target = f
            if u.path:
                path = unquote(u.path)
                if not path.startswith("/"):
                    path = posixpath.join(posixpath.dirname(here), path)
                folder = path.endswith("/")
                target = DIST / posixpath.normpath(path).lstrip("/")
                if folder or target.is_dir():
                    target = target / "index.html"
            if not target.is_file():
                errors.append(f"{here}: broken link {link}")
            elif u.fragment and target in pages and unquote(u.fragment) not in pages[target].ids:
                errors.append(f"{here}: no anchor #{u.fragment} for link {link}")
    if errors:
        raise SystemExit("ERROR in the built site (fix the Markdown file of that page):\n  " + "\n  ".join(errors))


def check_public_no_notiz():
    """Fail if a teacher note leaked onto a normal page (only /…/teacher/ may have class=\"notiz\")."""
    leaks = [f"/{f.relative_to(DIST).as_posix()}"
             for f in DIST.rglob("*.html")
             if LEHRER not in f.relative_to(DIST).parts and re.search(r'class="notiz"|id="dr-vorrat"', f.read_text(encoding="utf-8"))]
    if leaks:
        raise SystemExit("ERROR: teacher note on a public page:\n  " + "\n  ".join(leaks))


def main():
    if DIST.exists():
        shutil.rmtree(DIST)
    shutil.copytree(SITE / "assets", DIST / "assets", ignore=shutil.ignore_patterns("*.test.js"))
    for f in (SITE / "assets").iterdir():
        ASSET_VERSION[f.name] = hashlib.sha256(f.read_bytes()).hexdigest()[:8]
    global BETREIBER, TOR
    TOR = load_tor()
    BETREIBER = load_betreiber()
    themen = load_themen()
    vorleser = Vorleser()
    articles = load_articles(themen, vorleser)
    lessons = load_lessons(vorleser)
    nachlesen_aufloesen(lessons)
    SEITEN.update(x["url"] for x in articles + lessons)
    for x in lessons + articles:
        pruefe_standard(x)
    programm = load_programm(lessons + articles)
    link_passt_dazu([x for b in programm for x in seiten_von(b)])
    build_article_pages(articles)
    build_suche(lessons + articles, programm)
    build_topic_pages(articles, themen)
    build_lessons(lessons)
    build_lehrer_index(programm)
    build_programm(programm)
    build_start(programm)
    build_hinweis()
    build_aufwaermen(articles)
    build_rechtliches(BETREIBER)
    vorleser.copy_to_dist()
    check_links()
    check_public_no_notiz()
    audio = f"{len(vorleser.files)} audio file(s)" if vorleser.voice else "no audio (PIPER_MODEL not set: browser voice only)"
    print(f"built {len(articles)} article(s), {len(lessons)} lesson(s), {audio} into {DIST}; all links checked")
    print(standard_stand(programm))


if __name__ == "__main__":
    main()
