#!/usr/bin/env python3
"""Checks drafts of worksheets and tests in seconds, without a build: site/tests/druck_entwurf.py <slug>.druck.yaml …
The file may lie anywhere. Prints which word answers stand in other questions (a few are fine, many cannot be mixed)."""
import itertools
import re
import sys
from pathlib import Path

import yaml

SITE = Path(__file__).resolve().parents[1]
sys.path.insert(0, str(SITE))
import druck  # noqa: E402


def hinweise(test):
    for a, b in itertools.product(range(5), range(5)):
        f = test["wort"][a][b]
        worte = [w.lower() for w in [f[1], *f[2].split(", ")] if len(w) > 3 and not w[0].isdigit()]
        stellen = [f"{art} {i + 1}.{k + 1}" for art, plaetze in test.items() for i, p in enumerate(plaetze) for k, g in enumerate(p)
                   if (art, i) != ("wort", a) and any(w in " ".join(g[:4] if art == "abc" else g[:1]).lower() for w in worte)]
        if stellen:
            yield f"{f[1]!r} stands in {', '.join(stellen)}"


def pruefe(datei):
    slug = datei.name.split(".")[0]
    ordner = next(o for o in ("artikel", "edv-kurs") if (SITE / "content" / o / f"{slug}.md").is_file())
    lektion, spiel = ((SITE / "content" / ordner / f"{slug}{e}").read_text(encoding="utf-8") for e in (".md", ".abenteuer.yaml"))
    d = druck.lese(datei)
    aus = list(hinweise(d["test"]))
    spiel = re.sub(r"\s+", " ", spiel).lower()
    aus += [f"MISTAKE: {w} does not appear in the game" for w in d["blatt"]["woerter"] if w.lower() not in spiel]
    teile = {m[1]: re.sub(r"\]\{[^}]*\}|[\[\]*]", "", m[0]).lower() for m in re.finditer(r"^## [^\n]*\{#([\w-]+)[^}]*\}.*?(?=^## |\Z)", lektion, re.M | re.S)}
    aus += [f"MISTAKE: {w} does not stand in #{hid}" for _, hid, w in d["blatt"]["suche"] if w.lower() not in teile.get(hid, "")]
    personen = {p["id"] for p in yaml.safe_load((SITE / "content" / ordner / f"{slug}.abenteuer.yaml").read_text(encoding="utf-8"))["personen"]}
    b = d["blatt"]
    aus += [f"MISTAKE: nobody in the game is called {p}" for p in {b["rechnen"]["beispiel"]["person"], *(x["person"] for k in ("rechnen", "wahl") for x in b[k]["plaetze"])} - personen]
    for teil in (lambda: [druck.raetsel(d, n, t) for n, t in enumerate(druck.tests(d))], lambda: druck.blaetter(d)):
        try:
            teil()
        except druck.Fehler as f:
            aus.append(f"MISTAKE: {f}")
    return aus


if __name__ == "__main__":
    schlecht = False
    for name in sys.argv[1:]:
        try:
            aus = pruefe(Path(name))
        except (druck.Fehler, KeyError, TypeError, ValueError, yaml.YAMLError) as f:
            aus = [f"MISTAKE: {type(f).__name__}: {f}"]
        schlecht |= any(x.startswith("MISTAKE") for x in aus)
        print(name, *aus, "ok" if not any(x.startswith("MISTAKE") for x in aus) else "", sep="\n  ")
    sys.exit(schlecht)
