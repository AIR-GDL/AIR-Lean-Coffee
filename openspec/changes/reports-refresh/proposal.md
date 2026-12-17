# Proposal

## Why

The Reports view showed three small D3 charts built from archived topics only. It did not compare periods, highlight people or topics, or connect to the new Wrapped recap.

## What Changes

- `GET /api/boards/[slug]/report?range=30d|90d|12m|all` aggregates all of a board's topics on the server. It requires `X-Requested-By-Email` from a board member and validates the range.
- The Reports view is rebuilt with shadcn charts (Recharts): range tabs, four key numbers with the change against the previous period, discussion rate, average discussion time, participants, an activity chart (proposed and discussed per week or month), top proposers and voters, most voted topics, longest discussions, busiest weekdays, top title words, most shared sites, and a banner that opens Wrapped.
- D3 is removed.

## Capabilities

### New Capabilities

- `board-reports`: Range-based board activity reports.
