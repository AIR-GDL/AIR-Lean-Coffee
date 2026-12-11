# Design

## Context

Branch `feat/ui-refresh` already has the `sidebar-07` shell (`AppSidebar`, `SidebarBoardSwitcher`, `SidebarUserMenu`). Users carry a global `roles` array (`admin` or `user`) on the `User` document; boards carry their own `admins`. Per-board settings live in `AppSettings` (`votesPerUser`, `minDiscussionMinutes`, `maxDiscussionMinutes`, `hideArchivedTopics`) through `/api/settings`, which returns hard-coded defaults when a board has none. Feedback goes to `/api/bugs` (inline `BugReport` schema) or to a `mailto:` link. `swr` is already a dependency. Lint baseline: 70 diagnostics.

## Decisions

### D1. Cup icon from the logo, served as SVG favicon
`public/lean_coffee_icon.svg` keeps only the two cup paths of `lean_coffee_logo_small.svg` in a square `viewBox="-25 0 115 115"`. The same file is copied to `src/app/icon.svg`, which Next serves as the favicon. `src/app/favicon.ico` and the `icons` metadata entry are removed so browsers do not prefer the old icon.

### D2. Skeletons shaped like content
Use the existing `ui/skeleton.tsx`. Each view renders a skeleton of its own layout while loading (three columns with card placeholders on the board, row placeholders in history and feedback, chart blocks in reports). The global Lottie loader stays only for blocking actions (registration, joining a board), not for data loading.

### D3. Command palette with platform-aware shortcut
Add `command` and `kbd` with `bunx --bun shadcn@latest add command kbd`, fixing any `"cn"` import and removing any stray `cn` package. `CommandMenu` registers one `keydown` listener for `k` with `metaKey` or `ctrlKey`. A `usePlatformModifier` helper returns `⌘` on macOS/iOS (from `navigator.userAgentData?.platform` or `navigator.platform`) and `Ctrl` otherwise, after mount to avoid hydration mismatch. The palette receives its items from the page (boards, current board, view navigation, callbacks), so it does not fetch on its own.

### D4. GlobalSettings singleton and admin-only writes
Model `GlobalSettings` with `key: 'global'` (unique), `appName` (1 to 40 chars, default "Lean Coffee"), `brandColor` (`#rrggbb`, default `#005596`), `defaultVotesPerUser` (1 to 10, default 3), `defaultDiscussionMinutes` (1 to 60, default 5), `minDiscussionMinutes` (1 to 59, default 1), `maxDiscussionMinutes` (2 to 60, default 10), with `min < max` and `min <= default <= max`. `GET /api/global-settings` returns the document, creating it with defaults on first read. `PUT` reads `requestedByEmail` from the body, loads that `User` from MongoDB and returns 403 unless `roles` includes `admin`. It validates every field at the route boundary and returns `{ error }` on failure. No Pusher event: other clients pick up the change on their next load.

### D5. Brand color as one CSS variable
`--primary-blue` stays the only brand input. `--primary-blue-hover`, `--primary-blue-light` and `--primary-blue-dark` become `color-mix()` derivations of it in `globals.css`, so one value recolors buttons, links, badges and the sidebar accents. `GlobalSettingsProvider` (client, in the root layout) fetches settings with SWR, sets `--primary-blue` on `document.documentElement`, caches the last color in `localStorage` and applies the cached value on mount to reduce the flash of the default color. The app name feeds the sidebar switcher and `document.title`.

### D6. Settings dialog on the sidebar-13 pattern
`SettingsDialog` uses `Dialog` with a left nav (`SidebarProvider` + `Sidebar collapsible="none"`), a breadcrumb header ("Settings / Section") and a form per section. Sections: General, Appearance (seven presets including the current brand blue, a native color input, a hex `Input`, and a preview row with a primary button, a link and a brand badge), Board defaults, Shortcuts (read-only list: `⌘K`/`Ctrl K` command palette, `⌘B`/`Ctrl B` toggle sidebar). One "Save changes" button per form, disabled until the form is dirty and valid. Opened from the user menu and the command palette, both shown only when the session user has the `admin` role.

### D7. Board defaults seed board settings
`GET /api/settings` uses `GlobalSettings` defaults instead of hard-coded numbers when a board has no `AppSettings` document. Existing board documents are not changed.

### D8. One feedback dialog on the bugs route
`FeedbackDialog` has a type toggle (Bug, Idea, Other), a title, a description, and a severity select shown only for bugs. `/api/bugs` accepts an optional `type` in `['bug', 'idea', 'other']` (default `bug`) and requires `severity` only for bugs (ideas and others are stored with `severity: 'low'`). `BugsView` shows a type badge and is labelled "Feedback". `BugReportModal` and the `mailto:` link are removed. The sidebar Help group shows one "Send feedback" item and a "Feedback" history item.

## Risks / Trade-offs

- **Client-sent identity:** the admin check trusts the email the client sends. Accepted for now and documented; a server session is out of scope.
- **Color flash on first visit:** mitigated with the `localStorage` cache; a server-rendered color would need a DB read in the root layout, rejected to keep the layout static.
- **Contrast with custom brand colors:** the preview shows white text on the chosen color; the dialog warns when contrast against white is below 4.5:1.
- **No test runner:** lint, typecheck, build and browser checks after each group.

## Migration Plan

No script. `globalsettings` is created on first `GET`. Old `bugreports` without `type` are read as bugs. Rollback is reverting the commits and, optionally, dropping `globalsettings` in develop.

### D9. Brand loader replaces Lottie

The Lottie loader (`lottie-react`, `public/animations/loading.json`, `LottieLoader`, `AnimationPreloader`, `PreloadLink`) is removed. `BrandLoader` is an inline SVG drawn in `currentColor` on `text-primary`: an indeterminate ring, a cup with rising steam and a soft glow, over a blurred `bg-background/80` overlay that fades in after 120 ms to avoid flicker. It follows the brand color from global settings and stops animating under `prefers-reduced-motion`. The forced minimum display time drops from 3 s to 500 ms. "Share board" in the sidebar confirms the copy with a toast.
