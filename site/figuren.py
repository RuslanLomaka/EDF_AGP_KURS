#!/usr/bin/env python3
"""The people in the drawings (content/*/bilder/*.svg), all in one style.

    python3 site/figuren.py          # draws the people in all SVG files again

An SVG file says where somebody stands and what they look like; everything between the two marks is written by this script:
    <g data-figur='{"art": "kopf", "x": 100, "y": 90, "g": 50, "frisur": "bob"}'></g><!--/figur-->
art: "stehen" (x, y = between the feet, h = height, arme: haengen or verschraenkt), "gehen" (to the right, with a suitcase: koffer),
"kopf" (portrait; x, y = middle of the lower edge, g = width). Looks: haut, haar, frisur (FRISUREN), pulli, hose, mund (MUENDER), blick
(-1 left, 0 to the reader, 1 right), bart, brille, helm …
"""
import json
import re
from pathlib import Path

HAUT = {"hell": "#f3cfae", "mittel": "#dba678", "braun": "#a96f47", "dunkel": "#7a4a2e"}
FRISUREN = ("kurz", "seite", "bob", "lang", "locken", "dutt", "kopftuch", "glatze", "muetze", "kind")
MUENDER = ("laecheln", "lachen", "ernst", "schief", "traurig")
DUNKEL = "#1d232b"


def ton(farbe, f):
    """A darker (f < 1) or lighter (f > 1) shade."""
    teile = [int(farbe[i:i + 2], 16) for i in (1, 3, 5)]
    return "#" + "".join(f"{round(c * f if f <= 1 else c + (255 - c) * (f - 1)):02x}" for c in teile)


def z(x):
    return f"{x:.2f}".rstrip("0").rstrip(".")


def pfad(d, fuell="none", strich=None, breite=0, mehr=""):
    s = f' stroke="{strich}" stroke-width="{z(breite)}" stroke-linecap="round" stroke-linejoin="round"' if strich else ""
    return f'<path d="{d}" fill="{fuell}"{s}{mehr}/>'


def ell(x, y, rx, ry, f, mehr=""):
    return f'<ellipse cx="{z(x)}" cy="{z(y)}" rx="{z(rx)}" ry="{z(ry)}" fill="{f}"{mehr}/>'


def gesicht(a):
    """Head with hair; the middle of the face is 0, 0, the head is 42 wide and 52 high."""
    haut, haar, frisur = HAUT.get(a.get("haut", "hell"), a.get("haut")), a.get("haar", "#4a3326"), a.get("frisur", "kurz")
    schatten, blick, mund, pulli = ton(haut, 0.86), a.get("blick", 0), a.get("mund", "laecheln"), a.get("tuch", "#7c3aed")
    hinten, vorn = "", ""
    if frisur == "lang":
        hinten = pfad("M-25 -4 C-28 -36 28 -36 25 -4 L28 34 Q14 40 0 38 Q-14 40 -28 34 Z", haar)
    elif frisur == "bob":
        hinten = pfad("M-25 -4 C-28 -36 28 -36 25 -4 L26 17 Q22 23 15 21 L-15 21 Q-22 23 -26 17 Z", haar)
    elif frisur == "dutt":
        hinten = f'<circle cx="0" cy="-33" r="10" fill="{haar}"/>'
    elif frisur == "locken":
        hinten = "".join(f'<circle cx="{x}" cy="{y}" r="{r}" fill="{haar}"/>' for x, y, r in
                         ((-20, -6, 9), (-21, -17, 10), (-13, -27, 10), (0, -31, 10), (13, -27, 10), (21, -17, 10), (20, -6, 9)))
    elif frisur == "kopftuch":
        hinten = pfad("M-27 0 C-30 -38 30 -38 27 0 C29 20 24 34 0 40 C-24 34 -29 20 -27 0 Z", pulli)
    ohren = "" if frisur in ("kopftuch", "lang", "bob") else ell(-21, 2, 4, 6, haut) + ell(21, 2, 4, 6, haut) + ell(-21.5, 2.5, 1.8, 3.4, schatten) + ell(21.5, 2.5, 1.8, 3.4, schatten)
    kopf = pfad("M-21 -4 C-21 -31 21 -31 21 -4 C21 14 12 26 0 26 C-12 26 -21 14 -21 -4 Z", haut)
    if a.get("bart"):
        vorn += pfad("M-21 -2 C-20 16 -12 28 0 28 C12 28 20 16 21 -2 C17 8 12 8 7 7 Q0 4 -7 7 C-12 8 -17 8 -21 -2 Z", haar)
    if frisur in ("kurz", "kind"):
        vorn += pfad("M-22.5 0 C-25 -20 -17 -31 1 -31 C18 -31 25 -19 22.5 0 C20 -5 19 -9 17.5 -13 C9 -11 -6 -12 -13 -18 C-17 -14 -20 -8 -22.5 0 Z", haar)
    elif frisur == "seite":
        vorn += pfad("M-22.5 0 C-26 -22 -14 -33 4 -32 C20 -31 25 -17 22.5 0 C20.5 -5 20 -8 18.5 -12 C8 -12 0 -15 -6 -21 C-9 -14 -19 -10 -22.5 0 Z", haar)
    elif frisur in ("bob", "lang", "dutt"):
        vorn += pfad("M-23.5 3 C-27 -21 -16 -31.5 0 -31.5 C16 -31.5 27 -21 23.5 3 C21 -7 16 -14 5 -20 C-3 -12 -18 -10 -23.5 3 Z", haar)
    elif frisur == "locken":
        vorn += "".join(f'<circle cx="{x}" cy="{y}" r="7.5" fill="{haar}"/>' for x, y in ((-14, -18), (-4, -22), (7, -21), (15, -16)))
    elif frisur == "kopftuch":
        vorn += pfad("M-21 -2 C-21 -30 21 -30 21 -2 C21 -19 12 -24 0 -24 C-12 -24 -21 -19 -21 -2 Z", ton(pulli, 0.8))
    elif frisur == "glatze":
        vorn += pfad("M-22 1 C-24 -8 -22 -12 -20 -14 C-20 -8 -20 -4 -22 1 Z M22 1 C24 -8 22 -12 20 -14 C20 -8 20 -4 22 1 Z", haar)
    elif frisur == "muetze":
        vorn += pfad("M-24 -9 C-25 -36 25 -36 24 -9 Z", haar) + f'<rect x="-26" y="-15" width="52" height="9" rx="4.5" fill="{ton(haar, 1.25)}"/>'
    lippe = "#8a3b2e" if a.get("haut", "hell") in ("hell", "mittel") else ton(haut, 0.45)
    dx, auge = blick * 1.7, ""
    for x in (-8.5, 8.5):
        x += blick * 1.6
        auge += ell(x, 0, 4.1, 3.4, "#ffffff") + f'<circle cx="{z(x + dx)}" cy="0.2" r="2.3" fill="{DUNKEL}"/>'
    if a.get("maske"):
        auge = f'<rect x="-22" y="-6" width="44" height="12" rx="5" fill="{DUNKEL}"/>' + auge
    b = {"ernst": (-7, -8), "schief": (-6.5, -9), "traurig": (-8, -10)}.get(mund, (-9, -8.5))  # brows: outer and inner end
    if mund == "traurig":
        brauen = "M-13 -7 L-5 -10 M13 -7 L5 -10"
    elif mund in ("ernst", "schief"):
        brauen = "M-13 -9.5 L-5 -7 M13 -9.5 L5 -7"
    else:
        brauen = "M-13 -8 Q-9 -10.5 -5 -8.5 M13 -8 Q9 -10.5 5 -8.5"
    zuege = f'<g transform="translate({z(blick * 1.6)} 0)">' + pfad(brauen, "none", ton(haar if frisur not in ("kopftuch", "muetze") else "#4a3326", 0.8), 1.9)
    zuege += pfad("M0 3 Q2.6 7.5 -0.8 8.2", "none", ton(haut, 0.72), 1.5)
    zuege += {"laecheln": pfad("M-7 13 Q0 19 7 13", "none", lippe, 2.1), "lachen": pfad("M-8 12 Q0 14 8 12 Q6 21 0 21 Q-6 21 -8 12 Z", "#7c2d22") + pfad("M-6.4 13 Q0 14.6 6.4 13 L5.6 15.4 Q0 16.6 -5.6 15.4 Z", "#ffffff"),
              "ernst": pfad("M-6 15 L6 15", "none", lippe, 2.1), "schief": pfad("M-5 16 Q1 14 6 14.5", "none", lippe, 2.1),
              "traurig": pfad("M-6 17.5 Q0 12.5 6 17.5", "none", lippe, 2.1)}[mund] + "</g>"
    brille = ""
    if a.get("brille"):
        brille = "".join(f'<circle cx="{x}" cy="0" r="6.8" fill="none" stroke="{DUNKEL}" stroke-width="1.6"/>' for x in (-8.7, 8.7)) + pfad("M-2 -1 Q0 -2.4 2 -1 M-15.4 -1 L-21 -2.5 M15.4 -1 L21 -2.5", "none", DUNKEL, 1.6)
    wangen = ell(-13, 9, 3.6, 2.4, "#e0644f", ' opacity="0.22"') + ell(13, 9, 3.6, 2.4, "#e0644f", ' opacity="0.22"') if mund in ("laecheln", "lachen") else ""
    return hinten, ohren + kopf + wangen + vorn + auge + brille + zuege


def kopf(a):
    """Head and shoulders, 100 wide and 110 high before scaling."""
    f, haut = a["g"] / 100, HAUT.get(a.get("haut", "hell"), a.get("haut"))
    pulli = a.get("pulli", "#1f4e79")
    hinten, vorn = gesicht(a)
    leib = pfad("M-48 0 C-48 -24 -36 -33 -13 -37 L13 -37 C36 -33 48 -24 48 0 Z", pulli) + pfad("M-14 -37.5 Q0 -20 14 -37.5 L9 -40 L-9 -40 Z", ton(pulli, 0.78))
    hals = pfad("M-9.5 -50 L9.5 -50 L9.5 -37 Q0 -25 -9.5 -37 Z", ton(haut, 0.86))
    klein = 1.18 if a.get("frisur") == "kind" else 1
    kopf_ = lambda s: f'<g transform="translate(0 -68) scale({z(1.22 * klein)})">{s}</g>' if s else ""
    return f'<g transform="translate({z(a["x"])} {z(a["y"])}) scale({z(f)})">' + kopf_(hinten) + leib + hals + (kopf_tuch(a) if a.get("frisur") == "kopftuch" else "") + kopf_(vorn) + "</g>"


def kopf_tuch(a):
    return pfad("M-22 -46 Q0 -14 22 -46 Q24 -30 14 -24 Q0 -17 -14 -24 Q-24 -30 -22 -46 Z", ton(a.get("tuch", "#7c3aed"), 0.88))


def schuh(x, d):
    """A shoe under the leg at x; d: -1 points left, 1 right."""
    return pfad(f"M{x - 8 * d} -15 L{x + 8 * d} -15 Q{x + 9 * d} -10 {x + 17 * d} -7.5 Q{x + 21 * d} -5.5 {x + 20.5 * d} -2.5 L{x - 9 * d} -2.5 Z", "#3b2a20") + \
        f'<rect x="{min(x - 9.5 * d, x + 21 * d)}" y="-3" width="30.5" height="3" rx="1.3" fill="{DUNKEL}"/>'


def hand(d, haut):
    """A relaxed hand at the end of a hanging arm; d: -1 on the left side of the picture, 1 on the right."""
    x = lambda v: z(v * d)
    s = pfad(f"M{x(41)} -124 C{x(39)} -118 {x(38)} -112 {x(39.5)} -106 C{x(40.5)} -100 {x(43)} -96.5 {x(47)} -96 C{x(52)} -96 {x(54.5)} -101 {x(55)} -108 C{x(55.3)} -114 {x(54.5)} -119 {x(53)} -124 Z", haut)
    s += pfad(f"M{x(41.5)} -119 C{x(37)} -115 {x(35.5)} -110 {x(36.5)} -106 C{x(37)} -103.5 {x(39.5)} -104 {x(40)} -106.5 L{x(43)} -112 Z", haut)
    return s + pfad(f"M{x(44)} -103 L{x(44.5)} -98.5 M{x(48.3)} -103.5 L{x(48.3)} -98.5", "none", ton(haut, 0.8), 0.9)


def stehen(a):
    """A whole person from the front, 280 high before scaling, feet at 0. Body, shoulders and sleeves are one outline; only folds are lines."""
    f, haut = a["h"] / 280, HAUT.get(a.get("haut", "hell"), a.get("haut"))
    pulli, hose = a.get("pulli", "#1f4e79"), a.get("hose", "#33405a")
    falte, schatten = ton(pulli, 0.7), ton(pulli, 0.88)
    hinten, vorn = gesicht(a)
    kopf_ = lambda s: f'<g transform="translate(0 -245) scale(1.08)">{s}</g>' if s else ""
    beine = pfad("M-28 -126 L28 -126 C30 -100 27 -60 25.5 -12 L8 -12 C8 -45 5 -70 2 -96 Q0 -99 -2 -96 C-5 -70 -8 -45 -8 -12 L-25.5 -12 C-27 -60 -30 -100 -28 -126 Z", hose)
    beine += pfad("M0 -118 L0 -98", "none", ton(hose, 0.7), 1.4) + pfad("M8 -13.5 L25.4 -13.5 M-8 -13.5 L-25.4 -13.5", "none", ton(hose, 0.75), 2)
    hals = pfad("M-10 -228 L10 -228 L10.5 -212 Q0 -196 -10.5 -212 Z", ton(haut, 0.86))
    schulter = "M-13.5 -211.5 Q0 -199 13.5 -211.5 C24 -208 33 -206.5 38.5 -200 "
    if a.get("arme") == "verschraenkt":
        leib = pfad(schulter + "C45 -190 51 -164 51.5 -149 C51.5 -139 45 -133.5 36 -133 L30 -133 L29 -118 Q0 -112.5 -29 -118 L-30 -133 L-36 -133 "
                    "C-45 -133.5 -51.5 -139 -51.5 -149 C-51 -164 -45 -190 -38.5 -200 C-33 -206.5 -24 -208 -13.5 -211.5 Z", pulli)
        # the forearm behind: from the elbow on the right up under the other arm
        arme = pfad("M10 -140 C-4 -144 -18 -151 -30 -158 L-29 -174 C-12 -163 4 -157 22 -153 Z", schatten) + pfad("M-29 -174 C-8 -161 10 -155 24 -152.5", "none", falte, 1.6)
        arme += pfad("M-28 -188 C-28.5 -180 -29 -172 -31.5 -159 M28 -188 C28.5 -181 29.5 -175 31 -168", "none", falte, 1.6)  # folds between arm and chest
        # the forearm in front, wide at the elbow, narrow at the wrist
        arme += pfad("M-51.3 -151 C-50 -156 -44 -157 -36 -156 C-14 -155 8 -162 25 -173 L33 -159 C16 -145 -8 -134 -34 -132.6 C-45 -132.5 -52 -139 -51.3 -151 Z", pulli)
        arme += pfad("M-41 -156.3 C-14 -154.5 8 -162 25 -173 M33 -159 C16 -145 -8 -134 -34 -132.8", "none", falte, 1.6)
        arme += pfad("M-46 -146 C-42 -149 -38 -150 -34 -149.6", "none", falte, 1.3)
        # the hand lies on the upper arm
        arme += pfad("M24.5 -172.5 C28 -177 31 -181 35 -183 C38 -184 39.5 -181.5 37.5 -179 L35.5 -175.5 L44.5 -178.5 C48.5 -179.5 49.8 -175.5 46.5 -174 C50 -173.8 50.4 -169.8 47 -169 "
                     "C50 -168.4 49.8 -164.6 46.5 -164.2 C48.6 -162.8 47.6 -159.8 44.5 -159.8 C40 -159 36.5 -157.6 32.6 -158.6 Z", haut)
        arme += pfad("M38.5 -172.6 L46 -174 M38.8 -168.2 L46.6 -169 M38.8 -163.8 L46 -164.2", "none", ton(haut, 0.76), 1) + pfad("M24.5 -173.5 L33.3 -158.3", "none", falte, 2.6)
        hinter = ""
    else:
        leib = pfad(schulter + "C46 -188 53 -152 54.5 -122 Q47 -119 39.5 -122 C38 -142 34 -160 30.5 -172 C30 -152 29 -135 29 -118 Q0 -112.5 -29 -118 "
                    "C-29 -135 -30 -152 -30.5 -172 C-34 -160 -38 -142 -39.5 -122 Q-47 -119 -54.5 -122 C-53 -152 -46 -188 -38.5 -200 C-33 -206.5 -24 -208 -13.5 -211.5 Z", pulli)
        arme = pfad("M-28 -188 Q-29 -180 -30.5 -172 M28 -188 Q29 -180 30.5 -172", "none", falte, 1.6)
        arme += pfad("M-54.2 -126 Q-47 -123 -39.7 -126 M54.2 -126 Q47 -123 39.7 -126", "none", falte, 1.6)
        hinter = hand(-1, haut) + hand(1, haut)
    leib += pfad("M-29 -122.5 Q0 -117 29 -122.5", "none", falte, 1.6)
    kragen = pfad("M-13.5 -211.5 Q0 -199 13.5 -211.5", "none", falte, 3.2)
    return (f'<g transform="translate({z(a["x"])} {z(a["y"])}) scale({z(f)})">' + ell(0, -1, 46, 4.5, "#000000", ' opacity="0.10"') + kopf_(hinten) + schuh(-16, -1) + schuh(16, 1)
            + beine + hinter + hals + leib + arme + kragen + (kopf_tuch_gross(a) if a.get("frisur") == "kopftuch" else "") + kopf_(vorn) + "</g>")


def kopf_tuch_gross(a):
    return f'<g transform="translate(0 -174) scale(0.9)">{kopf_tuch(a)}</g>'


def gehen(a):
    """A person walking to the right, seen from the side, 280 high before scaling."""
    f, haut = a["h"] / 280, HAUT.get(a.get("haut", "hell"), a.get("haut"))
    pulli, hose, haar = a.get("pulli", "#c2410c"), a.get("hose", "#33405a"), a.get("haar", "#3a2418")
    falte = ton(pulli, 0.7)
    fuss = lambda x, y, w: f'<g transform="translate({x} {y}) rotate({w})">' + pfad("M-9 -11 L8 -11 Q12 -4 24 -1.5 Q29 0 28 4 L-10 4 Z", "#3b2a20") + f'<rect x="-10.5" y="3.4" width="39" height="3" rx="1.3" fill="{DUNKEL}"/></g>'
    # far arm and far leg are darker, so the picture has depth
    s = pfad("M6 -200 C18 -190 34 -166 47 -146 C50 -140 41 -133 36 -138 C24 -152 10 -170 2 -184 Z", ton(pulli, 0.78)) + pfad("M46 -147 C54 -146 58 -138 55 -131 C52 -125 44 -126 41 -131 L36.5 -137.5 Z", ton(haut, 0.88))
    s += fuss(-52, -16, 38) + pfad("M-16 -118 L14 -118 C10 -88 2 -72 -10 -56 C-20 -42 -32 -30 -43 -16 L-57 -26 C-48 -42 -38 -56 -30 -70 C-24 -84 -20 -100 -16 -118 Z", ton(hose, 0.76))
    s += fuss(46, -8, -12) + pfad("M-20 -118 L24 -118 C32 -98 37 -80 40 -66 C46 -48 51 -32 54 -17 L36 -12 C28 -30 20 -46 14 -62 C6 -78 -12 -96 -20 -118 Z", hose)
    s += pfad("M-9 -211 Q2 -204 13 -211 C22 -206 27 -194 27 -176 C27 -154 25 -132 24 -114 Q2 -108 -21 -114 C-24 -140 -25 -168 -21 -190 C-19 -202 -15 -208 -9 -211 Z", pulli) + pfad("M-21 -119 Q2 -113 24.4 -119", "none", falte, 1.8)
    if a.get("koffer"):
        k = a["koffer"]
        s += pfad("M-58 -104 L-58 -114 Q-58 -119 -53 -119 L-35 -119 Q-30 -119 -30 -114 L-30 -104", "none", ton(k, 0.6), 5)
        s += f'<rect x="-83" y="-105" width="78" height="60" rx="8" fill="{k}" stroke="{ton(k, 0.65)}" stroke-width="3.5"/>' + pfad("M-68 -104 L-68 -46 M-20 -104 L-20 -46", "none", ton(k, 0.65), 4)
    s += pfad("M-50 -131 L-36 -126 C-34 -121 -35 -115 -39 -112.5 C-44 -110.5 -52 -113 -53 -119 C-54 -124 -53 -128 -50 -131 Z", haut) + pfad("M-46 -118 L-46 -113 M-42 -118 L-41.6 -113", "none", ton(haut, 0.8), 1)
    s += pfad("M-6 -207 C6 -206 10 -194 4 -184 C-6 -166 -22 -146 -34.5 -123.5 L-52 -130.5 C-46 -152 -36 -176 -24 -194 C-19 -202 -13 -207 -6 -207 Z", pulli)
    s += pfad("M5.5 -188 C-4 -168 -22 -146 -34.5 -123.5 M-21 -192 C-26 -180 -30 -172 -34 -161", "none", falte, 1.6) + pfad("M-51 -134.5 L-37 -128.5", "none", falte, 1.6)
    s += pfad("M-9 -228 L13 -228 L13 -211 Q2 -203 -9 -211 Z", ton(haut, 0.86)) + pfad("M-9 -211 Q2 -203.5 13 -211", "none", falte, 3)
    s += pfad("M-20 -248 C-20 -276 24 -278 26 -250 Q26 -245 31 -238 Q31 -235 26 -235 Q26 -222 14 -220 C-6 -218 -20 -228 -20 -248 Z", haut)
    s += pfad("M-23 -238 C-32 -270 -10 -286 10 -282 C24 -280 30 -270 27 -260 C16 -264 8 -262 4 -258 Q6 -250 0 -246 L-6 -246 Q-8 -238 -14 -228 Q-21 -230 -23 -238 Z", haar)
    s += ell(-3, -244, 4.5, 6, ton(haut, 0.92)) + f'<circle cx="17" cy="-248" r="2.8" fill="{DUNKEL}"/>' + pfad("M14 -229 Q19 -226 24 -230", "none", "#8a3b2e", 2.4) + pfad("M12 -255 L21 -256", "none", ton(haar, 0.8), 2.4)
    return f'<g transform="translate({z(a["x"])} {z(a["y"])}) scale({z(f)})">{s}</g>'


ARTEN = {"stehen": stehen, "gehen": gehen, "kopf": kopf}
STELLE = re.compile(r"<g data-figur='([^']+)'>.*?</g><!--/figur-->", re.S)


def zeichne(text):
    def neu(m):
        a = json.loads(m[1])
        return f"<g data-figur='{m[1]}'>{ARTEN[a['art']](a)}</g><!--/figur-->"
    return STELLE.sub(neu, text)


if __name__ == "__main__":
    for f in sorted((Path(__file__).resolve().parent / "content").glob("*/bilder/*.svg")):
        alt = f.read_text(encoding="utf-8")
        neu = zeichne(alt)
        if neu != alt:
            f.write_text(neu, encoding="utf-8")
            print("drawn:", f.name)
