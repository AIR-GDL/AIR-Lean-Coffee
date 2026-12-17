# Tasks

Known risk: the app has no test runner and no test files. Verification is lint, typecheck, build, and browser checks with the chrome-devtools and next-devtools MCP servers. Baseline before any change: lint 70 errors in 27 files, `tsc` 0 errors, `bun audit` clean. All commands use `bun` or `bunx --bun`, never `npm` or `npx`. Each group is delegated to Haiku subagents (`lc-executor`) with an explicit brief, and every commit follows `lc-commits`.

## 1. Dependencies

- [x] 1.1 Update `lucide-react`, `mongoose`, `tailwind-merge`, `oxlint`, `@types/node` and `@types/react` with `bun update <pkg>` and confirm Next.js, React, Tailwind and the shadcn CLI are still the latest with `bun outdated`. Verify: `bun outdated` lists nothing pending, `bun audit` is clean, and `bun.lock` is the only lockfile.
  - Note: @types/react stays pinned at 19.3.0 (exact pin + overrides, deliberate); oxlint stays at 1.94.0 because 1.95.0 adds 3 lint errors in Board.tsx.
- [x] 1.2 Run the gates after the bumps. Verify: `bunx tsc --noEmit` exits 0, `bun run lint` is at or below 70 errors in 27 files, and `bun run build` passes with `APP_ENV=develop MONGODB_DB_NAME=lean-coffee-develop` inline.
- [x] 1.3 Commit as `build(deps): update lucide-react, mongoose and tooling`. Verify: one commit, no trailer, only `package.json` and `bun.lock` changed.

## 2. Design tokens and typography

- [x] 2.1 Fix `--font-sans` and `--font-mono` in `src/app/globals.css` to reference defined fonts, and remove the undefined Geist references. Verify: no `--font-geist-*` reference remains, and body text computes to the configured sans font in the browser.
- [x] 2.2 Keep the brand tokens unchanged and add an `--aurora-*` set of derived tokens for the login background. Verify: `bg-primary` still renders `#005596`, and no hex literal is added outside `globals.css`.
- [x] 2.3 Remove the inline `linear-gradient` backgrounds from `src/app/page.tsx`, `src/app/[boardSlug]/page.tsx` and `src/components/BoardList.tsx` in favor of token utilities. Verify: `rg "linear-gradient" src` shows none in those files and the three pages look unchanged at a glance.
- [x] 2.4 Run the gates and commit as `feat(ui): normalize tokens and typography`. Verify: lint at or below baseline, tsc 0.
- [x] 2.5 Switch the UI font from Open Sans to DM Sans through `next/font` and map `--font-sans` to `--font-dm-sans`. Verify: body text computes to DM Sans in the browser and no Open Sans reference remains in `src/`.

## 3. Login screen

- [x] 3.1 Preview the block: `bunx --bun shadcn@latest add login-04 --dry-run` and `--diff` for the existing `button`, `card`, `input`, `label` and `field` files. Verify: the output is reviewed and any overwrite is judged cosmetic before installing.
- [x] 3.2 Install what is needed with `bunx --bun shadcn@latest add login-04` and move its markup into `src/components/login-form.tsx`, fixing the `"cn"` import to `@/lib/utils`, removing the password field, social buttons and template copy, and using the project logo and an on-brand image panel. Verify: no `placeholder.svg`, no "Acme Inc", name and email fields only, the image panel hidden below `md`.
  - Note: login-04 ui overwrites skipped (cn import broken, radix import differs); markup merged into login-form.tsx
- [x] 3.3 Keep the behavior: validation, `createOrGetUser`, `lean-coffee-user` in `sessionStorage`, and the `/` and `/[boardSlug]` flows. Verify: invalid input shows inline errors with no request, valid input signs in and shows the board list or board.
- [x] 3.4 Install `bunx --bun shadcn@latest add @react-bits/Aurora-TS-TW` and mount it in a client wrapper behind the card with `lightMode`, color stops from the `--aurora-*` tokens, `aria-hidden`, `pointer-events-none`, a token gradient fallback without WebGL2, and `paused` for reduced motion. Verify: the canvas fills the viewport behind the card, the form stays clickable and readable, and no console errors appear.
  - Note: Aurora.tsx vendor ref assignment moved into an effect to satisfy lint; @react-bits registry entry not kept in components.json
- [x] 3.5 Tune the aurora palette in the browser with chrome-devtools screenshots at desktop and 390 px, and record the final stops in one named constant. Verify: screenshots reviewed, light and soft look, contrast of text over the card is sufficient.
- [x] 3.6 Run the gates and commit as `feat(ui): rebuild login on login-04 with light aurora`. Verify: lint at or below baseline, tsc 0.
- [ ] 3.7 Rework the login panel: keep the `login-04` two-column layout, replace the solid brand panel with a muted panel holding the logo and the three Lean Coffee steps, no social buttons. Verify: screenshots at desktop and 390 px reviewed, inline validation errors still show, and sign-in still works on `/` and `/[boardSlug]`.

## 4. Shared shells and primitives

- [ ] 4.1 Replace `Modal.tsx` with shadcn `Dialog` in every caller and delete it. Verify: no import of `Modal` remains, each former modal opens, closes with Escape and traps focus.
- [ ] 4.2 Replace `FeedbackMenu.tsx` markup with `DropdownMenu` and `Button`. Verify: the menu opens, items fire `onReportBug` and `onViewChangelog`, and it closes on outside click.
- [ ] 4.3 Restyle `LottieLoader.tsx`, `LoadingSpinner.tsx` and the global loader with tokens and shadcn patterns, keeping the Lottie animation and the minimum display time. Verify: the loader shows and hides as before.
- [ ] 4.4 Replace raw `<button>` elements with `Button` in `AppHeader`, `Timer`, `TopicCard`, `SettingsView`, `ChangelogModal`, `app/error.tsx` and `[boardSlug]/page.tsx`, and delete `LoaderExample.tsx` if unused. Verify: `rg "<button" src/components src/app` shows no raw buttons outside `ui/` and icons.
- [ ] 4.5 Build the shared app shell on `sidebar-07` (`AppSidebar`, `SidebarBoardSwitcher`, `SidebarUserMenu`), move logout into the user menu, give the right sidebar a "Session" header, and remove `app-sidebar-left.tsx`. Verify: navigation, board switching, user menu and logout work on `/` and `/[boardSlug]`.
- [ ] 4.6 Run the gates and commit as `feat(ui): move shared shells to shadcn primitives`. Verify: lint at or below baseline, tsc 0.

## 5. Board list and board creation

- [ ] 5.1 Move `BoardList` into the app shell (sidebar, breadcrumb header, board grid, shadcn Tabs for the role filter) and refresh `BoardList`, `BoardNew`, `CreateBoardDialog`, `JoinBoardDialog` and `ManageBoardAdminsDialog` with Card, Dialog, Input, Field, Badge and Button. Verify: create, join with a password and manage admins all work against the develop database.
- [ ] 5.2 Run the gates and commit as `feat(ui): refresh board list and board dialogs`. Verify: lint at or below baseline, tsc 0.

## 6. Board and topics

- [ ] 6.1 Refresh `Board`, `Column`, `TopicCard` and `Timer` styling with Card, Badge, Button, Dialog, AlertDialog and Slider. Keep handlers, state, dnd-kit wiring and Pusher hooks untouched. Verify: drag and drop between columns, voting, timer start and finish, and confetti still work.
- [ ] 6.2 Run the two-tab real-time check on a test board in develop. Verify: a topic created or moved in one tab appears in the other, and the develop Pusher debug console shows the events.
- [ ] 6.3 Run the gates and commit as `feat(ui): refresh board, columns, topics and timer`. Verify: lint at or below baseline, tsc 0.

## 7. History, reports, settings, bugs and changelog

- [ ] 7.1 Refresh `HistoryView`, `ReportsView` (D3 colors from tokens), `SettingsView`, `BugsView`, `BugFiltersPanel`, `BugReportModal`, `ChangelogView` and `ChangelogModal`. Verify: each view renders without console errors, filters work, settings save, and the charts use token colors.
- [ ] 7.2 Restyle `/dashboard` minimally and note it for later removal. Verify: it renders without errors.
- [ ] 7.3 Run the gates and commit as `feat(ui): refresh history, reports, settings and bugs`. Verify: lint at or below baseline, tsc 0.

## 8. Final verification and docs

- [ ] 8.1 Run `bun run build` with `APP_ENV=develop MONGODB_DB_NAME=lean-coffee-develop` inline, then `bun run dev` and walk every route with chrome-devtools at desktop and 390 px, checking the console and next-devtools errors. Verify: build passes, no console or runtime errors, no horizontal scroll on phone width.
- [ ] 8.2 Compare against the baseline. Verify: tsc 0 errors, lint at or below 70 errors in 27 files, `bun audit` clean, and `rg "linear-gradient|npm |npx " src docs README.md CLAUDE.md` shows no unwanted leftovers.
- [ ] 8.3 Update `README.md` and `CLAUDE.md` with the UI conventions (shadcn primitives, tokens, Bun-only, aurora on login). Verify: the docs match the final code and mention no removed component.
- [ ] 8.4 Commit docs as `docs(ui): document design system and login`. Verify: the working tree is clean and `git log` shows one commit per group.
