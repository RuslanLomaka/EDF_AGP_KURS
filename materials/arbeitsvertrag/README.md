# Printouts: Vertrag und Lohn (`arbeitsvertrag-und-lohnabrechnung`)

Two A4 forms for the lesson `site/content/artikel/arbeitsvertrag-und-lohnabrechnung.md`, offered in its "Vorlagen" box (front
matter `dateien`). German, simple language (B1).

| File | Pages | Purpose |
|---|---|---|
| `mein-vertrags-check.pdf` | 2 | Task A: twelve questions to a contract, own hourly wage, good phrases, when not to sign |
| `mein-stundenzettel.pdf` | 2 | Time sheet for one month; on the back the check of the payslip in five steps |

The minimum wage in both forms and in the lesson is the one from 1 January 2027 (14,60 €). It changes with every decision of the
Mindestlohnkommission: then change the lesson, its quiz, the PDFs and the Google Docs together.

## Online versions (Google Docs)

Both forms also exist as editable Google Docs in the owner's Drive folder "Compi Dompi GmbH" › "Arbeitsvertrag – Vorlagen" (anyone
with the link can view; only the owner can edit). The lesson links to their `/copy` addresses, so learners get their own copy.
When a text changes, change it in both places.

## Rebuilding

Edit the texts in `generator/erstellen.cjs`, then run from the repository root (needs Node and Playwright with Chromium):

```bash
node materials/arbeitsvertrag/generator/erstellen.cjs
```

Check the number of pages (`pdfinfo`), and commit the PDFs: the site build copies them as they are.
