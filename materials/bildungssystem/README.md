# Printout: Das Bildungssystem in Deutschland

One A4 form for the lesson `site/content/artikel/bildungssystem.md`, offered in its "Vorlagen" box (front matter
`dateien`). German, simple language (B1).

| File | Pages | Purpose |
|---|---|---|
| `mein-bildungsplan.pdf` | 1 | Task A: What can I already do, what is my goal, my next three steps, who can help |

## Online version (Google Docs)

The form also exists as an editable Google Doc in the owner's Drive folder "Compi Dompi GmbH" ›
"Bildungssystem – Vorlagen" (anyone with the link can view; only the owner can edit). The lesson links to its `/copy`
address, so learners get their own copy instead of editing the master. When a text changes, change it in both places.

## Rebuilding

Edit the texts in `generator/erstellen.cjs`, then run from the repository root (needs Node and Playwright with Chromium):

```bash
node materials/bildungssystem/generator/erstellen.cjs
```

Check that the PDF still has one page (`pdfinfo mein-bildungsplan.pdf`), and commit it: the site build copies it as it is.
