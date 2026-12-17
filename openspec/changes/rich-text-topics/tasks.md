## 1. Rich text

- [x] 1.1 Add Tiptap, sanitize-html and the shadcn toggle primitives with Bun.
- [x] 1.2 Add `src/lib/richText.ts` with the sanitizer, the rich text check and the plain-text conversion.
- [x] 1.3 Add `RichTextEditor` with a shadcn toolbar and `RichTextContent` for read-only rendering.
- [x] 1.4 Use the editor in the Add Topic dialog and in Topic Details for editors.
- [x] 1.5 Render read-only rich content in Topic Details, history and the history page.
- [x] 1.6 Show plain-text previews in topic cards and the timer panel.
- [x] 1.7 Sanitize `description` in `POST /api/topics` and `PUT /api/topics/[id]`.

## 2. Chime

- [x] 2.1 Add `playTimeUpChime` with the Web Audio API.
- [x] 2.2 Play it from `Timer` when a live countdown reaches zero.

## 3. Links

- [x] 3.1 Add `links` to the Topic model, types and topic API with validation.
- [x] 3.2 Add `TopicLinksField` and `TopicLinkChips`.
- [x] 3.3 Use them in Add Topic, Topic Details, the timer panel, cards and history.

## 4. Markdown

- [x] 4.1 Add `@tiptap/markdown` and enable headings, code blocks and horizontal rules.
- [x] 4.2 Add the Text / Markdown switch with a Markdown textarea.
- [x] 4.3 Convert pasted plain-text Markdown into formatting.

## 5. Verify

- [ ] 5.1 `bunx tsc --noEmit`, `bun run lint` at the baseline, and a browser check of the editor, the details view and the chime.
