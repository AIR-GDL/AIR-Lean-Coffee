# Proposal

## Why

Discussed topics end up in a flat history. Teams lose what they decided, and there is no way to organize past conversations or take them out of the app as documentation.

## What Changes

- A Wiki view per board lists every discussed topic as a page, with search.
- Pages can be filed into collections (name, description, color). Any board member can create and edit collections; only board admins can delete one, and its pages move to Unsorted.
- Each page has rich-text "Notes and outcomes" that any member can edit, with who edited it last and when.
- Export one page as Markdown with YAML front matter, a collection as a ZIP, or the whole wiki as a ZIP with one folder per collection and a README index. Export runs in the browser.
- New model `WikiCollection` (board-scoped, unique name per board). `Topic` gains `wikiCollectionId`, `wikiNotes`, `wikiUpdatedAt` and `wikiUpdatedBy`, all optional with defaults, so no migration is needed.
- Routes under `/api/boards/[slug]/wiki` check membership in the database through a shared `getBoardAccess` helper, accept only known fields, and sanitize notes on the server.

Out of scope: real-time sync of wiki edits (planned with the per-board Pusher work), page history, and importing Markdown.

## Capabilities

### New Capabilities

- `board-wiki`: A board knowledge base of discussed topics with collections, notes and Markdown export.
