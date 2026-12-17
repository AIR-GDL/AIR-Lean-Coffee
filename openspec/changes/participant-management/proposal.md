# Proposal

## Why

Participants cannot fix a misspelled name, and admins cannot correct names for others. `PATCH /api/users/[id]` changes roles with no check of who asks. The participants panel misaligns its icons, the make-admin confirmation is a plain alert, the command menu lists views before the most common action, and the Feedback view reads as a stack of generic cards.

## What Changes

- Participants can rename themselves; admins can rename anyone. A pencil on hover opens an Edit name dialog.
- `PATCH /api/users/[id]` requires `X-Requested-By-Email`, loads the requester from the database, allows a name change only for the same user or an admin, allows role changes only for admins, and validates names (1 to 60 characters) and roles (`admin`, `user`).
- The participants panel uses fixed columns, so the admin mark, the edit and role buttons, and the vote count line up on every row.
- The make-admin and remove-admin confirmation becomes a dialog that shows the participant and lists what admins can do.
- The command menu (⌘K) starts with "Add a topic", then boards ranked by recent use (stored locally), then the board views and actions.
- The Feedback view becomes a list grouped by status, with a status menu on each row, type, severity bars, reporter, relative date and reference, and a row menu for edit, status, copy reference and delete.

Out of scope: renaming the author on topics created before a rename, board-scoped admin checks for renames (global `admin` role is used), and server-side tracking of board usage.

## Capabilities

### New Capabilities

- `participant-management`: Renaming participants, role change authorization, and the participants panel layout.
