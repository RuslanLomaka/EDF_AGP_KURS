# Printouts: Feste und Traditionen

Two A4 forms for the lesson `site/content/artikel/feste-und-traditionen.md`, offered in its "Vorlagen" box (front matter
`dateien`). German, simple language (B1).

| File | Pages | Purpose |
|---|---|---|
| `mein-festkalender.pdf` | 2 | Task A: all months of 2027 with the nationwide holidays, room for the holidays of the Land, own feasts and leave; on the back three "bridges" to plan |
| `aushang-treppenhaus.pdf` | 1 | Task C: notice for the stairwell before a party |

## Online versions (Google Docs)

Both forms also exist as editable Google Docs in the owner's Drive folder "Compi Dompi GmbH" › "Feste und Traditionen – Vorlagen"
(anyone with the link can view; only the owner can edit). The lesson links to their `/copy` addresses, so learners get their own
copy. When a text changes, change it in both places.

**Every autumn:** change the year and the dates in the generator (`JAHR`, `MONATE`, the box "Gute Brücken"), in the Google Doc and in
the lesson (table of the year, bridges, feasts of other religions, `jahre:` of the ` ```feiertage ` block).

## Rebuilding

Edit the texts in `generator/erstellen.cjs`, then run from the repository root (needs Node and Playwright with Chromium):

```bash
node materials/feste/generator/erstellen.cjs
```

Check the number of pages (`pdfinfo`), and commit the PDFs: the site build copies them as they are.
