# Design

## Context

Measured baseline on `feat/ui-refresh`, before any change: lint 70 errors in 27 files with 0 warnings, `tsc` 0 errors, `bun audit` clean, and only six outdated packages (all minor or patch). Next.js 16.4.6, React 19.3.1, Tailwind 4.3.5 and the shadcn CLI 4.23.1 are current. `components.json` is `new-york`, radix base, lucide icons, no registries, Tailwind in `src/app/globals.css`. There are 24 shadcn components in `src/components/ui/`. The login screen is `src/components/login-form.tsx` (already partly shadcn), rendered from `src/app/page.tsx` and `src/app/[boardSlug]/page.tsx`.

Findings that shape the design:
- `@theme inline` maps `--color-primary` to `--primary-blue`, so `bg-primary` is brand blue, not the neutral `--primary` token. Do not "fix" this.
- Open Sans was loaded (replaced by DM Sans, see D8), but `--font-sans` points at undefined Geist variables.
- Hand-rolled UI: `Modal.tsx`, `FeedbackMenu.tsx`, `LottieLoader.tsx`, raw `<button>` in about ten files, inline gradient backgrounds on three pages, 27 custom SVG icons plus a Material Symbols wrapper.
- `/dashboard` is a leftover sidebar template.
- Unknown: whether anything toggles the `.dark` class.

Research results used here: `login-04` depends on button, card, input, label and field, has no npm dependency, imports `cn` from the literal path `"cn"` (must become `@/lib/utils`), and ships `app/login/page.tsx`. React Bits Aurora installs with `bunx --bun shadcn@latest add @react-bits/Aurora-TS-TW` without a `registries` entry, has no npm dependency (raw WebGL2), is client-only, and exposes `lightMode`, `colorStops` (max 5), `amplitude`, `blend`, `speed`, `glow`, `brightness`, `layers`, `opacity`, `paused`, `mouseInteraction` and `intro`. The Background Studio page is JS-rendered, so its preset cannot be read as text.

## Goals / Non-Goals

**Goals:**
- One design system: project palette as tokens, shadcn primitives everywhere.
- A login screen on the `login-04` structure with a light aurora background.
- Keep behavior, routes, API and Pusher untouched.
- Small, reviewable, revertible steps with lint, tsc and build checks between views.

**Non-Goals:**
- New features, API or schema changes, Pusher channel fixes.
- A dark theme redesign.
- Replacing the 27 custom icons wholesale (only where a shadcn or lucide equivalent is obviously better).
- Deploying to Vercel.

## Decisions

### D1. Dependencies first, then UI
Bump the six packages with `bun update` for each, run lint, tsc and build, and commit as `build(deps)`. This isolates dependency risk from UI risk and keeps the baseline comparison valid. Next.js, React, Tailwind and shadcn are re-verified only.

### D2. Tokens before components
Fix `globals.css` and `layout.tsx` first (font mapping, dead tokens), and add the Aurora color stops as a derived constant. Every later step consumes tokens. This makes the palette change in one place.

### D3. View-by-view order, one commit per view
Order: tokens and shell, login, board list and creation, board and topic cards, history, reports, settings, bugs and changelog, dashboard and error states. Each view is its own commit (`feat(ui): ...`) after its gates pass. Shared pieces (`Modal`, `FeedbackMenu`, loaders) are replaced when the first view needs them, with all callers updated in the same commit.

### D4. Login: take login-04 as structure, adapt content
Install the block with `bunx --bun shadcn@latest add login-04 --dry-run` first to see which `ui/` files it would overwrite. Existing `button`, `card`, `input`, `label` and `field` files are kept if the diff is cosmetic only. The block's page target is `src/app/login/page.tsx`, but the app signs in on `/` and `/[boardSlug]`, so the block's markup is merged into `login-form.tsx`, not mounted on a new route. The password field, social buttons and template copy are removed. The image panel uses the project logo art or an on-brand illustration from `public/`, not `placeholder.svg`.

### D5. Aurora: light mode from tokens, graceful fallback
Install `@react-bits/Aurora-TS-TW`, mount it in a client wrapper behind the card (`fixed inset-0 -z-10`, `aria-hidden`), `lightMode` on, color stops from `--primary-blue-light`, `--primary-blue` and a soft complementary tint. Because the studio preset is unreadable as text, the exact values are tuned in the browser with chrome-devtools screenshots and recorded in the constant. Fallback when WebGL2 is missing: a token-based soft gradient. `paused` when `prefers-reduced-motion`. The aurora is only on the login screen, not on the board views, to protect performance.

### D6. Verification without a test runner
After each view: `bun run lint` (compare with 70/27), `bunx tsc --noEmit`, `bun run build` on the final step, then chrome-devtools screenshots at desktop and 390 px, the console checked for errors, and next-devtools for runtime errors. Real-time is rechecked with the two-tab procedure against the develop Pusher app.

### D7. Subagent split
Sonnet plans and reviews. Haiku subagents execute: one `lc-executor` per view or per shared component with an explicit brief (files, shadcn components to use, tokens, behavior to preserve, gates). Independent views run in parallel only when they share no files.

### D8. Revision: DM Sans and a muted login-04 panel
After review, the user rejected the solid brand-blue image panel as too heavy, and confirmed the two-column `login-04` layout as the target. The right panel becomes a warm latte surface built from the logo colors (`--latte`, `--latte-deep`, `--espresso`, `--caramel` tokens) with the stacked logo as the focal point and the three Lean Coffee steps as a quiet vertical timeline. Social buttons, password and template links stay out. The whole UI switches from Open Sans to DM Sans through `next/font` (`--font-dm-sans`), mapped once in `--font-sans`, so every view inherits it without per-component changes.

### D9. App shell on sidebar-07
The board view and the board list share one left sidebar based on the shadcn `sidebar-07` block (collapsible to icons). Its header is a board switcher (the team switcher pattern) with the Lean Coffee logo, the user's boards, "All boards" and "New board". Its content holds the board views (board, history, reports) or, on the list, the workspace items, and a Help group (share, changelog, report a bug, bug history, feedback). Its footer is the user menu (the nav-user pattern) with avatar, name, email, "All boards", "Log out" and the app version. Logout leaves the right sidebar and the board list header and lives only in this menu. The right sidebar keeps votes, duration and participants under a "Session" header. The block is not installed with the CLI because `shadcn add sidebar-07` would overwrite 11 local `ui/` files, the template `nav-*` and `team-switcher` files and `/dashboard`; its code is adapted into `AppSidebar.tsx`, `SidebarBoardSwitcher.tsx` and `SidebarUserMenu.tsx`, and `app-sidebar-left.tsx` is removed.

## Risks / Trade-offs

- **No tests**, and the change touches nearly every component → mitigation: small commits per view, gates after each, screenshot review, branch `feat/ui-refresh` can be reverted view by view.
- **Behavior regressions in Board, Timer, drag and drop** → mitigation: restyle markup and classes only, keep handlers and state untouched, and recheck the two-tab flow.
- **Aurora cost and compatibility** (WebGL2, mobile battery) → mitigation: login only, fallback background, reduced-motion pause, `dpr` capped if needed.
- **`login-04` overwriting local ui files** → mitigation: `--dry-run` and `--diff` first.
- **Lint baseline** is already failing → mitigation: compare counts, never add findings in files we touch, fix those we touch when trivial but do not chase the rest.
- **Palette drift** → mitigation: no hex in components, tokens only.

## Migration Plan

Work on `feat/ui-refresh`. Each step is a commit that builds. Rollback is `git revert` of a view's commit. No data or env changes. Vercel deploy waits until this branch is merged and verified.

## Open Questions

- Whether `.dark` is toggled anywhere. Default: leave dark tokens in place, do not redesign.
- The exact Aurora palette, decided visually during the login task.
- Whether `/dashboard` is still used. Default: restyle it minimally and flag it for removal later.
