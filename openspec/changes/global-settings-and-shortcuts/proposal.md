# Proposal: Global settings, command palette, skeletons and unified feedback

## Why

The app shell now runs on `sidebar-07`, but several pieces still feel unfinished:
- The sidebar and the browser tab use the full "Lean Coffee" wordmark, which is unreadable at 32 px and as a favicon.
- Loading states are text ("Loading boards...") or a full-screen Lottie overlay that hides the layout.
- There is no keyboard way to move between boards and views.
- App-wide defaults (brand color, app name, default voting and timing for new boards) live nowhere. Per-board voting and timing exist, but there is no place to set the defaults they start from.
- Feedback is a `mailto:` link while bugs use a separate modal and a separate history.

## What Changes

- **Brand icon:** add `public/lean_coffee_icon.svg` (the coffee cup cut from the logo) and use it in the sidebar board switcher and as the app favicon (`src/app/icon.svg`), replacing `favicon.ico` and the `/icon.ico` metadata entry.
- **Skeletons:** replace text and overlay loaders in data views (board list, board columns, right sidebar, history, reports, feedback history, changelog, settings) with the shadcn `Skeleton`, shaped like the content they stand for.
- **Command palette:** add shadcn `command` and `kbd`. `⌘K` on macOS and `Ctrl K` elsewhere opens a `CommandDialog` with boards, board views, and actions (new board, share link, send feedback, settings for admins, log out). A "Search ⌘K" trigger sits in the page headers and shows the right modifier for the platform.
- **Global settings (admins only):** a new singleton `GlobalSettings` model and `GET`/`PUT /api/global-settings`. A settings dialog modelled on shadcn `sidebar-13` (nav on the left, breadcrumb and form on the right) with sections General (app name), Appearance (brand color with presets, hex input and live preview), Board defaults (votes per user, default discussion minutes, min and max minutes) and Shortcuts (reference list). Only users whose stored `roles` include `admin` can open it, and `PUT` re-checks that role in the database. Board defaults seed a board's `AppSettings` when the board has none. Per-board voting and timing stay on the board.
- **Unified feedback:** one "Send feedback" dialog with a type (Bug, Idea, Other) replaces `BugReportModal` and the `mailto:` link. It posts to the existing `/api/bugs` route, which gains an optional `type` field (default `bug`; severity required only for bugs). "Bug history" becomes "Feedback".

## Impact

- New: `GlobalSettings` model, `/api/global-settings`, `useGlobalSettings`, `GlobalSettingsProvider`, `SettingsDialog`, `CommandMenu`, `FeedbackDialog`, `ui/command.tsx`, `ui/kbd.tsx`, `public/lean_coffee_icon.svg`, `src/app/icon.svg`.
- Changed: `SidebarBoardSwitcher`, `SidebarUserMenu`, `AppSidebar`, `BoardList`, `Board`, `[boardSlug]/page.tsx`, `app-sidebar-right`, `HistoryView`, `ReportsView`, `BugsView`, `ChangelogView`, `api/bugs`, `api/settings`, `layout.tsx`, `globals.css`.
- Removed: `BugReportModal.tsx`, `src/app/favicon.ico`.
- Data: one new collection (`globalsettings`, a single document created on first read). `bugreports` documents gain `type`; old documents read as `bug`. No migration script.
- Security: `PUT /api/global-settings` checks the requester's role in MongoDB. Identity is still the client-sent email (see CLAUDE.md), so this blocks casual misuse, not a forged email.
