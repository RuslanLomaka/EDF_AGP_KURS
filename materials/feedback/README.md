# Printouts: Feedback geben und annehmen

Two A4 forms for the article `site/content/artikel/feedback.md`, which offers them in its "Vorlagen" box (front
matter `dateien`). German, simple language (B1). All names and situations are invented.

| File | Pages | Purpose |
|---|---|---|
| `feedback-vorbereiten.pdf` | 1 | Prepare one piece of feedback: observation, effect, wish, question, and a short check list |
| `beobachtungsbogen-feedback.pdf` | 1 | Task B: observation sheet for the role play (giving and receiving feedback), one per round |

## Online versions (Google Docs)

Both forms also exist as editable Google Docs in the owner's Drive folder "Compi Dompi GmbH" ›
"Kommunikation im Job – Vorlagen" (anyone with the link can view; only the owner can edit). The article links to
each doc's `/copy` address, so learners get their own copy in their Drive instead of editing the master. The docs
are built for typing (empty table cells, clickable checkboxes) rather than as a copy of the PDF layout. When a text
changes, change it in both places.

## Rebuilding

The PDFs are generated. Edit the texts in `generator/erstellen.cjs`, then run from the repository root (needs Node
and Playwright with Chromium):

```bash
node materials/feedback/generator/erstellen.cjs
```

Check that each PDF still has one page (`pdfinfo <file>.pdf`), and commit the PDFs: the site build copies them as
they are.
