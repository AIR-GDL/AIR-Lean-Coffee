---
name: lc-ui-shadcn
description: Build or change UI in the Lean Coffee app using shadcn/ui (new-york style), Tailwind 4, and the project's components, hooks, toasts, and loaders. Use when adding or editing a component, dialog, form, button, page section, or any visual or interaction change in src/components or src/app, or when asked to add a shadcn component.
---

# Building UI (Lean Coffee)

Locate code with CodeGraph first (`codegraph_explore`, or `codegraph explore "<query>"`), and fall back to grep or Read only for non-code files.

## Where things live

- Feature components: `src/components/PascalCase.tsx` (for example `src/components/BoardList.tsx`, `src/components/SettingsView.tsx`). Some older files use kebab-case (`src/components/login-form.tsx`). New files follow the PascalCase rule.
- shadcn primitives: `src/components/ui/` (kebab-case, for example `alert-dialog.tsx`, `dropdown-menu.tsx`). Compose primitives in feature components. Do not restyle a primitive for a one-off case.
- Hooks: `src/hooks/useX.ts` (for example `useTopics.ts`, `useLoader.ts`).
- Context providers: `src/context/` (`LoaderContext.tsx`, `PusherContext.tsx`).
- Utilities: `src/lib/`. `cn()` is exported from `src/lib/utils.ts`.
- Global CSS: `src/app/globals.css` (set in `components.json`).

`components.json` defines the shadcn setup: style `new-york`, `rsc: true`, `tsx: true`, `cssVariables: true`, base color `neutral`, icon library `lucide`, and the aliases `@/components`, `@/components/ui`, `@/lib/utils`, `@/lib`, and `@/hooks`. The `registries` object is empty, so only the default registry applies.

## Adding a shadcn component

Use the shadcn MCP server before writing anything by hand.

1. Check `src/components/ui/` first. Existing primitives are alert-dialog, avatar, badge, breadcrumb, button, calendar, card, checkbox, collapsible, dialog, dropdown-menu, field, input, label, popover, scroll-area, select, separator, sheet, sidebar, skeleton, slider, textarea, and tooltip.
2. `search_items_in_registries` to find the component by name.
3. `view_items_in_registries` to read its source and dependencies.
4. `get_add_command_for_items` to get the exact add command.
5. Install with Bun: `bunx shadcn@latest add <name>`. Do not use npx or npm.
6. `get_audit_checklist` after adding or changing a component, and address its items.

## Tailwind 4 conventions

- Use Tailwind utility classes only. Do not add inline `style={{}}`, CSS files, or `<style>` tags.
- Merge class names with `cn()` from `@/lib/utils` (it wraps `clsx` and `tailwind-merge`) whenever a component accepts `className`.
- Write mobile-first: base classes, then `sm:`, `md:`, `lg:`.
- Order classes as layout, spacing, sizing, typography, backgrounds and borders, effects.
- Add `dark:` variants for colors. Keep text and background pairs at WCAG AA contrast.
- Avoid arbitrary values such as `w-[137px]` unless no standard utility fits.
- Keep focus indicators visible (`focus-visible:ring-2`). Never remove an outline without a replacement.

## Toasts

Import `toast` from `@/lib/toast` only. That module re-exports sonner (`export { toast } from 'sonner'`). The `<Toaster>` is mounted in `src/app/layout.tsx`. Existing usage: `toast.success('Settings saved')` and `toast.error(...)` in `src/components/SettingsView.tsx`.

Use toasts for outcomes of actions. Use inline messages with `role="alert"` for form validation, because a toast is not tied to a field.

## Loaders

The app has one global Lottie overlay driven by `LoaderContext`. Read `docs/LOADER_USAGE.md` before adding a loader. Its file paths are current: `src/components/LottieLoader.tsx`, `src/context/LoaderContext.tsx`, `src/hooks/useLoader.ts`, and `public/animations/loading.json`.

- Prefer `const { withLoader } = useLoader()` and `await withLoader('Saving changes...', async () => { ... })`. It always hides the loader.
- If you call `showLoader` and `hideLoader` directly, put `hideLoader()` in a `finally`.
- Do not nest loaders.
- Use specific messages ("Starting discussion...") instead of "Loading...".

## Accessibility checklist

`.oxlintrc.json` enables the `jsx-a11y` plugin, so `bun run lint` catches some of these. Check the rest by hand:

- Clickable actions are `<button>`. Navigation uses `<a>` inside `<nav>`.
- Icon-only buttons have `aria-label` or `sr-only` text. Decorative icons have `aria-hidden="true"`.
- Every input has a `<label htmlFor>` (or `aria-labelledby`). Errors set `aria-invalid` and `aria-describedby`.
- Images have `alt` text (empty `alt=""` for decorative images).
- Dialogs use the Radix-based `dialog.tsx` or `alert-dialog.tsx` primitives and have a visible title.
- Dynamic status text uses `aria-live="polite"`.
- Normal text meets 4.5:1 contrast, large text and UI components meet 3:1.
- Custom interactive elements need `role`, `tabIndex={0}`, and Enter and Space handling. Prefer a real `<button>`.

## Code conventions

- Components are `const` arrow functions with a typed props interface. Strict TypeScript, no `any`.
- Event handlers start with `handle` (`handleVote`, `handleSubmit`).
- Booleans start with `is`, `has`, or `should` (`isLoading`, `hasError`).
- Use early returns instead of nested conditionals.
- Put shared logic in a `useX` hook in `src/hooks/`. Wrap callbacks in `useCallback` only when they are passed to memoized children. Use `useMemo` only for expensive work.
- Every `useEffect` that subscribes or sets timers returns a cleanup.
- Client components need `'use client'` only when they use hooks, browser APIs, or event handlers.
- Do not call `fetch` from components directly. Use `src/lib/api.ts` and the `use*` data hooks.
- Board-scoped data takes a `boardId`. Never render data from another board.

## Verify

1. `bun run lint` (runs `bun --bun oxlint .`). The baseline already has errors, for example in `src/components/ReportsView.tsx` and `src/app/[boardSlug]/page.tsx`. Compare the output before and after your change, and fix only errors in files you touched.
2. `bunx tsc --noEmit` for type errors.
3. Check the result in the running app with the `lc-browser-verify` skill, at desktop and phone width.
