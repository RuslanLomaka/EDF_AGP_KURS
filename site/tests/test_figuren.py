#!/usr/bin/env python3
"""The people in the drawings must be the ones that site/figuren.py draws, and every option must work."""
import sys
import unittest
import xml.etree.ElementTree as ET
from pathlib import Path

SITE = Path(__file__).resolve().parents[1]
sys.path.insert(0, str(SITE))
import figuren  # noqa: E402


class Figuren(unittest.TestCase):
    def test_drawings_are_up_to_date(self):
        for f in (SITE / "content").glob("*/bilder/*.svg"):
            text = f.read_text(encoding="utf-8")
            self.assertEqual(text.count("data-figur="), len(figuren.STELLE.findall(text)), f"{f.name}: a person without its end mark")
            self.assertEqual(figuren.zeichne(text), text, f"{f.name}: run python3 site/figuren.py")
            ET.fromstring(text)

    def test_every_look(self):
        for art in figuren.ARTEN:
            for frisur in figuren.FRISUREN:
                for mund in figuren.MUENDER:
                    ET.fromstring(figuren.ARTEN[art]({"x": 1, "y": 1, "h": 100, "g": 50, "frisur": frisur, "mund": mund, "bart": 1, "brille": 1}))


if __name__ == "__main__":
    unittest.main()
