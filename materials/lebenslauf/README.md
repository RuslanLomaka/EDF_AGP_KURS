# Printouts: Der Lebenslauf, Lebenslauf verbessern

A4 forms for two lessons, offered in their "Vorlagen" box (front matter `dateien`). German, simple language (B1); the forms of
the second lesson also in English, for its English version.

| File | Pages | Purpose |
|---|---|---|
| `meine-stationen.pdf` | 1 | Task A: collect all jobs, courses and school years with month and year, number them, find the gaps |
| `mein-lebenslauf.pdf` | 2 | Task B: draft of the CV with all parts in the right order and a checklist |

For `site/content/artikel/lebenslauf-verbessern.md` and its English version `lebenslauf-verbessern.en.md`:

| German | English | Pages | Purpose |
|---|---|---|---|
| `mein-karriereprofil.pdf` | `career-profile-en.pdf` | 2 | the document behind the CV for the learner's AI assistant (no name, no address) |
| `meine-erfolge.pdf` | `achievements-en.pdf` | 1 | Task A: from duty to achievement |
| `anzeigen-check.pdf` | `advert-check-en.pdf` | 1 | Task B: must, nice to have, proof, keywords |

## Online versions (Google Docs)

All forms also exist as editable Google Docs in the owner's Drive folder "Compi Dompi GmbH" › "Lebenslauf – Vorlagen" (anyone
with the link can view; only the owner can edit). The lesson links to their `/copy` addresses, so learners get their own copy.
The online CV is a real template without tables, so that computer programs can read it; its last block explains how to use it and
is deleted before sending. When a text changes, change it in both places.

## Rebuilding

Edit the texts in `generator/erstellen.cjs`, then run from the repository root (needs Node and Playwright with Chromium):

```bash
node materials/lebenslauf/generator/erstellen.cjs                 # or add names: … erstellen.cjs meine-erfolge achievements-en
```

Check the number of pages (`pdfinfo`), and commit the PDFs: the site build copies them as they are.
