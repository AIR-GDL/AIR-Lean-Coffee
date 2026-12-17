## 1. Shared validation and data
- [x] 1.1 Add `src/lib/boardSlug.ts` with the pattern, limits, reserved words, normalization and validation
- [x] 1.2 Add `previousSlugs` (indexed, default []) to the Board model and `IBoard`
- [x] 1.3 Add `src/lib/server/boardSlugs.ts` with `findBoardBySlug` and `isBoardSlugAvailable`

## 2. API
- [x] 2.1 Add `GET /api/boards/slug-availability` (session required)
- [x] 2.2 Accept `slug` in `PATCH /api/boards/[slug]` with admin check, availability, E11000 handling and `previousSlugs` update
- [x] 2.3 Publish `board-updated` on slug change (add the event to `src/lib/realtime.ts`)
- [x] 2.4 Use `findBoardBySlug` in `GET` and `PATCH` of the board, join, admins, wiki, wrapped and report routes and in `getBoardAccess`
- [x] 2.5 Add `checkBoardSlugAvailability` and the `slug` field to `updateBoardSettings` in `src/lib/api.ts`

## 3. Create and settings UI
- [x] 3.1 Add `useBoardSlugAvailability` (400 ms debounce)
- [x] 3.2 Add `BoardLinkField` with the host prefix, status line and copy-link button
- [x] 3.3 Add the optional Custom link field to `CreateBoardDialog`
- [x] 3.4 Add the "Board link" section to `ManageBoardAdminsDialog` with Save and the redirect note, then navigate after saving when on the board

## 4. Redirects and recents
- [x] 4.1 Subscribe the board page to `board-updated` and replace the URL when the board's slug differs from the URL
- [x] 4.2 Record visits under the resolved slug and add `renameBoardUsage` to `src/lib/boardUsage.ts`

## 5. Release and verification
- [x] 5.1 Bump `package.json` and `src/lib/version.ts` to 5.1.0 and add the CHANGELOG section
- [x] 5.2 `bunx tsc --noEmit` passes
- [x] 5.3 `bun run lint` has no more than 50 errors or warnings
- [x] 5.4 `bun run build` passes
- [ ] 5.5 Check the availability endpoint answers 401 without a session
