## Context

Board lookups are scattered: `Board.findOne({ slug })` appears in the board API, joins, admins, wiki, wrapped and report routes and in `getBoardAccess`. Real-time events travel on `lean-coffee-<boardId>`, so a slug change does not affect channels. Client recents are stored in `localStorage` keyed by slug.

## Decisions

- **One validation module.** `src/lib/boardSlug.ts` has no server imports. It exports the pattern, length limits, reserved words, `normalizeBoardSlug` and `validateBoardSlug`. The client uses it for instant feedback. The server runs it again at the route boundary.
- **Reserved words come from `src/app/`.** Every top-level route folder (`api`, `bugs`, `dashboard`, `forgot-password`, `history`, `reset-password`, `sign-in`, `sign-up`, `verify-email`) plus `admin`, `settings` and `new`. `default` is not reserved.
- **Shared lookup helper.** `findBoardBySlug(slug)` in `src/lib/server/boardSlugs.ts` looks up the current slug first and then `previousSlugs`. Every route that resolves a board by slug uses it, so old links work everywhere.
- **Availability.** `isBoardSlugAvailable(slug, excludeBoardId?)` is unavailable when another board has the slug as `slug` or in `previousSlugs`, or when the slug is reserved. The PATCH route also relies on the unique index on `slug`, and maps E11000 to 409.
- **previousSlugs.** The old slug is pushed to the front, the new slug is removed from the list, duplicates are removed and the list is capped at 10. It is written with `$set` after computing the list in code, because MongoDB rejects `$pull` and `$push` on the same field in one update.
- **Real-time.** `EVENTS.BOARD_UPDATED = 'board-updated'` is published by the PATCH route on the board channel with `{ slug }` when the slug changes. The board page subscribes with `useBoardChannel` and calls `router.replace` to the new slug. It is a server-only event, so it is not added to `CLIENT_EVENTS`.
- **Old links.** The board page compares the resolved board's `slug` with the URL and calls `router.replace` when they differ. The page then records the visit under the current slug.
- **Recents.** `renameBoardUsage(oldSlug, newSlug)` moves the local entry. The settings dialog calls it after a successful save. Visits are recorded under the resolved slug.
- **Shared UI.** `useBoardSlugAvailability` debounces 400 ms and calls `GET /api/boards/slug-availability`. `BoardLinkField` renders the input with the status line and is used by both dialogs.

## Risks

- The per-browser timer state is keyed by slug (`lean-coffee-timer-<slug>`). A running timer on another device or browser is not moved to the new link. Accepted for this release.
- Existing nanoid slugs may contain uppercase letters or underscores. They keep working because lookup is by exact value. Only new custom links must match the pattern.
