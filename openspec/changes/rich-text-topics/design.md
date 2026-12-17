# Design

## D1. Tiptap for the editor

Tiptap v3 is headless, works with React 19 and gives full control of the toolbar, so the toolbar can be built from shadcn `Toggle`, `Tooltip`, `Separator` and `Popover`. StarterKit v3 already includes `Link` and `Underline`. The editor uses `immediatelyRender: false` to avoid SSR hydration mismatches.

## D2. HTML in the existing field

Descriptions are stored as HTML in `Topic.description`. No schema change and no migration. A value is treated as rich text when it contains an HTML tag; otherwise it is legacy plain text.

## D3. Sanitize on write and on render

`src/lib/richText.ts` exposes `sanitizeTopicHtml`, `isRichText` and `toPlainText`, all built on `sanitize-html`, which runs in Node and the browser. The allowlist is `p, br, strong, em, u, s, ul, ol, li, a, code, blockquote` with `href` on `a` limited to `http`, `https` and `mailto`. Every link is forced to `target="_blank"` and `rel="noopener noreferrer nofollow"`. The API sanitizes before saving, and the client sanitizes again before `dangerouslySetInnerHTML`, because older documents were never sanitized.

## D4. Chime with Web Audio

`src/lib/sounds.ts` plays two sine notes (A5 then E6) with a fast attack and an exponential decay, about 0.6 seconds in total, at low gain. It needs no asset and respects the browser autoplay policy because participants have already interacted with the page. `Timer` plays it only when the countdown it is running reaches zero, not when a page loads with an already expired timer.

## D5. Links as their own field

Links live in `Topic.links` as normalized http(s) URLs, separate from the description, so they can be listed and opened without reading the text. `src/lib/topicLinks.ts` normalizes input (adds `https://` when missing, rejects other schemes and hosts without a dot), de-duplicates and caps the list at 10. The server applies the same function before saving. For display, `getTopicLinks` merges the saved links with URLs found in the description, which covers topics created before this change. Link chips show the host and path, not a favicon, to avoid calling a third-party favicon service.

## D6. Markdown view and Markdown paste

`@tiptap/markdown` adds `editor.getMarkdown()` and Markdown as a content type. The editor keeps one source of truth, the Tiptap document. Switching to Markdown fills a shadcn `Textarea` with `getMarkdown()`, and each edit calls `setContent(markdown, { contentType: 'markdown' })`, which updates the stored HTML. A `handlePaste` hook inserts clipboard text as Markdown only when the clipboard has no HTML and the text matches common Markdown syntax (headings, list markers, emphasis, links, inline code, quotes, fences), so rich pastes from web pages keep their normal behavior. The stored format stays sanitized HTML, so the sanitizer allowlist gains `h1`, `h2`, `h3`, `pre` and `hr`.
