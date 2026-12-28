# Printouts: Briefe von Behörden

Two A4 forms for the lesson `site/content/artikel/briefe-von-behoerden.md`, offered in its "Vorlagen" box (front matter
`dateien`). German, simple language (B1).

| File | Pages | Purpose |
|---|---|---|
| `mein-brief-check.pdf` | 2 | Task A: five questions to one letter; on the back notes and phrases for a phone call and a check before answering |
| `meine-fristen.pdf` | 1 | List of all letters and deadlines for the fridge door |

## Online versions (Google Docs)

Both forms also exist as editable Google Docs in the owner's Drive folder "Compi Dompi GmbH" › "Briefe von Behörden – Vorlagen"
(anyone with the link can view; only the owner can edit). The lesson links to their `/copy` addresses, so learners get their own
copy. When a text changes, change it in both places.

## Rebuilding

Edit the texts in `generator/erstellen.cjs`, then run from the repository root (needs Node and Playwright with Chromium):

```bash
node materials/behoerdenbriefe/generator/erstellen.cjs
```

Check the number of pages (`pdfinfo`), and commit the PDFs: the site build copies them as they are.
