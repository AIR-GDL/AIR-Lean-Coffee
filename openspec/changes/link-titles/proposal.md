## Why

Topic links show the raw URL, which is long and hard to scan on cards, the timer, history and the wiki. Tools such as Jira show the page title instead, and let the user keep or drop it.

## What Changes

- Each topic link can carry display text, stored in a new optional `linkTitles` field (`{ url, title }[]`) on `Topic`. No migration: existing topics keep showing the URL.
- When a link is added in Add Topic or Edit topic, the app fetches the page title through `GET /api/link-preview?url=` and uses it as display text.
- The user can edit the display text, remove it to show the URL again, or fetch the page title again.
- Chips on cards, the timer, history and the wiki show the display text when present, with the full URL as the tooltip. The wiki Markdown export writes `[title](<url>)`.
- The link-preview endpoint only fetches public http(s) pages on ports 80/443. It blocks private, loopback, link-local and metadata addresses at connect time and on every redirect (max 3), times out after 5 s, reads at most 512 KB of HTML, and caches results for an hour. It requires the requester's email to belong to a known user.

## Impact

- `src/models/Topic.ts`, `src/types/index.ts`, `src/lib/topicLinks.ts`
- `src/lib/server/linkPreview.ts` (new), `src/app/api/link-preview/route.ts` (new), `src/lib/api.ts`
- `src/app/api/topics/route.ts`, `src/app/api/topics/[id]/route.ts`, `src/app/api/boards/[slug]/wiki/route.ts`
- `src/components/TopicLinks.tsx`, `Board.tsx`, `TopicCard.tsx`, `Timer.tsx`, `HistoryView.tsx`, `WikiView.tsx`, `src/app/history/page.tsx`, `src/lib/wikiMarkdown.ts`
