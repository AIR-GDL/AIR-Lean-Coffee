## 1. Shared validation and data
- [ ] 1.1 Add `src/lib/boardSlug.ts` with the pattern, limits, reserved words, normalization and validation
- [ ] 1.2 Add `previousSlugs` (indexed, default []) to the Board model and `IBoard`
- [ ] 1.3 Add `src/lib/server/boardSlugs.ts` with `findBoardBySlug` and `isBoardSlugAvailable`

## 2. API
- [ ] 2.1 Add `GET /api/boards/slug-availability` (session required)
- [ ] 2.2 Accept `slug` in `PATCH /api/boards/[slug]` with admin check, availability, E11000 handling and `previousSlugs` update
- [ ] 2.3 Publish `board-updated` on slug change (add the event to `src/lib/realtime.ts`)
- [ ] 2.4 Use `findBoardBySlug` in `GET` and `PATCH` of the board, join, admins, wiki, wrapped and report routes and in `getBoardAccess`
- [ ] 2.5 Add `checkBoardSlugAvailability` and the `slug` field to `updateBoardSettings` in `src/lib/api.ts`

## 3. Create and settings UI
- [ ] 3.1 Add `useBoardSlugAvailability` (400 ms debounce)
- [ ] 3.2 Add `BoardLinkField` with the host prefix, status line and copy-link button
- [ ] 3.3 Add the optional Custom link field to `CreateBoardDialog`
- [ ] 3.4 Add the "Board link" section to `ManageBoardAdminsDialog` with Save and the redirect note, then navigate after saving when on the board

## 4. Redirects and recents
- [ ] 4.1 Subscribe the board page to `board-updated` and replace the URL when the board's slug differs from the URL
- [ ] 4.2 Record visits under the resolved slug and add `renameBoardUsage` to `src/lib/boardUsage.ts`

## 5. Release and verification
- [ ] 5.1 Bump `package.json` and `src/lib/version.ts` to 5.1.0 and add the CHANGELOG section
- [ ] 5.2 `bunx tsc --noEmit` passes
- [ ] 5.3 `bun run lint` has no more than 50 errors or warnings
- [ ] 5.4 `bun run build` passes
- [ ] 5.5 Check the availability endpoint answers 401 without a session
