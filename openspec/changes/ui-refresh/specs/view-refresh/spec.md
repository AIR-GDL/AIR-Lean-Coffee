# Spec Delta

## Purpose

Defines the requirement that every existing view adopts the design system without changing what it does.

## ADDED Requirements

### Requirement: Every view uses the design system
The system SHALL present the app shell, board list, board creation, board, history, reports, settings, bugs, changelog, dialogs, and the error and loading states using shadcn/ui components and the project tokens.

#### Scenario: View inventory
- **WHEN** the refresh is complete
- **THEN** each of `/`, `/[boardSlug]` (board, history, reports, settings views), `/bugs`, `/history`, `/dashboard` and the error page renders with the design system, and `Modal.tsx` and `LoaderExample.tsx` no longer exist or no longer hand-roll their UI

### Requirement: Behavior is preserved
The system SHALL keep all current behavior: board scoping, real-time updates over Pusher, drag and drop with `@dnd-kit`, the discussion timer and voting, D3 reports, SWR data fetching, toasts, and the `lean-coffee-user` identity flow. No API route, model, or Pusher channel changes in this change.

#### Scenario: Real-time stays live
- **WHEN** a topic is created or moved in one browser tab on a board
- **THEN** it appears in a second tab on the same board without a reload, and the Pusher debug console of the active environment shows the event

#### Scenario: Drag and drop
- **WHEN** a topic card is dragged between columns
- **THEN** it moves, persists, and keeps its votes and timer state as before

#### Scenario: Reports render
- **WHEN** the reports view loads
- **THEN** the D3 charts render with token-based colors and no console errors

### Requirement: Quality gates do not regress
The system SHALL keep `bunx tsc --noEmit` at zero errors, `bun run build` passing, and the lint error count at or below the pre-refresh baseline of 70 errors across 27 files, with no new finding in a changed file.

#### Scenario: Gates after each view
- **WHEN** a view's refresh is finished
- **THEN** typecheck and lint were run and compared with the baseline before the next view starts

### Requirement: Responsive and accessible
The system SHALL keep every refreshed view usable at phone width (no horizontal page scroll) and SHALL keep keyboard focus visible and dialogs focus-trapped, which the shadcn primitives provide.

#### Scenario: Phone width
- **WHEN** a refreshed view is opened at 390 px width
- **THEN** content is reachable without horizontal page scroll
