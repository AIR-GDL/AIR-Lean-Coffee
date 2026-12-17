## Why

Every board is addressed by a random 10-character nanoid (`/x7Qp2kLm9a`). Teams want a readable link such as `/air-gdl` that they can share and remember, and nothing today lets them choose one.

## What Changes

- Board admins can set a custom link (slug) for a board. The link is validated the same way on the client and the server: lowercase letters, digits and single hyphens, 3 to 40 characters, with reserved route names blocked.
- Availability is checked live against the database, both when a board is created (optional "Custom link" field) and in board settings ("Board link" section, with copy-link and a note that old links redirect).
- Changing the link keeps the previous links in `previousSlugs` (capped at 10). Old links keep working: they resolve to the board and the board page replaces the URL with the current one.
- Open board pages receive a `board-updated` real-time event and move to the new URL.
- Recent boards in the command menu follow the board when its link changes.
- Other collections keep referencing boards by `_id`, so a link change only touches the `Board` document.
- Release 5.1.0 with a CHANGELOG entry.

## Impact

- `src/models/Board.ts`, `src/types/index.ts`
- `src/lib/boardSlug.ts` (new, shared by client and server), `src/lib/server/boardSlugs.ts` (new)
- `src/app/api/boards/slug-availability/route.ts` (new), `src/app/api/boards/route.ts`, `src/app/api/boards/[slug]/route.ts`, plus every route that resolves a board by slug (`join`, `admins`, `wiki`, `wrapped`, `report`, `boardAccess`)
- `src/lib/realtime.ts`, `src/lib/api.ts`, `src/lib/boardUsage.ts`
- `src/hooks/useBoardSlugAvailability.ts` (new), `src/components/BoardLinkField.tsx` (new), `CreateBoardDialog.tsx`, `ManageBoardAdminsDialog.tsx`, `src/app/[boardSlug]/page.tsx`
- `package.json`, `src/lib/version.ts`, `CHANGELOG.md`
