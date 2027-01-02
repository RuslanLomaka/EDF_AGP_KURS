# CLAUDE.md

Guidance for Claude (and other agents) working in this repository.

## What this is

"Kursmaterial": a static website plus teaching materials for a German job-training course, live at
**https://edv.ruslanlomaka.org**. Trainer and owner: Ruslan.
- The owner writes to Claude in English or Ukrainian. **All site content is German, in simple language (about B1),
  formal "Sie".**
- **This repository is PUBLIC.** Never commit secrets, real personal data, scans or photos of handouts.
- **Every topic page is a "lesson" ("Lektion").** Visitors never read "Artikel" on the site (except laws: "Artikel 9
  Grundgesetz"), and in the chat Claude says "lesson" too. When the owner says "article", they mean a lesson: understand
  it that way and mention the right word briefly. Only code, folders and addresses keep the old word (`content/artikel/`,
  `/artikel/…`), because addresses are permanent. In this file, "article" means a lesson in `content/artikel/`, and
  "step lesson" one with steps to tick off and progress in `content/edv-kurs/`. Visitors see no difference: no "EDV-Kurs", no
  numbers ("Lektion 4"). In a text, name a lesson by its title: "in der Lektion [KI-Spielplatz](…)".
- Docs (this file, README, materials/*/README.md) describe the current state only. Solved problems live in git
  history, not here.
- Work on `main`. **Every push to `main` deploys to the live site** (no staging), so run the build before pushing.

## Layout

```
site/
  content/artikel/*.md        one article per course handout (YAML front matter + pandoc Markdown)
  content/artikel/bilder/     article images (served at /artikel/bilder/)
  content/edv-kurs/*.md       interactive lessons; content/edv-kurs/bilder/ holds their images
  themen.yaml                 article topics; only for the old topic addresses (/artikel/thema/…)
  programm.yaml               the one order of the site: areas, must-know / good-to-know, upcoming topics
  content/artikel/*.quiz.json  one quiz per article (Quiz Forger JSON format)
  content/artikel/*.abenteuer.yaml   map, people and scenes of a game (see "The game")
  content/artikel/<slug>.en.*  English version of a lesson, so far one (see "English version"); englisch.yaml holds the labels
  content/artikel/*.druck.yaml       worksheet and test of a lesson to print (see "Worksheets and tests")
  content/artikel/*.sprachen.yaml    translations of one article (see "Tips and help languages")
  lehrkraft.yaml              password of the teacher view as a salted hash; passwort.py sets a new one
  woerter.yaml                help languages, translated glossary words and button labels, shared by all pages
  assets/                     style.css, suche.js (search over all lessons), lektion.js (lesson steps, quick
                              navigation), kopieren.js (copy buttons of prompt/vorlage boxes), abschnitte.js
                              (room for the number bar, section shown in numbered articles, Tafelansicht),
                              karten.js (card decks), quiz.js (quizzes and tests), uebung.js (exercises),
                              animation.js (slide-in and confetti), hinweis.js (short privacy notice once a day),
                              vorlesen.js (reading aloud), stand.js ("Weiter bei"), tor.js (password of the teacher view), jetzt.js (teacher "Jetzt" bar),
                              stillepost.js (Stille Post start in `ki-spielplatz`), abenteuer*.js (the game), uhr.js (setting a
                              clock), abenteuer-stand.js (saved game), worttipps.js (tips on words, help language), druck.js + druck.css (print page of the teacher)
  build.py                    builds everything into site/dist/ (git-ignored) and checks it
  lektion.py                  class Lektion with Artikel and Schrittlektion: what a lesson has and offers (see "How the code is built")
  aufgaben.py                 class Aufgabe: one class per kind of task in the games, checks its content and writes its text version
  figuren.py                  draws the people in the SVG drawings, all in one style (see "Pictures")
  kalender.py                 days, months, legal holidays of the Länder
  druck.py                    mixes and lays out worksheets and tests (called by build.py; needs segno for the QR code)
  webapp.py                   the site as an app: manifest, instructions, offline page, "Fehler melden" (see "The site as an app")
  pages.py                    builds the GitHub Pages copy into docs/ (see "Hosting and CI/CD")
  pruefen.sh                  one command: build, all tests, docs/ with the German voice (see "Build and check")
  tests/                      test_build.py (build rules), browser.cjs (uses every page like a learner)
docs/                         generated GitHub Pages copy of the site; never edit by hand
materials/serienbrief/        files of `bewerbung-auf-knopfdruck`; README.md explains them; generator/build_kit.sh rebuilds them
materials/bewerbungshelfer/   files of the lesson: Go source of the Windows program (programm/), Excel list, Word template;
                              build_exe.sh builds Bewerbungen_erstellen.exe (CI does; needed before a local build)
materials/vorstellungsgespraech/  printouts of the article on job interviews; generator/erstellen.cjs rebuilds them
materials/feedback/           forms of the article on feedback; generator/erstellen.cjs rebuilds them
materials/small-talk/         cards of the article on small talk; generator/erstellen.cjs rebuilds them
materials/bildungssystem/     form of the lesson on the education system; generator/erstellen.cjs rebuilds it
materials/lebenslauf/         forms of the two lessons on the CV (partly also in English); generator/erstellen.cjs rebuilds them
materials/arbeitsvertrag/     forms of the lesson on contract and payslip; generator/erstellen.cjs rebuilds them
materials/behoerdenbriefe/    forms of the lesson on official letters; generator/erstellen.cjs rebuilds them
materials/feste/              forms of the lesson on feasts and holidays; generator/erstellen.cjs rebuilds them (new year: see its README)
entwuerfe/                    own-words notes on handouts not yet turned into articles (not published)
deploy/                       compose.yaml + nginx.conf for the web server on the Pi
.github/workflows/deploy.yml  build on every push, deploy from main
```

## The standard for every lesson (2026-12-22)

New lessons follow it from the start; older ones are brought up to it one by one. The date is `STANDARD` in `build.py`. A
lesson that meets the standard says so with `standard: "2026-12-22"` in its front matter; the build then checks the
countable parts (marked ✓) and prints how many lessons are done, which is next (in programme order) and the coverage of games, quizzes, help languages and worksheets.
**When the owner asks for something that every lesson should have:** add it here, change the date here and in `build.py`,
and raise the example lesson first. All others are then due again by themselves.

**Example to follow: `small-talk-und-puenktlichkeit`** (text, notes, prompts, translations, exercises).

1. **Text:** simple German (B1), short sections, each idea with an everyday example. "Kurz gesagt" first. Facts, numbers and
   laws checked today against official sources, listed under "Quellen" (every address answers 200).
2. **AI help ✓:** a section "KI hilft: … fertige Prompts" with **3 to 5 `::: prompt` boxes** for real problems people have
   with this topic, not only for exercises. Each heading is the problem in the learner's own words („Ich kenne hier
   niemanden.“). Between them they should explain something, let people practise, and help with a concrete next step (a
   message, a plan, places nearby). Rules:
   - `[words in square brackets]` become gaps to fill in on the page; `[meine Sprache]` fills itself from the help language;
   - every prompt gives level (B1), role or situation, and says what the answer should look like; the AI should admit when it
     does not know something ("Erfinde nichts");
   - name no single AI as the only choice; copying shows links to several;
   - a warning box: which personal data stays out, and what to check outside the AI (addresses, deadlines, laws). **Exception:** `lebenslauf-verbessern`
     (German and English) works with the learner's own CV; by the owner's wish one line at the top says "own data, own responsibility", public adverts go
     in complete, and nothing repeats a warning;
   - the last box names real help without AI (offices, advice centres, associations) with checked links.
3. **Links ✓:** wherever a text touches the topic of another lesson, a natural sentence leads there ("Mehr dazu in der
   Lektion […]"), at least two; and one or two other lessons get a sentence with a link to this one.
4. **Words ✓:** `worttipps: true`: glossary with pronunciation, tips on words, some `.plus` tips (facts, humour), complete
   translations into the eight help languages.
5. **Activities ✓:** at least three different kinds (sort, order, gaps, mark, card deck, clock), from easy to hard,
   one of them with new cases that are not in the text; tasks for the class with a time. **And an own game ✓** (see "The
   game"): another world, other places and another main kind of play than the games of the lessons around it.
6. **Pictures ✓:** at least one own drawing that explains something; its text also stands in the lesson.
7. **Teacher notes ✓:** plan, a note at every picture, tips for every task.
8. **Navigation ✓:** numbered sections (`abschnittsnummern: true`; step lessons have them always).
9. **Quiz ✓:** about 10 questions, wrong answers that real people believe.
10. **Printouts** where people write or cut something: PDF, forms also as a Google Docs copy.
11. **Worksheets and test** to print (see "Worksheets and tests"). Every lesson has them; the build lists a new lesson without one.

Keep what is good: raising a lesson adds and improves, it does not drop facts, sections, anchors (`{#ids}`) or links others
use.

**Morning job.** A scheduled Claude session raises one lesson every morning, the one the build names as next:
`site/pruefen.sh` must pass completely, then one commit goes to `main` (live at once). If something does not pass or a fact
stays unclear, the work goes to the branch `lektion-<slug>` instead. It sends no e-mails and starts no new topics.

**Release plan.** New lessons the owner has ordered appear one by one on fixed days (until 25 May 2027; the plan stands in the scheduled task). Until its day, such a
lesson waits on its branch `lektion-<slug>`, finished or not. Only the release task builds and publishes it; the morning job leaves these branches alone.

## Site

**One order for everything:** the areas of `site/programm.yaml` (Arbeit finden, Im Job …). Start page, list, breadcrumbs, colours,
search filter, previous/next and the teacher's list all use them. Never add a second way of sorting for visitors (by kind of
lesson, by topic, by number).

Top navigation: **Start · Alle Lektionen** (at most three items, so it fits a phone; the third, "Deutsch", comes with the
central word list). Breadcrumbs: "Alle Lektionen › <area>". Footer: also Suche, Aufwärmen, Als App and Fehler melden.
- `/`: search box; "Weitermachen" (only when a lesson was started on this device, `stand.js`); "Was möchten Sie lernen?" with one
  tile per area, leading to that area in the list; the lessons added on the latest day; the warm-up. No other lists here.
- `/programm/`: "Alle Lektionen", sorted into areas, each split into "Das müssen Sie wissen" and "Gut zu
  wissen", with a small line for part and duration, and small pictures for what a lesson offers. The build reads `site/programm.yaml` and stops when a page is missing there or listed twice.
  - **Small pictures** (`ANGEBOTE` and `angebote()` in `build.py`): game, quiz, help languages, English version, files; in the list of the teacher
    also worksheets. The build finds out by itself what a lesson has; the text shows on hover, a line above the list explains them on phones. Visitors
    never see the internal standard, and no public page mentions the worksheets.
  - Upcoming topics are `bald: <Titel>` entries: grey, "Kommt bald", plain text, never a link. When the page is ready,
    replace the entry with its slug.
  - Order: topics that belong together stand next to each other, in the order in which one needs them. A new topic goes
    where it fits, not at the end.
  - Area ids are part of the address (`/programm/#im-job`): never change them.
- **Links work both ways:** when the text of page A links to page B, page B shows A under "Passt dazu" by itself (not when
  B already links to A, and not within a series). Besides, write a natural sentence with a link where it helps.
- `/edv-kurs/`: an old address; it shows the same list as `/programm/`.
- `/edv-kurs/<slug>/`: lesson with downloads (ZIP + single files), checkable steps (progress in the visitor's
  browser), help, self-test, files for teachers.
  - The build numbers every section (h2) of a lesson; help gets "?".
  - A quick navigation shows these numbers (`schnellnav` in `build.py`, `abschnitte.js`): on phones and tablets one slim bar at the bottom
    (back, section on the screen, next; a tap on the section opens the list of all sections above the bar, like in reading apps), on wide
    screens a list left of the text. The class says "we are at 7": everyone taps the bar, then 7.
  - Write no numbers or "Teil n" into lesson headings. In the text, refer to sections as "Abschnitt n".
  - **Progress per section** (`lektion.js`, kept in the visitor's browser) counts:
    - ticked steps;
    - solved exercises;
    - the evaluated test;
    - for sections with none of these, a "✓ Geschafft – weiter zu n" button (marks the section, jumps on).
  - A one-line legend explains the rings. On phones and tablets there is no bar at the top (only "Jetzt" for teachers).
  - A summary (tasks done, next open section) is kept as `lektion-stand:<slug>` for the start page and the list.
  - On wide screens the bar at the top shows the section on screen and the whole lesson. Each number in the quick navigation gets a
    ring that turns green with ✓ when its section is done.
- `/artikel/`: "Suche" over all lessons (title, keywords, summary, full text; umlaut-insensitive; full texts load from
  `suchindex.json` on the first search) with a filter by area. Without a word: all lessons by the day they were added (latest
  two days open; no weekday, no "Kurstag"), parts of a series kept together with a "Teil n von m" badge.
- `/artikel/<slug>/`: table of contents, series box (if any), quiz, then sources, keywords, "Passt dazu".
- Every lesson ends with "Mehr aus „<area>“" (nearest in the programme) and previous/next in the order of its area. Parts of a
  series therefore stand next to each other in `programm.yaml`.
- **Tafelansicht** (lessons and numbered articles, for the interactive touch board): a button under the title, or
  `?tafel` at the end of the address, switches to bigger print and big number buttons at the bottom on every screen
  width. The choice lives only in the address, so nothing is stored (bookmark the `?tafel` address for the board).
  The button is hidden on phones.
- **Hilfe-Ampel** (lessons): a traffic-light button in the quick navigation turns the whole screen green ("7 ✓ fertig")
  or red ("7 ? Hilfe") with the section on screen. Learners hold up their phone; nothing is stored or sent.
- **Teacher view of lessons:** a "Jetzt" bar in the sticky progress bar reads the timetable of the plan (`| 8:30 | … |`
  rows; a plan starting at `0:00` gets a Start button) and shows the planned part, minutes left and a 15/5-minute timer.
- `/aufwaermen/`: warm-up, 5 questions from 5 different article quizzes, new on every load (linked from the start page).
- `/hinweis/`: privacy and purpose notice. A short, non-blocking bar at the bottom links to it once a day per device.
- `/artikel/thema/<topic>/`: old topic pages. They keep working, but nothing links to them.
- **Teacher view:** `<page>/teacher/` for every lesson and article, plus an overview at `/teacher/`. It is the same
  page with the teacher's notes (purple boxes) and a banner; links to other pages stay in the teacher view.
  - **The way in** (`tor.js`): "Ich bin Lehrkraft" on the start page leads to `/teacher/`, the list of all lessons with their notes and sheets.
    No other public page links to the teacher view; it is `noindex`. Every teacher page asks for the password, once per browser tab.
  - Short cut: five quick taps on the footer of a lesson, beside the links, lead to its teacher view. Mentioned only behind the password.
  - **Password:** `python3 site/passwort.py` sets a new one, then build and push. `site/lehrkraft.yaml` holds only a salt and a slow
    hash. The password itself never goes into the repository; only the owner has it.
  - The door stops curious learners, it is no real protection: the page is hidden by the browser, and this repository is public. So
    notes contain only teaching hints, nothing confidential.
  - The card at the top leads to the notes and, where a lesson has them, to the sheets to print.
  - Notes are `::: notiz` boxes in the Markdown (no other boxes inside). The build removes them from the normal page
    and from the search index.

**The site as an app** (`webapp.py`, `assets/app.js`, `assets/app/`): people put it on their phone from the browser, without an app store.
- `/app/`: steps for Chrome, Samsung Internet, Firefox, iPhone and computer (`WEGE`). The popup shows only the steps for this phone, or "Jetzt installieren" where the browser offers it.
- The popup appears at most once a week, on phones and tablets only, 1.5 seconds after the daily notice is closed; never in the app, on teacher pages, over a game or on the English page.
  The browser tells a page only partly whether the app exists; so "Habe ich schon", an installation and a start of the app are remembered (`app-hinweis`).
- The service worker (`assets/app/sw.js` → `/sw.js`) starts only from the installed app: fresh pages from the net, opened pages also offline; PDF, ZIP and sounds are not kept.
- Icons are own PNG files with the "K"; there are no push messages.

**Fehler melden** (`/fehler/`, `fehler.js`): opens the visitor's own mail program with the page address and three questions; the site sends nothing. The address comes from `betreiber.yaml`.

**URLs are permanent.** Never rename or delete a published slug or topic: links get printed and shared.

## How the code is built

A lesson has parts, and each part is an object with one place in the code. Change a thing where it lives, once:

| What | Build (Python) | Page (JavaScript, `assets/`) |
|---|---|---|
| Lesson | `Lektion` → `Artikel`, `Schrittlektion` (`lektion.py`): quiz, game, help languages, worksheets, small pictures in the lists | |
| Game | `abenteuer_html` in `build.py` | `abenteuer.js`: state, walking, talks, points, end |
| Layout of a game | | `Seite` (in the page) → `Vollbild` (fills the window) in `abenteuer-bildschirm.js`: size of the picture, scrolling, open and close |
| Kind of task in a game | `Aufgabe` → `Sammeln`, `Kasse`, `Brief` … (`aufgaben.py`) | `Aufgabe` (`abenteuer-aufgabe.js`) → one class per file `abenteuer-<art>.js` |
| Buttons, answer boxes, points of a task | | methods of `Aufgabe`: `weiter`, `knopfzeile`, `mitUeberspringen`, `kasten`, `notizen`, `zeigeText`, `static punkte` |
| Worksheet and test | `druck.py` | `druck.js` |

- **A new kind of task:** a class in `aufgaben.py` (`art`, `pruefe()`), a class in `abenteuer-<art>.js` (`static art`, `starte()`) with its rules in a `.test.js`,
  its steps in `tests/spiel.cjs`, a paragraph under "The game". It registers itself: the build adds the script to the pages that need it.
- Something that two tasks need goes into `Aufgabe`; something that depends on the size of the screen goes into `Seite` and `Vollbild`, never into a task.
- Rules (who wins, how many points) are plain functions without the page, so that `node --test` can check them.

## Build and check

```bash
site/pruefen.sh                                # before every push: installs what is missing, builds, runs all tests, rebuilds docs/
materials/bewerbungshelfer/build_exe.sh       # once: builds the program that `bewerbungshelfer` offers (needs Go)
python3 site/build.py                          # needs pandoc, PyYAML and segno (all in .venv after pruefen.sh)
cd site/dist && python3 -m http.server 8000    # links are absolute (/artikel/...), so preview over HTTP
```

The build stops with `ERROR in <file>: <reason>` on content mistakes:
- missing or mistyped fields, invalid YAML;
- a date that is not a real `YYYY-MM-DD`, a slug that is not lowercase a-z/0-9/hyphens;
- an unknown topic;
- a missing download file;
- an unclosed or unknown `:::` box, `<script>`, `on…=` attributes or `javascript:` links in content;
- a lesson that claims the current standard but lacks a part of it.

`site/tests/browser.cjs` opens every page on a phone and on the board, solves every exercise, copies every prompt, loads every
help language and plays every game (about 25 seconds).

Afterwards it checks every internal link and `#anchor` in the built site, and that no id is used twice on a page. Before pushing, also look at changed
pages at phone width (390 px).

**Glossary audio:**
- **How it is rendered:** CI renders every glossary term (`<dt>`) to `/audio/<hash>.mp3` with Piper. It uses the
  pinned German voice "Thorsten" and needs `PIPER_MODEL` and ffmpeg. Rendered files are cached in
  `site/.audio-cache/`.
- **Local builds without `PIPER_MODEL`** are fine: the buttons then use a German voice on the visitor's device
  (only `localService` voices, so no text leaves the browser).
- **What is read:** the term without the parts in brackets. Write glossary terms so that reading them aloud makes
  sense.
- **Whole sections** (articles and lessons, not Wörter, Fragen, Quellen, Hilfe): a speaker button at each heading reads
  the section with a German voice installed on the device only (no button without one). Notes, exercises and pictures
  are skipped.

**Pictures.** Own drawings only (no screenshots of other products, no logos), as square SVGs:
- `viewBox="0 0 400 400"`, white background, Arial, text at least 15 px, colours from the site palette;
- placed right before the text they explain (not right before a table, which cannot sit beside them) as
  `<p class="bild"><img src="/…/bilder/<file>.svg" alt="…" width="400" height="400"></p>`;
- on phones they are full width in the text; from 50rem they float right beside the text (`.bild` in `style.css`);
- the alt text says everything the picture says. The build refuses an `<img>` without `alt`, `width` and `height`.
- **People** are never drawn by hand: the SVG holds `<g data-figur='{"art": "kopf", "x": 100, "y": 90, "g": 50, "frisur": "bob"}'></g><!--/figur-->`, and
  `python3 site/figuren.py` draws them all in one style (standing, arms crossed, walking, portrait; the options stand in the file). Change a look there, then
  run it again. Mix looks as in the games.
- **Lines and arrows** run straight or with a right angle, start at the edge of a box, end just before the next one, and cross neither text nor parts of a
  drawing. A pointer ends with a small dot beside eyes or mouth, not on them. Keep 10 px to the edge of the picture.
- the build adds `?v=<hash>` to every picture address, so a changed drawing shows at once (no old copy from a cache);
  boxes that must never sit under a floating picture use `display: flow-root` or `clear: both` in `style.css`.

**Design.** One stylesheet, `site/assets/style.css`, with light and dark tokens. It uses no web fonts and no
framework, so keep it light for the Pi and for old phones.
- Every area has a colour (`FARBEN` in `build.py`, in `programm.yaml` order); its lessons use it everywhere.
- The build sets it as `--t` on `<main>` and on list rows. CSS derives `--ton` (text) and `--ton-soft` (backgrounds)
  from it.
- Icons are small SVG files in `site/assets/` (`icon-*.svg`, used as CSS masks), plus `hero.svg` on the start page.

**Exercises.** A fenced block in any article or lesson becomes an interactive exercise:

````
```uebung
typ: zuordnen            # cards into boxes: 2 to 5 boxes, 3 to 12 cards in total
frage: "Darf das in die KI?"
gruppen:
  "Darf in die KI": ["Ein Rezept für Apfelkuchen"]
  "Bleibt draußen": ["Ihre Handynummer", "Ein Foto von Ihrem Ausweis"]
erklaerung: "Shown when everything is right."
```
````

- `typ: reihenfolge` takes `schritte:`, 3 to 8 steps in the right order.
- `typ: luecken` takes `text:` with `[[answers]]` as gaps, plus `ablenker:`, up to 6 wrong words. Every gap holds
  one word.
- `typ: markieren` takes `text:`, in which the `[[right parts]]` must be tapped. Every word is its own button (punctuation
  is not), so answers do not stand out; tapping one word of a `[[part]]` finds the whole part.
- Make exercises progressively harder: plausible wrong cards, distractor words, tricky parts to mark.
- Learners drag with the mouse; on phones they hold a card briefly, then drag (a quick swipe scrolls the page). Near the
  screen edge the page scrolls by itself. Or tap a card, then a box or gap (also onto a card already there). Keyboard:
  Tab to a card, Enter, Tab to a box or gap, Enter. Steps also move with arrow buttons. All buttons are at least 44 px.
- "Prüfen" marks each card or step right or wrong. When everything is right, confetti appears.
- Without JavaScript, "Lösung anzeigen" shows the answer. Answers are never stored. In lessons, the fact that an
  exercise was solved is kept in the browser as progress.
- Articles have their exercises right before "Wörter". Exercises use only facts from the text.
- In lessons, put an exercise in the section it practises, so it counts for that section's progress.

**Card decks** for class games (role plays, pantomime), in any article or lesson:

````
```karten
titel: "Szenen aus dem Job"
hinweis: "Karte ziehen, Szene vorlesen, zwei Personen spielen sie."
verdeckt: true           # optional: a drawn card stays covered until it is tapped
tipps_verdeckt: true     # optional: each tipp (e.g. a suggested solution) waits behind "Vorschlag zeigen"
karten:                  # 4 to 60 cards: a text, or text + tipp
  - "nervös vor dem Vorstellungsgespräch"
  - text: "Ein Kunde beschwert sich laut."
    tipp: "Worauf achten: ruhige Stimme"
```
````

"Karte ziehen" shows one card at a time in big print, in a random order without repeats, then offers to shuffle
again. Covered decks hide the list of all cards; without JavaScript all cards are listed. Nothing is stored.

**Public holidays:** a ` ```feiertage ` block with `jahre: [2027, 2028]` (one or two years) shows one folded table per Land. `feiertage()` in `build.py`
works out all dates itself from the holiday laws of the 16 Länder; when a Land changes its law, change it there. Every autumn, `feste-und-traditionen` moves
on by one year (`materials/feste/README.md` lists what to change).

**Setting a clock** (`uhr.js`): a ` ```uhr ` block with `frage:` and `zeiten:` (4 to 20 times in quotes, five-minute
steps, e.g. `"9:30"`). The page says the time in words ("halb zehn", `kurs.uhrGesagt` in `kern.js`) and the learner sets
the hands: five random times per round.

**Sample documents:** `::: muster` shows a text like a sheet of paper (e.g. the CV in `lebenslauf`); in its tables the dates stand left.

**Prompts** (`kopieren.js`): `::: prompt` is a text for an AI, `::: vorlage` one for people (e-mail). Both get a copy button.
`[Words in square brackets]` become gaps to fill in; equal gaps fill each other. What is typed is copied, never stored or
sent. After copying, a prompt shows links to several AIs. Without JavaScript the text is there as it is.

**The game.** Every lesson gets one (owner's wish). A small role-playing game in own pixel graphics, drawn in code: no image
files, no copy of an existing game (other games may inspire a kind of play, never names, figures or looks). `abenteuer.js`
runs it, `abenteuer-bilder.js` draws, `abenteuer-spiele.js` holds the tasks between the talks.
- **Variety across the programme:** never the same room, layout and kind of play twice in a row. Not everything in one lesson:
  one main idea each. Some games are easy and come first in the lesson ("Spielen Sie zuerst"), some are **really hard** and
  can only be won by those who have read the theory; these come after the text and say so.
- **People:** interesting, funny, with own lines (`nebenbei` may be a list). A natural mix as in a German town: names and
  looks vary from game to game, and no single background makes up a large part of the cast.
- Games so far: `small-talk-und-puenktlichkeit` (one day in an office, talks), `bildungssystem` (six places in one year; collect,
  catch, wire, cross a cycle path, side quests, epilogue), `bildungswege` (hard: three nights of a defence game in turns), `ausbildung-anerkennung-foerderung`
  (hard: a fairy tale with dice, strengths, backpack and four endings), `echt-oder-fake` (hard: a detective story in a harbour
  town; case files with traces, checks and a stamp, three endings), `bewerbung-auf-knopfdruck` (easy: a night mail train, five wagons
  and stations in a row; wire the letter machine, catch the right slips, pack the folder, epilogue), `bewerbung-per-e-mail` (hard: a post station
  on the moon; three rounds of the defence game against red imps that make mistakes in e-mails, side quests, epilogue),
  `vorstellungsgespraech` (hard: a job interview in a circus ring; pack the folder, then dice against a lion tamer, a nosy magician and the
  director, side quests, four endings), `bewerbungshelfer` (medium: a snowed-in mountain hut; put commands into the right order for a letter robot who
  takes them literally, side quests, epilogue), `lebenslauf` (medium: a night in a museum with two ghosts who want a job; three
  excavations, each harder, side quests, epilogue), `koerpersprache` (medium: a film
  studio without sound; four silent scenes to direct, four talks, side quests, epilogue), `brutto-und-netto` (hard: former pirates on their first pay
  day, on a ship and an island; three chests of gold and a queue of people who want some of it, side quests, epilogue),
  `arbeitszeit-und-pausen` (medium to hard: a weather factory above the clouds where everybody is overtired; three shift plans, each harder, four
  talks, side quests, epilogue), `arbeitsvertrag-und-lohnabrechnung` (hard: a family firm in the Stone Age that pays with shells; three paydays on a
  balance scale, each harder and one of them right as it is, side quests, epilogue),
  `krank-im-job` (hard: a ghost train at the fair where the ghosts are ill; three rounds of the defence game
  against red rumours about sick leave, five talks, side quests, epilogue), `kuendigung-einfach-erklaert` (hard: a grand hotel by the sea whose hasty
  director dismisses everybody in one day; three letters to check and stamp, wire the reasons, four talks, side quests, epilogue), `kuendigungsschutz` (hard: a Wild West park
  whose boss dismisses the player; catch the lawful reasons, collect the papers, then a dice duel at noon at the labour court, side quests, four endings),
  `abmahnung` (hard: a football club on the day of its final; the learner is the referee for the staff in three rounds, each harder: no card, yellow or red, wire the
  floodlight, four talks, side quests, epilogue), `betriebsrat` (hard: a toy workshop in the snow in January; the staff elects a works council, the learner makes the list of
  voters and chairs three meetings, each harder, wires the sleigh, three talks, side quests, epilogue),
  `briefe-von-behoerden` (medium to hard: the learner is two centimetres tall in a meadow where a snail brings the post and the office is an ant hill; three letters, each harder, four
  talks, two rounds of collecting, side quests, epilogue), `gewerkschaften` (hard: a pyramid building site in old Egypt with German labour law; three rounds of
  collective bargaining, each harder, collect the demands, wire the strike lights, three talks, side quests, epilogue),
  `feedback` (medium to hard: a restaurant on the sea floor whose boss is a shouting octopus; three angry messages, each harder, are cooked into fair feedback, collect the
  ingredients, wire the four ears, three talks, side quests, epilogue), `mutterschutz-und-elternzeit` (medium to hard: an airport where storks are the pilots and
  carry papers, not babies; three flight plans with deadlines in the right order, each harder, catch what is forbidden in pregnancy, wire who pays, three talks, side quests, epilogue),
  `google-docs` (medium to hard: a school of magic where everybody writes in one enchanted book; the learner is its keeper and shares it in three rounds, each harder, turns back broken versions,
  commands a literal broom, wires the words, four talks, side quests, epilogue), `ki-spielplatz` (medium to hard: an allotment garden colony where a genie lives in a thermos flask, does
  exactly what one says, tells everything on and makes things up; three wishes, each harder, wires the sentences, four talks, side quests, epilogue),
  `feste-und-traditionen` (medium to hard: the year is a sea, feasts are islands and a storm has broken the bridges between holiday and weekend; three bridges of leave, each harder, catch the
  legal holidays, choose the presents, wire the greetings, seven talks, side quests, epilogue),
  `ki-im-alltag` (medium to hard: retired secret agents under a launderette help the neighbours with their letters; three letters, each harder, are blacked out for a computer from 1962 that keeps
  no secrets and makes mistakes, wires the prompt code, four talks, side quests, epilogue),
  `lebenslauf-verbessern` (hard: superheroes without villains look for normal jobs; the learner works in a tailor's shop that makes CVs to measure; three fittings, each harder, wire the signal
  words, five talks, side quests, epilogue), `selbststaendig-werden` (hard: the Olympus closes and the Greek gods start small firms; the learner advises them in three rounds, each harder: which offices does each
  founder really need, catch what belongs in a business plan, wire the fuse box, four talks, side quests, epilogue),
  `allein-oder-zusammen-gruenden` (hard: an old rock band plays again after 40 years and learns that it is a GbR; three rounds at the mixing desk, each harder: who gets how much profit, who can be asked for how much
  debt, catch what belongs in the contract, wire the bus, four talks, side quests, epilogue),
  `gmbh-ug-ag` (hard: vampires who only drink tomato juice found companies because they are afraid of debts that last forever; a bat brings the post, three rounds with three coffins, each harder: who must pay, who
  decides; wire the labels, catch the yearly duties, five talks, side quests, epilogue),
  `firma-anmelden` (hard: monsters whom no child fears any more start firms; the learner checks three forms at night, under the bed, in the wardrobe and in the attic, each harder and one of them
  right as it is, packs the bag for the office, wires the offices, six talks, side quests, epilogue),
  `pflichten-als-unternehmer` (hard: aliens open a car wash for flying saucers and eat every receipt; the learner is the bookkeeper: three tills, each harder, sorts papers, catches what an invoice needs,
  wires the deadlines, four talks, side quests, epilogue),
  `arbeitslos-was-tun` (hard: snow people in the mountains lose their seasonal jobs in the thaw; the learner sits at the reception of an ice palace with three doors, three queues, each harder: which office
  helps, and when, how, with what; pack the folder, wire the deadlines, put the steps in order, three talks, side quests, epilogue).

How it is written: a ` ```abenteuer ` block holds one line,
`datei: <slug>.abenteuer.yaml`; the file next to the article holds the content, `abenteuer_html` in `build.py` checks it.
- `orte`: the places by name, each with `titel`, `wann` (small line on the chapter card), `karte`, `start` and optional
  `jahreszeit` (winter, fruehling, sommer, herbst, wueste = sand, meer = sea floor), `licht` (tag, abend, nacht, dunkel = only a glow around the player),
  `wetter`, `farben` (mauer, wand, boden, fassade; `dach` turns buildings into striped tents, `leinwand: true` the whiteboard `w` into a cinema screen), `tiere`, `verkehr` (bicycles or cars on a row; if one can walk there,
  `warnung` and `klingeln` say what happens). People, things to discover and scenes belong to a place (`ort`). A game with one
  place may keep `karte`, `start` and `wetter` at the top.
- `art` in a scene makes it a task instead of a talk (`frage`, `wirkung` for 0, 1 and 2 points): `sammeln` (things on the
  map: take or leave), `fangen` (catch the right falling words), `verbinden` (wire pairs; the light goes on). Every task can
  be skipped, has no time limit for the answer, works by keyboard and without movement, and is in the text version.
- `art: verteidigen` (`abenteuer-verteidigung.js`): a defence game in turns, meant to be hard. Doubts walk along four rows to the
  desk; each says a sentence, and only the helper with the right answer stops it. Knowledge to pay helpers comes from learning
  cards. `verteidigung` at the top of the file holds `helfer`, `zweifel`, `karten` (right answer first, `stufe`), `boss` and optional `viele` (what they are called; any word
  but "Zweifel" draws red imps instead of clouds); each
  scene names `helfer`, `plan` (`[turn, row, kind]`), `wissen` and `stufe`. The page never tells before which helper fits; after
  a night it lists what got through and who would have helped. Rules are tested in `assets/verteidigung.test.js`: someone who
  knows the lesson should nearly always win, someone who guesses should not.
- `art: akte` (`abenteuer-akte.js`): a case file. The player marks suspicious lines of a message or advert, checks the firm and stamps it
  ECHT or FAKE. The scene has `kopf`, `echt` (true or false), 4 to 9 `zeilen` (`text`, `grund`, `spur: true` for a trace), 2 to 4
  `wege` (`name`, `fund`), of which only `zeit` can be used, and `loesung`. Two points need the right stamp, one check and at most
  one line wrong or missed. It runs in three screens (read, check, stamp), then the verdict with its reason stands above the stamped paper. `brief: true` makes it a letter from a firm: mark the mistakes, stamps IN ORDNUNG and FEHLER. Rules are tested in `assets/akte.test.js`.
- `art: wuerfeln` (`abenteuer-wuerfel.js`): rounds against somebody with a die of 20. Each of the 3 to 7 `runden` has `sagt`, three
  `wege` (`text`, `kraft`: mut, geduld or ordnung, `gut`: 2 right, 1 possible, 0 wrong; the better the answer, the lower the number
  needed), `hilft` (things from the backpack), `klappt`, `daneben` and `darum` (the reason, always shown). `kulisse`: wald, fluss, burg, zirkus, western, gericht;
  `aufstieg: true` lets the player raise one strength afterwards. `wuerfel` at the top holds `kekse` (second throws; each side
  quest brings one more) and `rucksack` (`id: {name, bild}`); a scene or a thing to collect hands them out with `gibt: <id>`.
  Every figure has `kraft`, together 6 points. Rules are tested in `assets/wuerfel.test.js`.
- `art: programm` (`abenteuer-programm.js`): put commands into the right order; a robot carries them out literally and stops at the first
  mistake. 4 to 7 `schritte` in the right order (`text`, `tut` = what happens, `zufrueh` = what goes wrong when it comes too early, not for the
  first one), 1 to 3 `fallen` (`text`, `panne`) and `fertig`. After a stop the good beginning stays. One stop still gives two points, two or
  three give one. Optional `fuehrt` (who carries it out, "der Storch") and `plan` (what the list is called, "Flugplan"; the buttons need a translation under
  `knoepfe`). Rules are tested in `assets/programm.test.js`. Map tiles of the airport: `Ω` stork's nest, `¥` windsock, `¢` trolley with suitcases.
- `art: graben` (`abenteuer-graben.js`): an excavation, for everything that goes by date. 4 to 7 `funde` (`zeit: "03/2021 – 02/2025"` or
  `"… – heute"`, `text`, `bild`), written with the newest start first, are laid into layers (newest on top); 2 to 4 things in `keller`
  (`text`, `grund`) do not belong there. With `luecke` (`zeit`, `frage`, three `wege` with `text`, `darum`, one `gut: true`) the player
  then finds the gap of more than three months by its dates and fills it; without one, `fertig` is the last text. The build computes
  the gaps itself. Tile `0` on a map is a deep pit. Rules are tested in `assets/graben.test.js`.
- `art: regie` (`abenteuer-regie.js`): directing a silent film. The learner sets the body language of an actor, sees it at once and films; after
  each take the page explains how every signal was understood. `kulisse` (buero, laden, buehne), `spielt` (person; without it the chosen figure),
  `partner`, `mimik` (face of the partner), `titel` (card of the film) and 3 to 6 `regler`: `was` (blick, gesicht, haende, haltung, abstand, stimme),
  `gut` with its reason `darum`, and `sonst` with two wrong options and what they look like. The names are in `REGLER` (page) and `REGIE` (`build.py`);
  `pose` in `abenteuer-bilder.js` draws them. One mistake in all takes still gives two points, two or three give one. Rules are tested in `assets/regie.test.js`.
- `art: kasse` (`abenteuer-kasse.js`): pay day. A chest holds the gross pay (`lohn`) of `person` (without it the chosen figure), `zettel` lists 2 to 6
  facts about them. The 5 to 10 people in `kommt` want money one after the other (`wer`, `was`, `betrag`, `sagt`, `recht` true or false, `darum`);
  the learner pays or refuses, and at the end says what is left (`falsch`: two wrong numbers; `fertig`: the last text). `kulisse`: kajuete, insel,
  deck, feld, ufo, waschanlage. `kasse: boten` at the top of the file holds name and looks of the people who come; `kasse: worte` (optional, all of `KASSENWORTE`) turns the chest into a till with other words (income, costs, profit). The page never hints who cheats. One mistake still
  gives two points, two or three give one. Rules are tested in `assets/kasse.test.js`.
- `art: schicht` (`abenteuer-schicht.js`): a shift plan. The learner moves `beginn` and one or two `pausen` (`ab`, `lang`) of `person` in steps of 15
  minutes until the plan follows the law: 11 hours after `gestern`, breaks long enough for `arbeit` (4 to 10 hours), in the middle, never more than 6
  hours in one go, outside `sperre` (`von`, `bis`, `warum`), finished by `bis`. The end follows by itself. `wuensche`: 2 to 6 facts; they must name
  all these times. `wetter`: regen, schnee, regenbogen; `fertig`: the last text. The build checks that a plan is possible and the first one is wrong.
  One wrong check still gives two points, two or three give one. Rules are tested in `assets/schicht.test.js`. Map tiles: `8` sky, `9` cloud to walk on, `$` cactus.
- `art: abrechnen` (`abenteuer-abrechnen.js`): checking a payslip. `kasse` pays, `wer` is the person whose money it is (without it the chosen figure). 5 to 10
  `posten` (`text`, `betrag` in `waehrung`, `gut` true or false, `grund`; `vergessen: true` for lines from the own time sheet that are not in the bag) under the
  headings `zettel` and `eigene`: the learner says for each whether it counts, a balance shows bag against own sum. Then `sagen` with three `wege` (`text`, `darum`,
  one `gut: true`): how to say it to the paymaster. `kulisse`: hoehle, lager. The build checks that the bag never holds more than what is right. One mistake still
  gives two points, two or three give one. Rules are tested in `assets/abrechnen.test.js`. Map tiles of the Stone Age: `%` cliff, `?` mouth of a cave, `!` cave wall
  with paintings, `=` tent, `+` campfire, `&` mammoth skull, `@` boulder; `tiere` also has a `mammut`; `farben.stein` makes `_` the floor of a cave.
- `art: pfiff` (`abenteuer-pfiff.js`): the referee. For each of the 5 to 10 `faelle` (`wer`, `was`, `darum`) the learner shows no card, yellow (warning) or red
  (dismissal possible). `thema` names the kind of mistake (missing = no breach of duty), `schwer: true` a very serious one, `vorbei: true` one that already got its card;
  `karte` (keine, gelb, rot) must agree with them, the build checks it. Yellow cards go into a notebook (`notiz`; cards from before: `heft` with `wer`, `thema`, `was`): only a similar
  mistake after a warning is red. Optional after yellow: `saetze`, three sentences for the letter, the exact one first, and `satzdarum`. `fertig`: the last text. `kulisse`: rasen,
  kabine, flutlicht. `team` at the top of the file holds name, `rolle` and looks of the people. One mistake still gives two points, two or three give one. Rules are tested in
  `assets/pfiff.test.js`. Map tiles: `(` pitch, `)` white line on it, `/` stand with fans, `|` goal.
- `art: sitzung` (`abenteuer-sitzung.js`): a meeting of the works council with five votes. The boss has a `plan`; the learner picks the `stufe` of the ladder (1 information, 2 Mitwirkung,
  3 Mitbestimmung; `stufedarum`), answers the doubts of four different people from `team` (`runde`: `wer`, `sagt`, three `wege`, the right one first, `darum`: a right answer raises a
  hand), chooses the wording (`beschluss`: three sentences, the lawful one first; `beschlussdarum`) and lets them vote. `fertig`: two texts, with a majority (3 of 5) and without. `kulisse`:
  werkstatt, stube, stall. One mistake still gives two points, more with a majority one, no majority none. Rules are tested in `assets/sitzung.test.js`. Map tiles: `[` `]` back and
  front of a sleigh, `^` fir tree with candles; `tiere` also has a `ren` (reindeer); `hut: zipfel` with `hutfarbe` is a knitted cap.
- `art: brief` (`abenteuer-brief.js`): reading an official letter that is much bigger than the learner, who grows with every right answer. 5 to 10 `zeilen` (`id`, `text`,
  `sonst` = what a wrongly tapped line is) and 3 to 7 `fragen` (`was`), each with one of: `zeile` (id of the line with the answer; `gut` = why), `tag` (`ab: "2027-06-17"`, `plus: "1 monat"` or
  `"2 wochen"`, optional `frei` = holidays by date; the learner taps the last day in a calendar; page and build work it out themselves, Saturday, Sunday and holidays move on), or `wege` (three
  with `text`, `darum`, one `gut: true`). `stift` marks the line found: blau (who, what about), gelb (what to do), rot (until when), as in the lesson. `umschlag: true` makes it a yellow envelope;
  `kulisse`: wiese, huegel, stiefel; `fertig`: the last text. One mistake still gives two points, two or three give one. Rules are tested in `assets/brief.test.js`. Map tiles of the tall
  grass: `<` grass, `>` toadstool with a door, `{` daisy, `}` dewdrop, `;` clover, `-` twig; `farben.fels` colours `%`; `tiere` also has a `schmetterling`.
- `art: tarif` (`abenteuer-tarif.js`): collective bargaining. First the other side (`gegner`, from `team`) says 2 to 4 things about the rules (`fragen`: `sagt`, three `wege`, the
  right one first, `darum`); then the learner packs a package from 2 to 4 `themen` (`name`, 3 or 4 `stufen`, `kosten` rising from 0) that at least three of the four `mitglieder` accept
  (`wer`, `sagt`, `will: [[topic, step], …]`, counted from 0) and the `kasse` (sacks) can pay. `zuteuer` and `fertig` are the texts of the other side; `kulisse`: zelt, tempel, palast. The
  build checks that one to three packages work and none pleases all four. One mistake (wrong answer or refused package) still gives two points, two or three give one. Rules are tested
  in `assets/tarif.test.js`. Map tiles of Egypt: `Δ` pyramid (a rectangle of them), `§` `£` sphinx, `¦` obelisk, `¤` sacks of grain; `tiere` also has a `kamel`; `hut: pharao`.
- `art: kochen` (`abenteuer-kochen.js`): angry words become feedback. `von` says them to `an` (both from `team`). `roh`: 4 to 8 parts (`text`, `grund`, `scharf: true` for what judges, generalises
  or threatens; at least two of each kind), of which the learner marks the hot ones; `toepfe`: exactly three (observation, effect, wish), each with three `wege`, the right one first, and `darum`; `ohr`
  (`sagt` = the answer, `was`: sach, selbst, beziehung or appell, `darum`): with which of the four ears it was heard; `fertig`: the last text. `kulisse`: kueche, riff, muschel. Fire and steam show how
  hot it still is. Every part marked wrongly counts; one mistake still gives two points, two or three give one. Rules are tested in `assets/kochen.test.js`. Map tiles of the sea floor: `°` porthole,
  `ψ` coral, `ƒ` seaweed, `µ` stove, `ø` round table, `¶` giant shell; `jahreszeit: meer` makes `g` sand, `wetter: blasen` lets bubbles rise; `tiere` also has a `fisch`; `hut: koch`.
- `art: freigeben` (`abenteuer-freigeben.js`): sharing a book (or any file). 4 to 9 `gaeste` (`wer` from `team`, all different, `sagt`, `rolle`, `darum`) come one after the other; the learner gives each the
  smallest role that is enough: kein, lesen, kommentieren or bearbeiten (at least three of them must occur). `buch` is the title on the book. Optional `zurueck` (`frage`, 3 to 5 `versionen` with `zeit` and `was`,
  newest first, one `gut: true`, `darum`): which older version to restore. `fertig`: the last text; `kulisse`: bibliothek, kueche, turm. One mistake still gives two points, two or three give one. Rules are
  tested in `assets/freigeben.test.js`.
- `art: wunsch` (`abenteuer-wunsch.js`): a wish for a genie who takes everything literally, like a prompt for an AI. `wer` (the one who needs something) says `bitte`; of the 5 to 9
  `saetze` (`text`, `art`: gut, privat or unnoetig, `folge` = what goes wrong, `bild` from the small things = what falls from the sky) the learner picks those that belong in the wish and corrects it
  until it is right (the third failed wish shows the solution). Then the genie (`geist`, both from `team`) gives his `antwort` (3 to 6 sentences: `text`, `grund`, `falsch: true` = made up), which is
  compared with the facts in `zettel`. `auftakt`, `erfuellt`, `fertig`: texts; `kulisse`: garten, laube, fest. One mistake still gives two points, two or three give one. Rules are tested in
  `assets/wunsch.test.js`. Map tiles of the garden colony: `Γ` garden gnome, `Φ` sunflower, `Π` giant pumpkin, `Λ` beans on poles.
- `art: bruecke` (`abenteuer-bruecke.js`): days of leave as planks over the sea of days. The scene has a Land (`code`, e.g. `NW`, and `land`, how the text names it), `von` (a Saturday) and `bis` (a Sunday, two to
  five weeks later), `bretter` (2 to 6) and 3 to 9 `tage` (`tag`, `name`, `darum`, `frei: true` for a legal holiday; the build knows the law and checks it). Step 1: tap the legal holidays; step 2: lay the planks on working
  days (not on those in `sperre`: day and reason) so that the longest chain of free days comes out, then walk; step 3: `zusatz` (`was`, three `wege` with `text`, `darum`, one `gut: true`). `fertig`: the last text; `kulisse`: ostern,
  mai, winter. One mistake still gives two points, two or three give one; the third failed walk shows the solution. Rules are tested in `assets/bruecke.test.js`. Map tiles of the feasts: `Ξ` giant egg, `Σ` lantern on a pole
  (glows in the evening), `Ψ` maypole; an island is grass `g` in open sea `3`; `wetter: konfetti`; `hut: narr` (fool's cap); `wesen` also has a `hase` and a `gans`.
- `art: schwaerzen` (`abenteuer-schwaerzen.js`): a letter for a computer that passes everything on. `wer` (from `team`) says `bitte`; of the 5 to 12 `teile` (`text`, `grund`, `weg: true` = private) the learner
  blacks out the private ones, no more and no less. Then the computer (`rechner`, from `team`) says `frage` and gives its `antwort` (3 to 7 sentences: `text`, `grund`, `falsch: true`), which is compared with the
  letter; last `dann` (`frage`, three `wege`, the right one first, `darum`): what to do now. `auftakt`, `fertig`: texts; `kulisse`: salon, keller, dach. One mistake still gives two points, two or three
  give one. Rules are tested in `assets/schwaerzen.test.js`. Map tiles: `Θ` washing machine, `Ж` dish antenna.
- `art: schneidern` (`abenteuer-schneidern.js`): a CV made to measure. `wer` (from `team`) says `bitte` and brings an advert (`stelle`, 5 to 8 `zeilen`: `text`, `art`: muss, kann or angebot, `grund`), which the learner
  sorts; then every one of the 2 to 4 `teile` (`wunsch`, three `wege`, the right one first, `darum`) gets the line for the CV that is honest and proves something. `auftakt`, `fertig`: texts; `kulisse`: atelier, stadt,
  kueche. One mistake still gives two points, two or three give one. Rules are tested in `assets/schneidern.test.js`. Map tiles: `Б` tailor's dummy, `Ц` rail with costumes; `umhang` and `maske` (colours) in `aussehen`
  make a superhero.
- `art: laufzettel` (`abenteuer-laufzettel.js`): the way through the offices. 2 to 5 `gruender` (`wer` from `team`, `sagt` = the idea, `braucht` = stations, `warum` = reasons by station, `danach`) come one after the other;
  the learner ticks exactly the stations this person needs: auslaenderbehoerde, foerderung, handwerksrolle, erlaubnis, gewerbeamt, finanzamt (always one of them). Give a reason also for stations people wrongly tick.
  `frage`, `auftakt`, `fertig`: texts; `kulisse`: wolken, strasse, abend. Every wrong or missing station counts; one mistake still gives two points, two or three give one. Rules are tested in
  `assets/laufzettel.test.js`. Map tiles: `Д` amphora, `Ю` marble statue.
- `art: mischpult` (`abenteuer-mischpult.js`): a mixing desk with one fader per person. 2 to 5 `lieder` (`titel`, `betrag`, `schritt` = step of a fader, `zettel` = 2 to 6 facts, `kanaele` = 2 to 4 people as `wer` from
  `team`, `hinweis`, `darum`) of two kinds: `art: gewinn` shares the profit `nach: anteile` or `einlagen` (each fader has a `teil`) or `koepfe` (all the same); `art: schuld` asks how much a creditor may demand from each person at most
  (`haftet`: voll, nichts or the part of the contribution that is still missing). Page and build work out the right positions. `frage`, `auftakt`, `fertig`: texts; `kulisse`: proberaum, wiese, buehne. Every wrong "Abspielen" whistles; one
  still gives two points, two or three give one; the third in a song shows the solution. Rules are tested in `assets/mischpult.test.js`. Map tiles: `Э` tower of loudspeakers, `Ф` drum kit, `Ш` tour bus (three or more side by side).
- `art: gruft` (`abenteuer-gruft.js`): three coffins, a bat brings the post. `faecher`: the names of the three coffins (who must pay, who decides, which of three things it is); 5 to 9 `faelle` (`wer` from `team`, `was` = the
  letter, `sagt`, `fach` 0 to 2, `darum`; every coffin must occur) go into the right one, `zettel` (up to 6 facts) stands beside them. Optional `rechnung` (`frage`, three `wege`, the right one first, `darum`) at the end. `frage`,
  `auftakt`, `fertig`: texts; `kulisse`: keller, garten, saal. One mistake still gives two points, two or three give one. Rules are tested in `assets/gruft.test.js`. Map tiles: `Ч` coffin, `И` tomatoes on a stake; `wesen` also
  has a `fledermaus`; `schal` (a colour) in `aussehen` is a scarf.
- `art: schalter` (`abenteuer-schalter.js`): three doors and a queue. `tueren`: the names of the three doors; 3 to 6 `kunden` (`wer` from `team`, `sagt`, `tuer` 0 to 2, `darum`, and `dann`: `frage`, three `wege`, the right one first,
  `darum`; every door must occur) come one after the other: first the right door, then the question when, how or with what. `zettel`: up to 6 facts. `frage`, `auftakt`, `fertig`: texts; `kulisse`: eis, tau, sommer. Creatures shrink a little
  with every mistake. One mistake still gives two points, two or three give one. Rules are tested in `assets/schalter.test.js`. `wesen` also has a `schneemann` (`farbe` = his scarf) and a `pinguin`.
- Pictures for a nursery: `wesen: monster` with `farbe` (any colour; it also decides about one, two or three eyes); map tiles `Ъ` tower of building blocks, `Й` giant slipper. Aliens: `wesen: alien` with `farbe`; tiles `Ы` ripe wheat, `Л` flying saucer (two free tiles on each side), `Я` desk full of buttons.
- `ende.enden`: several endings (`titel`, `text`, `tipp`, `szene` + `punkte`, `geholfen` = side quests); the first that fits is shown,
  the last one has no condition.
- `nebenaufgaben`: side quests (blue "?" over a person): somebody who is not the person of the scene asks for help, a thing is found or carried, thanks.
  `ende.epilog`: what became of everybody, depending on the points in a scene or the number of side quests.
- `karte`: rows of letters, one tile each (`maleWelt` draws them; people walk on `BEGEHBAR`). Places are `[column, row]`
  from 0. `helden` (choice of figure), `personen` (`steht`, `treff` = where the player stops, `nebenbei` = small talk
  outside a scene), `stufen` (levels from `ab` points), `entdeckungen` (hidden jokes and facts to tap;
  they only sparkle briefly, on purpose: finding them is part of the fun, so no hints or markers).
- `ende`: the texts of the last screen (`titel`, `ort`, `alle`). Rain, snow and leaves fall only outdoors. `klein: true` in
  `aussehen` draws a child, `hut` a helmet, pointed hat, crown, captain's or cowboy hat (`cowboy`), `troll: true` a troll; `wesen` a dragon, ghost (`farbe: rosa` for a pink one), will-o'-the-wisp, meadow people (`schnecke`, `ameise`, `grille`, `wespe`, `marienkaefer`, `muecke`), sea people (`krake`, `hai`, `krabbe`), robot, yeti, stork (`storch`), owl (`eule`), broom (`besen`), genie (`kannengeist`), garden gnome (`zwerg`), mole (`maulwurf`), old computer (`rechner`) or parrot (`papagei`).
- `szenen`: one talk each, with `uhr`, `auftrag`, `text`, three `antworten` worth 2, 1 and 0 points, each with a
  `wirkung`; `tipp` after a weak answer, `merke` (the rule), `satz` (the phrase the learner collects), optional `weiter`,
  `plaetze`, `treff`, `knopf`, `laune`. `{name}`, `{vorname}`, `{anrede}` stand for the chosen figure.
- **Nobody has to guess why points are missing:** a task hands `w.fertig(s, points, why)` the number of mistakes or a list of sentences, and the end screen shows it. A tap that counts as a mistake
  says ✗ at once, never ✓; what counts as a mistake stands in the instructions.
- Wrong answers are funny, never humiliating; nobody is laughed at for their origin or language.
- **On phones and computers** the running game fills the window (`.ab-voll`, `Vollbild`; owner's wish, for all games): a square picture that never
  changes its size, clock and buttons in a column beside it, below it (on a computer to its right) the text, the only part that scrolls; the main button sticks to its bottom.
  ✕, Esc or the back button leaves, "Weiterspielen" returns. A phone on its side shows the text beside the picture. So own pictures of tasks must work
  as a square too (`b` = `h`). What a tap adds (answer, reason) scrolls into view by itself (`folgeNeuem` in `Vollbild`; `browser.cjs` checks it); better still, it
  takes the place of the tapped button. The main button never sits over something the learner must see first. Only a tablet held upright keeps the game in the page.
  **No scrolling on a 16:9 computer:** measure is a window of 1366 × 625 (small laptop with the bars of browser and system). Talks fit there completely; a new task uses the
  width beside the picture (rules at the end of `style.css`), and only long explanations may scroll. The condition for `Vollbild` stands in `abenteuer-bildschirm.js` and `style.css`: change both.
  Keep texts short: a talk with its three answers should fit one screen.
- Mouse, touch, arrow keys and Enter work; a button walks to the next person, so nobody has to find the way.
- Sounds (`abenteuer-ton.js`): short tones made by the browser, no files. `ton(name)` in the engine, `w.ton(name)` in tasks;
  the button 🔊 in the head line switches them off for the open page. A sound only repeats what the page also shows.
- **Saved game** (`abenteuer-stand.js`): after every scene the browser keeps figure, next scene, points and finds (`spiel-stand:<path>`); the start of the game then offers
  "Weiterspielen" and "Spielstand löschen". A scene that was left in the middle starts again. The end of the game deletes it. A new kind of lasting state (`z.…`) belongs into
  `packe` and `lies` there, with a test. Without JavaScript the story is there as text.

**Tips and help languages** (`worttipps: true` in the front matter of an article or a step lesson with a "Wörter" section).
- Every glossary word is underlined at its first use in a section. Mouse over, tap or Enter shows meaning, example,
  pronunciation and sound from the word list of the page. Other forms (`Verspätungen`) go into `formen` in `woerter.yaml`.
- Extra tips in the text: `[Kaffeeküche]{#t-kaffee .plus art="spass" text="…"}`; `art` is `wissen` ("Wussten Sie das?"),
  `tipp` or `spass`. Facts in them are checked like all others.
- "Hilfe in meiner Sprache": Ukrainian, Arabic, Persian, Turkish, Bulgarian, Romanian, Polish, Kurdish (Kurmanji); no
  Russian. The German text stays; the translation of words, tips, "Kurz gesagt", buttons and game help appears next to it.
- `site/woerter.yaml` holds what all pages share, `<slug>.sprachen.yaml` the rest (`kurz`, `plus`, `spiel` per
  language). The build stops when a translation is missing, and writes one `hilfe-<code>.json` per language, loaded only
  when chosen. Translations are written in advance, never fetched from a service; the page says a computer made them.

**English version** (`<slug>.en.md`; the owner wants it for `lebenslauf-verbessern` only, so do not make more unasked). It appears at `/artikel/<slug>/en/` with its own quiz (`<slug>.en.quiz.json`), game
(`<slug>.en.abenteuer.yaml`) and teacher view; a link under the title leads from one language to the other.
- **Change both together:** the build stops when sections (`{#ids}`), pictures, prompts, exercises or notes of the two do not match.
- Simple English. The CV itself stays German: samples and example lines are German (`{lang=de}`, `::: muster`) with the English meaning; the glossary explains German words in English.
- The labels of the site come from `site/englisch.yaml` (build and `assets/englisch.js`, which translates what other scripts write). `browser.cjs` reports every German label it sees on the English page.

**Worksheets and tests** (`<slug>.druck.yaml` next to a lesson with a game; also next to a step lesson; the owner wants one for every
lesson). The teacher view links to `…/<slug>/teacher/druck/`: the teacher says how many people are there and prints
**one document**; the solutions stand on the same page and look like the answer strip.
- **Made in advance:** the build mixes ten fixed versions; worksheet 3 belongs to test 3 ("Variante 3"). The browser only picks as many as needed (from person 11 on the ten
  come again in a fixed mixed order, `FOLGE` in `druck.js`; each solution names its people). Nothing is made on the server, nothing is stored or sent.
- **Words on the paper:** the test is called "Lernkontrolle", its versions "Variante n" (never "Test"). The strip shows the topic in small print,
  so the teacher knows later what it belongs to.
- **Paper:** 2, 4 or 6 full pages per person, never an odd number and never an empty page, so double-sided printing is always right. Now 4:
  worksheet (2 pages) and test (1 page + puzzle on its back; the last 70 mm behind the strip stay free). The pages of one
  person lie together: worksheet 1, test 1, worksheet 2, test 2 … (owner's wish: no sorting after printing).
- **Questions:** very simple language, little text per page. A/B/C, yes/no, or one word, phrase or number; never an open text (people let an AI
  write it). All answers of the test go into the strip at the bottom, the only part that is handed in. No theory: the QR code leads to the lesson.
- **Worksheet:** 1 what do you think (no phone), 2 decide or work out, 3 check, 4 find words in the lesson; 2 to 4 give the letters of a nine-letter
  word that appears in the game; 6 a cheat sheet that is allowed in the test. So the worksheet is worth doing, and one look at the word checks it.
- **Content file:** `blatt` (`wissen`, `rechnen`, `wahl`, `suche`, `woerter`, `spickzettel`), `raetsel` (at least 12 words) and `test`: `abc` (6 places),
  `janein` (4), `wort` (5), with 5 questions per place that ask for the same skill. People are ids from the game. Take new cases, not the
  questions of the online quiz. The comments in the example explain each list.
  **Adults, not pupils** (owner's wish): task 2 is never plain arithmetic. People decide or judge something real on the topic (example: `echt-oder-fake`); numbers only where the rule
  itself is the point (deadlines, notice periods).
  `rechnen` need not be numbers: any short result fits ("8 Tage", "Amt für Ausbildung"), different for the three people of a version. `balken` and `zahl` are optional.
- **While writing:** `.venv/bin/python site/tests/druck_entwurf.py <file>` checks a draft in seconds and names the word answers that other questions give away.
- **The build stops** when two tests of 1–5 or 6–10 would share a question, a question gives away another answer, a word answer is longer than 19 letters, the right answer is
  too often the longest, the letters do not give the word, or a word is not in the game or in its section. `test_druck.py` works out the numbers of a lesson
  again (add a class for each lesson with numbers), `browser.cjs` prints and looks for pages that are too full.
- The solutions are hidden like the rest of the teacher view, not secret: for practice, not for graded exams.

**Animations.** Content below the first screen slides in, quiz answers pop or shake, steps in order exercises glide to
their new place (arrows, dragging, "Neu mischen"), and top results get confetti.
Everything respects "reduce motion" and uses only opacity and transforms.

The live server sends a Content-Security-Policy: no inline scripts and nothing from other domains. JavaScript
belongs in `site/assets/`; images are stored in the repository.

## Adding an article from photos (the main recurring task)

The owner sends photos of a handout (often several per day; several pages can be ONE text with its exercises).
1. Work out which pages belong together. If unsure, ask.
2. Create `site/content/artikel/<slug>.md`. The slug equals the file name. Front matter:
   - `title`, `slug`;
   - `thema`: must be listed in `site/themen.yaml`; visitors do not see it, so reuse a topic;
   - `datum`: the day the owner **sent** the photos, as `"YYYY-MM-DD"` (not the day you process them);
   - `reihenfolge`: whole number, the handout's position among those sent that day;
   - `stichwoerter`: a list, used by the search;
   - `kurz`: 1–2 sentences;
   - `quelle`.
3. Write the content **in your own words**, never as a verbatim copy (copyright). The goal is that every nuance is
   understood. Words the owner crossed out or underlined are hints, not text.
4. Follow the structure of `brutto-und-netto.md`:
   - a `::: kurz` box ("Kurz gesagt");
   - short sections with `{#ids}`;
   - **anything not in the handout goes into a `::: ergaenzung` box**. Extend only within reason, not a Wikipedia
     article;
   - a "Wörter" glossary as a definition list (article + plural, simple explanation, example sentence), each term
     with a pronunciation hint: `**die Fachhochschulreife** [**Fach**·hoch·schul·rei·fe]{.aussprache}` (syllables
     split by `·`, the stressed one bold). Put the same hint after the first use of a hard word in the text. The build
     hides it from screen readers, the read-aloud and the search;
   - long glossaries: about 12 key words first, the rest folded in
     `<details class="weitere-woerter"><summary>Weitere Wörter (n)</summary> … </details>`;
   - "Fragen zum Text": the handout's questions as `<details><summary>question</summary>answer</details>`.
   - "Quellen" at the end: links to official or reliable sources (gesetze-im-internet.de, federal ministries,
     Bundesagentur für Arbeit, familienportal.de, Verbraucherzentrale, DGB). Check every URL answers 200 before
     publishing. Facts from these sources may extend the article (in `::: ergaenzung` boxes).
5. Write the quiz `site/content/artikel/<slug>.quiz.json` in Quiz Forger's format (importable at
   quiz.ruslanlomaka.org): `{"title", "questions": [{"question", "answers": [{"text", "correct"}], "explanation",
   "sources": [{"title", "url"}]}]}`. About 10 questions, 3 answers, exactly one correct, wrong answers plausible,
   a short explanation for each. The build refuses articles without a valid quiz; the page shuffles questions and
   answers on every load. Wrong answers are real misconceptions (old deadlines, swapped numbers, similar terms), never
   jokes. Do not let length or words like "immer", "nur", "nie" give the answer away: across all quizzes the correct
   answer is the longest in about a third of the questions.
6. Teacher notes (`::: notiz`, see "Site"): a short plan right after "Kurz gesagt" (opening question, order, what to
   stress), and after every picture a numbered script for explaining it (what to point at, what to say, one question
   with its answer). Simple German the owner can read aloud. There is no projector: learners look at the picture on
   their own phone, so notes say "Alle schauen auf die 1", never "Zeigen Sie auf …".
7. Exercises (` ```uebung `, see "Exercises") right before "Wörter", using facts from the text: one that practises the
   text, and one "Neue Fälle: …" with everyday situations that are not in the text (transfer), including a classic
   mistake where there is one.
   Every hard word used in the text (Handelsregister, Sperrzeit …) gets a glossary entry; deadlines go into "Kurz gesagt".
8. Pictures: the owner wants information shown visually, so give every article at least one own drawing (see
   "Pictures" below), never photos of the handout. Put them in `site/content/artikel/bilder/`.
9. Add the slug to one area of `site/programm.yaml` (replace its `bald:` entry if there is one), and add a sentence with a
   link in one or two older pages where it helps.
10. Build, check, commit, push. Lists, search, "Mehr aus …" and previous/next update by themselves.

**Series.** Articles that build on each other form a series: add `serie: "<name>"` and `teil: <1, 2, 3 …>` to the
front matter.
- The build checks the numbering (no gaps or doubles) and that all parts share one `thema`.
- The page shows a folded series box under the title, a "Weiter mit Teil n" button after the quiz; lists
  show "Teil n von m".
- Slugs carry no part numbers: the order may change, URLs may not.
- Current series: "Rund um die Kündigung" (Arbeitsrecht, 3 parts), "Eine Firma gründen" (Selbstständigkeit, 5 parts),
  "Bildung in Deutschland" (Bildung & Beruf, 3 parts: bildungssystem → bildungswege → ausbildung-anerkennung-foerderung).
- **Running case:** `::: fall` boxes tell one invented person's story across pages ("Der Fall Frau K.", 4 parts:
  abmahnung → kuendigungsschutz → kuendigung-einfach-erklaert → lesson ki-im-alltag), each with an anchor
  `<p id="fall-frau-k"></p>`, a question in `<details>` and a link to the next part.

**Articles not based on a handout** (the owner asks for a topic):
- `datum` is the day of the request; `quelle: "Eigene Lektion auf Wunsch der Kursleitung, …"`.
- There is no handout text to separate from additions, so use no `::: ergaenzung` boxes; use `::: info` for tips
  and `::: achtung` for warnings. Put deadlines and "what to do now" in an `::: achtung` box near the top.
- Keep each part short for B1 readers: about 10 glossary words, 5 own questions, 10 quiz questions; split a big
  topic into a series instead of writing one long article (unless the owner asks for one article).
- **Numbered sections in an article:** `abschnittsnummern: true` in the front matter gives the article the
  numbers and quick navigation of lessons (slim bar at the bottom on phones, on wide screens a list on the left and the
  section on screen in a slim bar at the top), without progress rings or Hilfe-Ampel. All sections are numbered in
  reading order: the text (with Wörter and Fragen zum Text), then Vorlagen, Quiz, Quellen. Use it for long articles
  that are taught in class ("Wir sind bei 6"). Example: `vorstellungsgespraech.md`.
- **Printouts and tasks work in articles too:** front matter `dateien` (same format as for lessons, files in
  `materials/<slug>/`) adds a "Zum Ausdrucken" box before the quiz; `::: prompt` and `::: vorlage` get a copy
  button; tasks use `<p class="zeit">` like lessons. Example: `vorstellungsgespraech.md`.
- **Forms get an online version, other printouts do not:** a printout people write in (form, checklist,
  worksheet) adds `online:` to its `dateien` entry, a Google Docs "make a copy" link
  (`https://docs.google.com/document/d/<id>/copy`; the build accepts nothing else, and only in articles). The box
  is then called "Vorlagen": each form offers two clearly labelled ways, "Auf Papier" (PDF, print, pen) and
  "Am Handy oder PC" (own copy in Google Drive, Google account needed), followed by step-by-step instructions.
  Printouts only for reading or cutting out stay PDF only, under "Nur zum Ausdrucken". The masters live in the owner's
  Drive folder "Compi Dompi GmbH", one subfolder per topic ("Vorstellungsgespräch – Vorlagen",
  "Kommunikation im Job – Vorlagen", "Bildungssystem – Vorlagen", "Lebenslauf – Vorlagen", "Arbeitsvertrag – Vorlagen",
  "Briefe von Behörden – Vorlagen", "Feste und Traditionen – Vorlagen"): inherited sharing is off (course members are editors of the parent folder),
  anyone with the link can view, only the owner edits. Change a master there, not
  by re-creating it, so the links stay the same; keep the PDF in `materials/` in step with it.

**Batches of photos.** The owner sends groups of photos and says when to start. Then:
- first save one own-words note per handout in `entwuerfe/NN-<slug>.md` and push it (photos in the chat may
  not be available later);
- work slowly to save the owner's usage limits: about 3 articles per 5 hours, one push per batch;
- delete each note when its article is published.

## Adding a step lesson

Create `site/content/edv-kurs/<slug>.md` like `bewerbung-auf-knopfdruck.md` and add the slug to `site/programm.yaml`.
- **Front matter:**
  - required: `title`, `slug`, `datum` (the day it is added), `kurz`;
  - optional: `untertitel`, `dauer`, `niveau`, `ziele`;
  - downloads: `dateien` and `lehrkraft` (lists of `datei`, a path from the repo root, plus `titel` and `text`),
    and `paket` (one ZIP made of several files).
- **Body:** steps go in `::: schritte` blocks (numbered lists); the boxes are `::: kurz`, `::: info` and
  `::: achtung`; `::: vorlage` is a text to copy (e-mail template) with a copy button.
- **Teacher notes:** as for articles (`::: notiz`): a plan after "Kurz gesagt", a note after every picture and tips
  for every task right after its heading (goal, how to run it, typical problem, one question with its answer).
  The plan is a realistic timetable (signing in takes 25 minutes) with "Wenn die Zeit knapp ist" (what to drop first,
  what never), a minimum goal for everyone, and "Lotsen" (fast learners help others first).
- **Tasks** (as in `ki-spielplatz`): heading, `<p class="zeit">15 Minuten</p>`, instructions, a `::: prompt` box (example
  prompt with a copy button), "Das lernen Sie", and a `::: profi` box (optional challenge in small print).
- **Stille Post** (`ki-spielplatz`, ` ```stillepost ` block, YAML): `saetze` are suggested sentences (30, each at least
  `mindestens` characters, default 50; two thirds contain funny long words, and the first one, with
  "Eierschalensollbruchstellenverursacher", is always among the first suggestions; in long words `|` marks the parts,
  shown as soft hyphens and removed from the copied text); `vorlage` is the prompt for the game leader with `{satz}`, `{1}`, `{2}`, `{3}`;
  `gruppen` are three language families; `start` is the link to the game leader (Gemini). On the page:
  1. pick one of three suggestions (🎲 for others) or type an own sentence; a bar fills up to the minimum, and
     addresses, e-mail addresses or phone numbers block the button;
  2. "Prompt kopieren" stays locked until then; it copies the prompt with the sentence and three random languages
     (one per family, random order, 🎲 for others);
  3. "Gemini öffnen"; 4. Strg + V, Enter.
  Gemini starts right away with round 1 (ChatGPT, Copilot, Vibe, Duck.ai), shows "Schritt n von 5" and explains
  the result at the end. Any change after copying asks for a new copy.
- **Quiz (optional):** `site/content/edv-kurs/<slug>.quiz.json`, same format as for articles. With `"mode": "test"`,
  learners answer everything first. "Auswerten" then shows the score, a title, strengths and weak areas, and every
  mistake explained. Each question names an `"area"`, and `"areas"` maps each area to a tip. A test keeps its
  question order ("Frage 7"). `"nachlesen": "#id"` or `"<lesson-slug>#id"` links each mistake to the section to read
  up; the build checks the section exists.
- **Files:** lesson files live in `materials/<lesson>/`.

## Hosting and CI/CD

The owner's Raspberry Pi serves the site behind a Cloudflare Tunnel (route `edv.ruslanlomaka.org` →
`http://localhost:8090`).
- `.github/workflows/deploy.yml`:
  - **build** runs on every push and on pull requests to `main`.
  - **deploy** runs only from `main` (and manually). It works in this order:
    1. connects over Tailscale (`tag:ci`) and SSH;
    2. checks that port 8090 is free or already ours;
    3. uploads to `~/projects/kursmaterial` and runs `docker compose up -d --force-recreate --pull always`;
    4. checks `/`, `/artikel/` and `/edv-kurs/`.

    If the new version does not answer, it restores the previous `html/`, `compose.yaml` and `nginx.conf` and fails.
  - Actions are pinned by commit SHA; Dependabot proposes updates monthly.
  - Secrets: `TS_OAUTH_CLIENT_ID`, `TS_OAUTH_SECRET`, `PI_HOST`, `PI_USER`, `PI_SSH_PRIVATE_KEY`.
- `deploy/compose.yaml`:
  - its own compose project (`kursmaterial`), so it never touches other containers on the Pi;
  - non-root nginx on `127.0.0.1:8090`;
  - read-only file system, no capabilities, limits on CPU, memory and processes.
- Actions logs are public: never print secrets, IP addresses or web server access logs.

**GitHub Pages:** while the Pi is down, `edv.ruslanlomaka.org` is served by GitHub Pages from this repository
(Pages source: `main`, folder `/docs`; the custom domain is set in the repository's Pages settings, which keeps
`docs/CNAME`).
- `python3 site/pages.py` rebuilds `docs/` for the domain root; `KURS_HOSTING=github-pages` makes the
  Datenschutzerklärung and `/hinweis/` describe GitHub Pages instead of the Pi. With `PIPER_MODEL` set it includes the
  recorded glossary words. `.git` and `CNAME` in the target are kept.
- Run it and commit `docs/` together with every content change; otherwise the live site stays old.
- `--basis /EDF_AGP_KURS --ziel <folder>` builds a copy served under a sub-path instead.
- On GitHub Pages, GitHub, not the owner, logs visitors' IP addresses; the texts there say so.

## Privacy promises (keep them true)

The notice (dialog + `/hinweis/`, text in `HINWEIS_PUNKTE` in `build.py`) promises:
- no accounts, forms, cookies, tracking, analytics, e-mails or external scripts;
- inputs stay in the browser: lesson progress (ticks, solved exercises, sections marked done, and its summary for the
  start page), an unfinished game (figure, next scene, points, finds), the date the notice was last seen, when the app popup was last seen (or that the app is there) and the chosen help language, in `localStorage`; in the
  installed app also the opened pages, in Cache Storage; for teachers, until the tab is closed, that the
  password was right, in `sessionStorage`;
- no access logs on the server (`access_log off` in `deploy/nginx.conf`);
- only public information, no legal advice, no personal or confidential data about real people or companies.

Any change that would break one of these promises must also change the notice text, and needs the owner's OK.

Legal pages: `/impressum/` and `/datenschutz/` are built from `site/betreiber.yaml`, which holds the owner's name,
address and e-mail (`name`, `strasse`, `ort`, `email`, optional `telefon`). The build fails without that file; deploy
health checks include `/impressum/`. This file is the only allowed personal data in the repository, and only the
owner provides its values. The Datenschutzerklärung describes the real setup (`build_rechtliches` in `build.py`).
Update it together with any change to hosting, browser storage, external services or logging.

**Caching (nginx):** HTML pages send `Cache-Control: no-cache`. Files requested with `?v=<hash>` (assets and drawings)
are cached for one year. The Content-Security-Policy header stays on every response.

## Open points

- The owner still decides whether the programme and employer may be named in public files: the day plan PDF and
  the repository name mention them.
