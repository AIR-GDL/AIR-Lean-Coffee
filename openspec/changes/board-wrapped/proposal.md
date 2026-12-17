# Proposal

## Why

Boards collect months of topics, votes and discussion time, but the only way to look back is the Reports view, which is a set of charts. Teams want a fun, shareable recap of what they talked about and who drove it, in the spirit of a year-in-review story.

## What Changes

- A new "Wrapped" experience opens full screen over the whole app as a sequence of animated story slides with progress bars, auto-advance, tap and keyboard navigation, and pause on hold.
- The recap can be generated for a year or a single month, and in two modes: the whole board, or "My Wrapped" for the signed-in participant.
- Board slides: the period in numbers, top topic proposer, most voted topic, longest discussion, most active voter, busiest month or weekday, most used words in titles, most shared link domain, and a closing summary card.
- Personal slides: topics proposed, votes cast, votes received, best topic, time spent discussing their topics, rank among proposers, and a playful persona (for example "The Idea Machine" or "The Kingmaker").
- `GET /api/boards/[slug]/wrapped` computes the stats on the server from the board's topics and members. It requires `X-Requested-By-Email` and that the requester is a board member. It returns 404 for unknown boards and validates the period.
- Entry points: a "Wrapped" item in the board sidebar and in the command menu (⌘K).

Out of scope: sharing images to social networks, storing generated recaps, cross-board recaps, and tracking per-person speaking time (only topic discussion time exists).

## Capabilities

### New Capabilities

- `board-wrapped`: Period recaps of a board and of a participant, shown as a full-screen animated story.
