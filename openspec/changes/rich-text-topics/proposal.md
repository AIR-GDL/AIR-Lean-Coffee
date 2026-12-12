# Proposal

## Why

Topic descriptions are plain text in a textarea. Participants paste links and long notes, but they cannot format them, and the Topic Details dialog shows the description in a disabled textarea where links cannot be opened. When the timebox ends, nothing tells participants who are looking away from the screen.

## What Changes

- Add a rich text editor for topic descriptions, built with Tiptap and a toolbar of shadcn `Toggle` and `Tooltip` components: bold, italic, underline, strikethrough, bullet and numbered lists, and links.
- Add a Text / Markdown switch to the editor. Markdown view shows the description as Markdown source and edits apply back to the formatted view. Pasting Markdown as plain text in the formatted view converts it to formatting. Headings (levels 1 to 3), code blocks and horizontal rules are supported so pasted Markdown keeps its structure.
- Store descriptions as sanitized HTML in the existing `description` field. The server sanitizes on create and update with an allowlist, and the client sanitizes again before rendering.
- Keep existing plain-text descriptions working. Text without tags renders as plain text with linkified URLs.
- Show the description as formatted read-only content in Topic Details for people who cannot edit the topic, and in the history view. Links open in a new tab with `rel="noopener noreferrer"`.
- Show a plain-text preview in topic cards and the timer panel, with linkified URLs.
- Add a separate Links field to topics. Participants add several links (up to 10) in Add Topic and Topic Details. Links show as chips in the timer panel, Topic Details and history, and cards show a link count. URLs written in the description are shown as chips too, so older topics also surface their links.
- Play a short, soft two-note chime when a running discussion timer reaches zero, generated with the Web Audio API (no audio file).

Out of scope: images, tables, mentions, collaborative editing, a mute setting, and a data migration (old descriptions stay as plain text).

## Capabilities

### New Capabilities

- `topic-content`: How topic descriptions are written, stored, sanitized and displayed, and the time's-up chime.

## Impact

- New dependencies: `@tiptap/react`, `@tiptap/pm`, `@tiptap/starter-kit`, `@tiptap/extension-placeholder`, `@tiptap/markdown`, `sanitize-html`.
- New shadcn primitives: `toggle`, `toggle-group`.
- `Topic` gets an optional `links: string[]` field (default empty, no migration).
- `POST /api/topics` and `PUT /api/topics/[id]` sanitize `description` and validate `links` (http and https only, de-duplicated, at most 10).
- Components: `Board.tsx` (add topic), `TopicCard.tsx` (details), `Timer.tsx`, `HistoryView.tsx`, `src/app/history/page.tsx`.
