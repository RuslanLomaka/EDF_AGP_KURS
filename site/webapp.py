"""The site as an app on the phone: manifest, instructions (/app/), offline page and service worker.

build.py calls baue() last, when all pages exist. The page part is assets/app.js. The service worker (assets/app/sw.js) runs
only in the installed app: normal visitors store nothing extra.
"""
import json
import re

KURZBEFEHLE = [("Alle Lektionen", "/programm/"), ("Suche", "/artikel/"), ("Aufwärmen", "/aufwaermen/")]
VORRAT = ["/", "/programm/", "/aufwaermen/", "/offline/"]  # pages the app has from the first start on

# One entry per phone and browser; app.js shows the fitting one in the popup, /app/ lists all.
WEGE = {
    "chrome": ("Android mit Chrome", [
        "Öffnen Sie <strong>edv.ruslanlomaka.org</strong> in Chrome.",
        "Tippen Sie oben rechts auf die <strong>drei Punkte</strong> <span aria-hidden=\"true\">⋮</span>.",
        "Tippen Sie auf <strong>„Zum Startbildschirm hinzufügen“</strong>. Auf manchen Handys steht dort <strong>„App installieren“</strong>.",
        "Tippen Sie auf <strong>„Installieren“</strong>.",
        "Gehen Sie zum Startbildschirm. Dort finden Sie das lila Bild mit dem <strong>K</strong>."]),
    "samsung": ("Samsung mit „Internet“", [
        "Öffnen Sie <strong>edv.ruslanlomaka.org</strong> in der App „Internet“.",
        "Tippen Sie unten rechts auf die <strong>drei Striche</strong> <span aria-hidden=\"true\">☰</span>.",
        "Tippen Sie auf <strong>„Seite hinzufügen zu“</strong> oder auf das <strong>Plus</strong>.",
        "Wählen Sie <strong>„Startbildschirm“</strong> und bestätigen Sie.",
        "Gehen Sie zum Startbildschirm. Dort finden Sie das lila Bild mit dem <strong>K</strong>."]),
    "firefox": ("Android mit Firefox", [
        "Öffnen Sie <strong>edv.ruslanlomaka.org</strong> in Firefox.",
        "Tippen Sie auf die <strong>drei Punkte</strong> <span aria-hidden=\"true\">⋮</span>.",
        "Tippen Sie auf <strong>„Installieren“</strong> oder <strong>„Zum Startbildschirm hinzufügen“</strong>.",
        "Bestätigen Sie mit <strong>„Hinzufügen“</strong>."]),
    "iphone": ("iPhone und iPad", [
        "Öffnen Sie <strong>edv.ruslanlomaka.org</strong> in <strong>Safari</strong>.",
        "Tippen Sie auf <strong>Teilen</strong>: das Quadrat mit dem Pfeil nach oben "
        "<span class=\"teilen-bild\" aria-hidden=\"true\"></span>. Sie sehen es nicht? Dann tippen Sie zuerst auf die <strong>drei Punkte</strong> unten rechts.",
        "Wischen Sie in der Liste nach unten und tippen Sie auf <strong>„Zum Home-Bildschirm“</strong>.",
        "Gibt es den Schalter <strong>„Als Web-App öffnen“</strong>? Lassen Sie ihn an.",
        "Tippen Sie oben rechts auf <strong>„Hinzufügen“</strong>. Das lila Bild mit dem <strong>K</strong> liegt jetzt auf dem Home-Bildschirm."]),
}
PC = ("Computer mit Chrome oder Edge", [
    "Öffnen Sie <strong>edv.ruslanlomaka.org</strong>.",
    "Klicken Sie rechts in der Adresszeile auf das kleine <strong>Bildschirm-Symbol</strong> mit dem Pfeil.",
    "Klicken Sie auf <strong>„Installieren“</strong>."])


def liste(schritte):
    return "<ol>" + "".join(f"<li>{s}</li>" for s in schritte) + "</ol>"


def fenster():
    """The popup, once a week, only on phones and tablets that do not have the app yet (assets/app.js). Step 1, opening the page, is done."""
    wege = "".join(f'<div data-weg="{k}" hidden>{liste(s[1:])}</div>' for k, (_, s) in WEGE.items())
    return (f'<dialog id="app-fenster" class="app-fenster" aria-labelledby="app-titel" tabindex="-1">\n'
            '<p class="app-kopf"><span class="app-bild" aria-hidden="true">K</span><strong id="app-titel">Kursmaterial als App</strong></p>\n'
            '<p>Legen Sie die Lektionen auf Ihren Startbildschirm. Kostenlos, ohne Konto. '
            'Geöffnete Seiten funktionieren dann auch ohne Internet.</p>\n'
            '<p class="app-direkt" hidden><button type="button" class="app-installieren">Jetzt installieren</button></p>\n'
            f'<details class="app-schritte"><summary>So geht es</summary>{wege}<p><a href="/app/">Anleitung für alle Geräte</a></p></details>\n'
            '<p class="app-knoepfe"><button type="button" class="app-spaeter">Später</button>'
            '<button type="button" class="app-fertig">Habe ich schon</button></p>\n</dialog>')


def anleitung():
    teile = "".join(f'<details class="app-weg" data-weg="{k}"><summary>{name}</summary>{liste(s)}</details>'
                    for k, (name, s) in [*WEGE.items(), ("pc", PC)])
    return f"""<h1>Kursmaterial als App</h1>
<p>Sie können diese Website wie eine App auf Ihr Handy legen. Sie brauchen keinen App Store und kein Konto. Es kostet nichts.</p>
<ul>
<li><strong>Schnell:</strong> Ein Tipp auf das Bild, und die Lektionen sind da.</li>
<li><strong>Mehr Platz:</strong> Die Zeile mit der Adresse ist weg.</li>
<li><strong>Auch ohne Internet:</strong> Seiten, die Sie in der App schon geöffnet haben, funktionieren weiter.</li>
</ul>
<p class="app-direkt" hidden><button type="button" class="app-installieren">Jetzt installieren</button></p>
<p class="app-da" hidden>✓ Sie benutzen gerade die App. Sie müssen nichts mehr tun.</p>
<h2>So geht es</h2>
<p>Wählen Sie Ihr Gerät. Je nach Version heißt ein Knopf ein bisschen anders.</p>
{teile}
<h2>Es klappt nicht?</h2>
<ul>
<li><strong>Sie haben den Link in WhatsApp, Telegram oder Facebook geöffnet?</strong> Dann öffnen Sie die Seite zuerst im richtigen Browser: Tippen Sie auf die drei Punkte und dann auf „Im Browser öffnen“.</li>
<li><strong>Sie sind im privaten Modus (Inkognito)?</strong> Öffnen Sie einen normalen Tab.</li>
<li><strong>Der Fortschritt fehlt?</strong> Auf dem iPhone hat die App einen eigenen Speicher. Haken aus Safari sehen Sie dort nicht.</li>
</ul>
<h2>App wieder löschen</h2>
<p>Halten Sie das Bild auf dem Startbildschirm kurz gedrückt. Tippen Sie dann auf „Deinstallieren“ oder „App entfernen“. Damit löschen Sie nur die App, nicht die Website.</p>"""


OFFLINE = """<h1>Kein Internet</h1>
<p>Diese Seite haben Sie in der App noch nicht geöffnet. Darum fehlt sie ohne Internet.</p>
<ul>
<li>Prüfen Sie WLAN oder mobile Daten. Ist der Flugmodus aus?</li>
<li>Seiten, die Sie schon geöffnet haben, funktionieren weiter: <a href="/programm/">Alle Lektionen</a>.</li>
</ul>"""


def fehler(email, esc):
    return f"""<h1>Fehler melden</h1>
<p>Etwas stimmt nicht? Ein falsches Wort, ein kaputter Knopf, eine alte Zahl? Schreiben Sie uns eine kurze E-Mail. Das hilft allen.</p>
<p><!--email_off--><a class="btn" id="fehler-mail" href="mailto:{esc(email)}?subject=Fehler%20auf%20der%20Website">E-Mail schreiben</a><!--/email_off--></p>
<p id="fehler-seite" hidden></p>
<ul>
<li>Es öffnet sich Ihr E-Mail-Programm. Der Text ist vorbereitet. Sie sehen alles und schicken die E-Mail selbst ab.</li>
<li>Schreiben Sie: Was haben Sie gemacht? Was ist passiert? Ein Foto vom Bildschirm hilft.</li>
<li>Schreiben Sie bitte nichts Privates in die E-Mail.</li>
</ul>
<p>Es öffnet sich nichts? Schreiben Sie an <!--email_off--><strong>{esc(email)}</strong><!--/email_off-->.</p>"""


def baue(dist, asset, version, titel):
    """Writes manifest.json and sw.js. version: a hash of the whole site, so that a new build replaces the old worker."""
    bild = lambda datei, groesse, zweck="any": {"src": asset(f"app/{datei}"), "sizes": f"{groesse}x{groesse}", "type": "image/png", "purpose": zweck}
    manifest = {
        "id": "/", "name": f"{titel}: Lektionen für Arbeit und Alltag", "short_name": titel, "lang": "de", "dir": "ltr",
        "description": "Arbeit, Alltag und Computer in Deutschland: einfach erklärt, mit Übungen und Spielen.",
        "start_url": "/", "scope": "/", "display": "standalone", "background_color": "#f5f6fb", "theme_color": "#4338ca",
        "categories": ["education"],
        "icons": [bild("bild-192.png", 192), bild("bild-512.png", 512), bild("rund-512.png", 512, "maskable")],
        "shortcuts": [{"name": n, "url": u, "icons": [bild("bild-192.png", 192)]} for n, u in KURZBEFEHLE],
        "related_applications": [{"platform": "webapp", "url": "https://edv.ruslanlomaka.org/manifest.json"}],
        "prefer_related_applications": False,
    }
    (dist / "manifest.json").write_text(json.dumps(manifest, ensure_ascii=False, indent=1), encoding="utf-8")
    dateien = list(VORRAT)
    for seite in VORRAT:
        html = (dist / seite.strip("/") / "index.html").read_text(encoding="utf-8")
        dateien += [u for u in re.findall(r'(?:src|href)="(/assets/[^"]+)"', html) if u not in dateien]
    vorlage = (dist / "assets" / "app" / "sw.js").read_text(encoding="utf-8")
    (dist / "sw.js").write_text(vorlage.replace("'VERSION'", json.dumps(version)).replace("['VORRAT']", json.dumps(dateien)), encoding="utf-8")
    (dist / "assets" / "app" / "sw.js").unlink()
