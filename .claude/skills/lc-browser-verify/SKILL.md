---
name: lc-browser-verify
description: Verify a change in the running Lean Coffee app with the chrome-devtools and next-devtools MCP servers, since the project has no test runner. Use after editing UI, API routes, Pusher real-time code, or identity logic, when asked to confirm a change works in the app, check for runtime or console errors, test real-time updates across two users, or run a Lighthouse audit.
---

# Browser verification (Lean Coffee)

Locate code with CodeGraph first (`codegraph_explore`, or `codegraph explore "<query>"`), and fall back to grep or Read only for non-code files.

The project has no test runner. `package.json` defines no `test` script, and there are no test files. Verify behavior in the running app.

## 1. Start the app

1. Run `bun run dev` from the repo root. It runs `next dev --turbopack` at http://localhost:3000.
2. The app needs `.env.local`. Do not read or print that file. Ask the user to confirm it exists with these names set: `MONGODB_URI`, `MONGODB_DB_NAME`, `PUSHER_APP_ID`, `PUSHER_KEY`, `PUSHER_SECRET`, `PUSHER_CLUSTER`, `NEXT_PUBLIC_PUSHER_KEY`, and `NEXT_PUBLIC_PUSHER_CLUSTER`.
3. A missing Mongo variable makes `src/lib/mongodb.ts` throw at import, so pages fail to load. A missing Pusher variable does not crash the app, but real-time updates stop. Check for both before you debug the UI.
4. Use `next-devtools` `nextjs_index` to confirm the dev server is registered before you run other calls.

## 2. Tools

chrome-devtools MCP (configured in `.mcp.json` as `chrome-devtools-mcp@latest`):

- `new_page`, `select_page`, `list_pages`, `navigate_page` to open http://localhost:3000 or a board at `/<boardSlug>`.
- `take_snapshot` to read the accessibility tree. Prefer it over screenshots for checking text and state.
- `take_screenshot` for visual checks. Use it only with test data (see Privacy below).
- `click`, `fill`, `fill_form`, `type_text`, `press_key`, `hover`, `wait_for` to drive the UI.
- `list_console_messages` and `get_console_message` for runtime errors and React warnings.
- `list_network_requests` and `get_network_request` to confirm API status codes and the `X-User-Info` header on requests.
- `evaluate_script` for read-only checks, for example `document.documentElement.scrollWidth > window.innerWidth` to detect horizontal scroll.
- `resize_page` and `emulate` for phone width (use 390 px).
- `lighthouse_audit` for an accessibility or performance pass on a page.

next-devtools MCP (configured as `next-devtools-mcp@latest`):

- `nextjs_index` lists running Next.js servers and their available tools.
- `nextjs_call` calls a tool on a running server, for example to read runtime errors or route info.
- `nextjs_docs` looks up Next.js 16 documentation. Prefer it over memory for Next.js APIs.

For library docs, use the context7 MCP, not web search.

## 3. Identity and two-user tests

There is no server session. The signed-in user is stored in `sessionStorage` under the key `lean-coffee-user` as `{ name, email }`. The client sends it as the `X-User-Info` header and in request bodies.

- `sessionStorage` is per tab. Two tabs in one browser have separate identities, so you can sign in as two users without extra profiles.
- To test as a user, sign in through the login form in the UI. Do not hand-write `sessionStorage` unless the login flow itself is not under test.
- Use test email addresses that belong to nobody real.

Real-time check with two users:

1. Open the same board in tab A and tab B, signed in as different test users.
2. Perform an action in tab A, such as creating a topic or casting a vote.
3. Use `take_snapshot` on tab B, without reloading, and confirm the change appears.
4. Check `list_console_messages` in both tabs for Pusher errors.

Channel naming is inconsistent, so if tab B does not update, check the channel before you debug the UI. `POST /api/topics` and `POST /api/pusher/event` publish to `lean-coffee-<boardId>`. `usePusher` subscribes to the unscoped `lean-coffee` channel. `usePusherTopics` subscribes to `topics-<boardId>`. A subscriber receives an event only on its own channel.

## 4. Responsive and accessibility pass

1. `resize_page` to 390 px wide.
2. `evaluate_script` to confirm there is no horizontal page scroll. The layout needs a 16 px side gutter.
3. `take_snapshot` to check labels, headings, and focus order.
4. `lighthouse_audit` on the page and note the accessibility score.

## 5. Report

Report what you ran, the URL and test account type used, the console and network results, and any remaining errors. Mark lint and type errors as pre-existing only after you compare them against a run from before your change.

## Privacy and credentials

- Never put real credentials, API keys, `.env.local` values, or Pusher secrets in screenshots, snapshots, or chat.
- Use test accounts and test boards. Do not screenshot a real user's email or a board password prompt.
- Do not run `evaluate_script` to print real user emails, board password values, or `sessionStorage` contents into chat.
- The API strips password hashes from board responses. If a response shows a hash, stop and report it.
- Personal data is not processed without a confirmed data processing agreement. Use anonymized test data for any screenshot you keep.

## 6. Clean up

Close test pages with `close_page` and stop the dev server when you are finished, unless the user asked to keep it running.
