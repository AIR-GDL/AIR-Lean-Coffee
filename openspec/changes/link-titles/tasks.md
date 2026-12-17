## 1. Data
- [x] 1.1 Add `linkTitles` to the `Topic` model and types
- [x] 1.2 Sanitize `linkTitles` on create and update, keeping only titles for links on the topic
- [x] 1.3 Return `linkTitles` from the wiki API

## 2. Title fetching
- [x] 2.1 Add `fetchLinkTitle` with private-address blocking at connect time, redirect checks, timeout, size cap and cache
- [x] 2.2 Add `GET /api/link-preview` with requester validation
- [x] 2.3 Add the client wrapper in `src/lib/api.ts`

## 3. UI
- [x] 3.1 Fetch titles for newly added links in `TopicLinksField`
- [x] 3.2 Edit, remove and re-fetch display text per link
- [x] 3.3 Show display text on chips in cards, timer, history and wiki
- [x] 3.4 Write `[title](<url>)` in the wiki Markdown export
- [x] 3.5 Reject URLs that contain spaces

## 4. Verification
- [x] 4.1 Endpoint returns titles for public pages and nothing for internal addresses
- [x] 4.2 Add, edit and remove display text in Add Topic (no topic saved)
- [ ] 4.3 Save a topic with display text and reload it
