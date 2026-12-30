"""A lesson and what it consists of. build.py fills it from the Markdown file; everything that asks "does this lesson have …?" asks here.

    Lektion            what every lesson has: text, quiz, game, help languages, worksheets, pictures in the lists
      Artikel          a text to read        (content/artikel/)
      Schrittlektion   steps to tick off     (content/edv-kurs/)
A lesson is also a dict, so that the templates in build.py can write x["title"].
"""
import html
import re

esc = html.escape

# Small pictures in the lists: what a lesson offers. id: (name, drawing); the text on hover comes from angebote().
ANGEBOTE = {
    "spiel": ("Spiel", '<rect x="2" y="7" width="20" height="11" rx="5"/><path d="M7 10.5v4M5 12.5h4M15.5 14h.01M18 11.5h.01"/>'),
    "quiz": ("Quiz", '<circle cx="12" cy="12" r="9"/><path d="M9.6 9.6a2.5 2.5 0 1 1 3.5 2.3c-.8.4-1.1.9-1.1 1.7M12 16.8h.01"/>'),
    "sprachen": ("Hilfe in Ihrer Sprache", '<circle cx="12" cy="12" r="9"/><path d="M3 12h18M12 3c2.6 2.6 3.8 5.6 3.8 9s-1.2 6.4-3.8 9c-2.6-2.6-3.8-5.6-3.8-9S9.400 5.600 12 3z"/>'),
    "englisch": ("Englisch", '<rect x="2" y="5" width="20" height="14" rx="3"/><path d="M10 9H6v6h4M6 12h3.200M13.500 15V9l4.500 6V9"/>'),
    "dateien": ("Dateien zum Herunterladen", '<path d="M3 18V6a1.500 1.500 0 0 1 1.500-1.500H9l2 2.500h8.500A1.500 1.500 0 0 1 21 8.500V18a1.500 1.500 0 0 1-1.500 1.500h-15A1.500 1.500 0 0 1 3 18zM12 10v6M9.500 13.700 12 16.200l2.500-2.500"/>'),
    "blatt": ("Arbeitsblätter zum Drucken", '<path d="M18 11V4.500A1.500 1.500 0 0 0 16.500 3h-11A1.500 1.500 0 0 0 4 4.500v15A1.500 1.500 0 0 0 5.500 21H10M7 8l1.300 1.300L10.500 7M13 8h2M7 14l1.300 1.300 2.200-2.300M13.500 21l.6-2.700 5.400-5.400a1.300 1.300 0 0 1 2 2l-5.400 5.400z"/>'),
}


class Lektion(dict):
    @property
    def hat_spiel(self):
        return 'class="abenteuer"' in self["body"]

    @property
    def fragen(self):
        """Number of questions in the quiz."""
        return len(self["quiz"]["questions"]) if self["quiz"] else 0

    @property
    def druck_datei(self):
        """The file with the worksheet and the test (it may not exist)."""
        return self["path"].with_name(f'{self["slug"]}.druck.yaml')

    @property
    def hat_druck(self):
        return self.druck_datei.is_file()

    def dauer(self):
        raise NotImplementedError

    def merkmale(self):
        """The small line under a title in the list: what to expect."""
        teil = f"Teil {self['teil']} von {len(self['serie_teile'])}" if self["serie"] else ""
        return " · ".join(esc(t) for t in (teil, self.dauer()) if t)

    def aktivitaeten(self):
        """The different kinds of activities in the text."""
        body = self["body"]
        return set(re.findall(r'class="uebung"[^>]*?data-typ="([a-z]+)"', body)) | {
            k for k in ("karten", "abenteuer", "uhr-uebung", "stillepost") if f'class="{k}"' in body}

    def angebote(self, lehrer=False):
        """What this lesson offers, worked out from its content: {id: text on hover}. Worksheets are only named in the teacher view."""
        namen = ", ".join(f"\u2068{n}\u2069" for n in self["hilfe_namen"]) if self["hilfe"] else ""
        da = {
            "spiel": "Mit Spiel: Diese Lektion hat ein interaktives Spiel." if self.hat_spiel else "",
            "quiz": f"Mit Quiz: {self.fragen} Fragen online, mit Auswertung und Erklärung." if self.fragen else "",
            "sprachen": f"Hilfe in {len(self['hilfe'])} Sprachen: {namen}." if self["hilfe"] else "",
            "englisch": "Diese Lektion gibt es auch ganz auf Englisch." if self.get("englisch") else "",
            "dateien": "Dateien zum Herunterladen: Vorlagen und Materialien, die Sie selbst benutzen." if self["dateien"] else "",
            "blatt": "Arbeitsblätter zum Drucken: mit Lernkontrolle und Lösungen. Sie wählen, für wie viele Personen; es gibt zehn Varianten."
                     if lehrer and self.hat_druck else "",
        }
        return {k: v for k, v in da.items() if v}

    def angebote_html(self, lehrer=False):
        return ('<span class="angebote">' + "".join(
            f'<span class="angebot" role="img" aria-label="{esc(ANGEBOTE[k][0])}" data-tipp="{esc(t)}">{self.zeichen(k)}</span>'
            for k, t in self.angebote(lehrer).items()) + "</span>")

    @staticmethod
    def zeichen(k):
        return f'<svg viewBox="0 0 24 24" aria-hidden="true">{ANGEBOTE[k][1]}</svg>'

    @staticmethod
    def legende(lektionen, lehrer=False):
        """One line that explains the pictures: on a phone there is no mouse to hover with."""
        da = {k for x in lektionen for k in x.angebote(lehrer)}
        return ('<p class="legende"><span class="legende-titel">Das bietet eine Lektion:</span> ' + " ".join(
            f'<span>{Lektion.zeichen(k)} {esc(name)}</span>' for k, (name, _) in ANGEBOTE.items() if k in da) + "</p>")


class Artikel(Lektion):
    def dauer(self):
        return f"ca. {self['minuten']} Min. lesen"


class Schrittlektion(Lektion):
    def dauer(self):
        return re.sub(r" *\(.*\)", "", self["dauer"])
