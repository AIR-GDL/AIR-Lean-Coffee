# Tasks

Verification for every group: `bun run lint` at or below 70 diagnostics with no new ones in touched files, `bunx tsc --noEmit` at 0, and a browser check with the dev server. All commands use `bun`/`bunx --bun`. Each group is delegated to `lc-executor` with an explicit brief, and every commit follows `lc-commits`.

## 1. Brand icon

- [ ] 1.1 Add `public/lean_coffee_icon.svg` (cup paths only, square viewBox) and copy it to `src/app/icon.svg`. Verify: the file renders the cup alone.
- [ ] 1.2 Use the icon in `SidebarBoardSwitcher` instead of the wordmark, and remove `src/app/favicon.ico` and the `icons` metadata entry in `layout.tsx`. Verify: the browser tab shows the cup, and the collapsed sidebar shows the cup.

## 2. Skeletons

- [ ] 2.1 Add content-shaped skeletons to `Board` (columns and cards), the right sidebar participants list, `HistoryView`, `ReportsView`, `BugsView`, `ChangelogView` and the settings dialog. Stop calling the global Lottie loader for board data loading. Verify: each view shows its skeleton while loading and no "Loading..." text remains in those views.

## 3. Command palette

- [ ] 3.1 Add `command` and `kbd` with the shadcn CLI, fix imports, and confirm no stray `cn` dependency. Verify: `package.json` only gains `cmdk`.
- [ ] 3.2 Build `usePlatformModifier` and `CommandMenu` (boards, board views, actions) and a `SearchTrigger` button with `Kbd`. Mount them in the board list and board headers. Verify: `⌘K`/`Ctrl K` toggles the palette, items navigate or act, Escape closes it, and the trigger shows the right modifier.

## 4. Global settings

- [ ] 4.1 Add the `GlobalSettings` model and `GET`/`PUT /api/global-settings` with validation and the admin role check. Add `getGlobalSettings`/`updateGlobalSettings` to `src/lib/api.ts`. Verify: `GET` returns defaults on a fresh database, `PUT` without an admin email returns 403, `PUT` with invalid values returns 400.
- [ ] 4.2 Derive the brand variants with `color-mix()` in `globals.css` and add `GlobalSettingsProvider` with SWR, the CSS variable, the `localStorage` cache, the app name and `document.title`. Verify: changing the brand color recolors buttons and badges without reload.
- [ ] 4.3 Build `SettingsDialog` (General, Appearance, Board defaults, Shortcuts) and open it from the user menu and the palette for admins only. Verify: a non-admin sees no entry point, an admin can save each section, invalid input is blocked inline.
- [ ] 4.4 Seed board settings from global defaults in `GET /api/settings`. Verify: a board without settings returns the global defaults.

## 5. Unified feedback

- [ ] 5.1 Extend `/api/bugs` with `type` and conditional severity, build `FeedbackDialog`, replace `BugReportModal` and the `mailto:` link, and relabel the history view "Feedback" with a type badge. Verify: an idea and a bug can both be sent, and both appear in the history.

## 6. Wrap-up

- [ ] 6.1 Run `bun run build` with `APP_ENV=develop MONGODB_DB_NAME=lean-coffee-develop` inline, walk `/` and a board at desktop and 390 px, and check the console. Verify: build passes and no runtime errors.
- [ ] 6.2 Commit per group with Conventional Commits.

## 7. Brand loader

- [x] 7.1 Replace the Lottie loader with `BrandLoader` (brand color, reduced motion) and remove `lottie-react` and its files
- [x] 7.2 Show a toast when "Share board" copies the link
