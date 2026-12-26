# Printouts: Der Lebenslauf

Two A4 forms for the lesson `site/content/artikel/lebenslauf.md`, offered in its "Vorlagen" box (front matter `dateien`).
German, simple language (B1).

| File | Pages | Purpose |
|---|---|---|
| `meine-stationen.pdf` | 1 | Task A: collect all jobs, courses and school years with month and year, number them, find the gaps |
| `mein-lebenslauf.pdf` | 2 | Task B: draft of the CV with all parts in the right order and a checklist |

## Online versions (Google Docs)

Both forms also exist as editable Google Docs in the owner's Drive folder "Compi Dompi GmbH" › "Lebenslauf – Vorlagen" (anyone
with the link can view; only the owner can edit). The lesson links to their `/copy` addresses, so learners get their own copy.
The online CV is a real template without tables, so that computer programs can read it; its last block explains how to use it and
is deleted before sending. When a text changes, change it in both places.

## Rebuilding

Edit the texts in `generator/erstellen.cjs`, then run from the repository root (needs Node and Playwright with Chromium):

```bash
node materials/lebenslauf/generator/erstellen.cjs
```

Check the number of pages (`pdfinfo`), and commit the PDFs: the site build copies them as they are.
