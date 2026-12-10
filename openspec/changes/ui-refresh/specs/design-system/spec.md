# Spec Delta

## Purpose

Defines the visual foundation of the Lean Coffee UI: the color tokens that preserve the project palette, the typography, and the rule that interface primitives come from shadcn/ui.

## ADDED Requirements

### Requirement: The project palette is preserved as tokens
The system SHALL keep the brand colors `--primary-blue` (#005596), `--primary-blue-hover` (#004275), `--primary-blue-light` (#e6f2f9) and `--primary-blue-dark` (#003359), and the neutral oklch tokens, defined in `src/app/globals.css`. Components SHALL read colors through tokens and Tailwind utilities, not through hard-coded hex or inline gradient values.

#### Scenario: Primary utilities stay brand blue
- **WHEN** a component uses `bg-primary` or `text-primary`
- **THEN** it renders the brand blue `#005596`, as it does before the refresh

#### Scenario: No hard-coded colors in refreshed components
- **WHEN** a refreshed component file is reviewed
- **THEN** it contains no hex color literals and no inline `linear-gradient` style, except the Aurora color stops that are derived from the tokens in one named constant

### Requirement: Typography uses the loaded font
The system SHALL render text with DM Sans, which is loaded through `next/font` (variable `--font-dm-sans`). The `--font-sans` and `--font-mono` theme variables SHALL reference fonts that are actually defined.

#### Scenario: Body font
- **WHEN** any page renders
- **THEN** the computed font family of body text starts with DM Sans, not a fallback

#### Scenario: No undefined font variables
- **WHEN** `globals.css` is reviewed
- **THEN** it references no `--font-geist-*` variable that is not defined

### Requirement: UI primitives come from shadcn/ui
The system SHALL build buttons, dialogs, dropdown menus, inputs, cards, badges, sheets, tooltips and similar primitives from shadcn/ui components in `src/components/ui/`. New primitives SHALL be added with the shadcn CLI through Bun, not hand-written.

#### Scenario: No raw buttons or hand-rolled modals
- **WHEN** a refreshed component is reviewed
- **THEN** it uses the `Button` component instead of a raw `<button>` with utility classes, and it uses `Dialog` or `AlertDialog` instead of a custom overlay

#### Scenario: Adding a missing component
- **WHEN** a refreshed view needs a primitive that is not yet in `src/components/ui/`
- **THEN** it is added with `bunx --bun shadcn@latest add <name>` and committed with its view

### Requirement: Bun is the only package tool
The system SHALL use `bun` for installs, scripts and one-off CLIs (`bunx --bun`), and SHALL NOT use `npm`, `npx`, `yarn` or `pnpm` in commands, scripts or docs.

#### Scenario: Dependency changes
- **WHEN** a dependency is added or updated
- **THEN** `bun.lock` changes and no `package-lock.json`, `yarn.lock` or `pnpm-lock.yaml` is created
