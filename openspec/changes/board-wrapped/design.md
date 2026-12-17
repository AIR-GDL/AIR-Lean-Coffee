# Design

## Context

Topics store `author` (display name), `votedBy` (emails), `votes`, `createdAt`, `discussedAt` and `totalTimeDiscussed` (seconds). Board membership lives on the `Board` document. Identity is client-side, so the requester is sent in `X-Requested-By-Email` and checked against the board's members.

## Decisions

### D1. Compute on the server, per request
The API loads the board's topics in the period and aggregates in memory. Boards hold hundreds of topics at most, so no precomputed collection is needed. Topics count for a period by `createdAt` (proposals and votes) and by `discussedAt` (discussions).

### D2. Attribute authors by name, voters by email
`author` is a name, so personal stats match the requester's current name, case-insensitive. Votes use `votedBy` emails, mapped to names through the board's members. A rename means older topics under a previous name are not attributed; this is accepted.

### D3. Story player without new dependencies
Slides are React components animated with CSS keyframes and transitions (count-up numbers via `requestAnimationFrame`), plus `canvas-confetti`, which the app already uses. Each slide has its own gradient built from the brand color. Motion respects `prefers-reduced-motion`.

### D4. Full screen through a portal
The player renders in a portal above the app shell, locks body scroll, and closes with Escape or the close button. Arrow keys and taps on the left or right third move between slides; holding pauses.

## Risks

- Votes are reset when a topic moves on, so "most voted" uses the stored `votes` count, which may undercount older topics.
- Empty periods show a friendly empty slide instead of zeros.
