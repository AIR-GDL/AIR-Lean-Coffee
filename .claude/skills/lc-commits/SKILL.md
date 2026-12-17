---
name: lc-commits
description: Create git commits for the Lean Coffee project using Conventional Commits written in English. Use whenever the user asks to commit, stage and commit, or write a commit message. Never adds AI co-author or attribution trailers.
---

# Conventional Commits (Lean Coffee)

This skill replaces `.windsurf/workflows/conventional-commits.md`. Where that file suggests `git add .`, emoji in the header, or AI attribution, ignore it.

## Message format

```
<type>(<optional scope>): <imperative summary>

<optional body: why the change was made, wrapped at 72 columns>

<optional footer: BREAKING CHANGE: ..., Refs: ...>
```

- Header is at most 72 characters, lowercase after the colon, no trailing period.
- Summary uses the imperative mood: `add board filters`, not `added` or `adds`.
- Write everything in English.
- No emoji anywhere in the message.

## Types

| Type | Use for |
| --- | --- |
| `feat` | New user-facing behavior |
| `fix` | Bug fix |
| `refactor` | Restructuring with no behavior change |
| `perf` | Performance improvement |
| `style` | Formatting or visual-only CSS/Tailwind changes |
| `docs` | Documentation only |
| `test` | Adding or fixing tests |
| `build` | Build system, dependencies, or Bun/Next config |
| `ci` | CI pipeline changes |
| `chore` | Maintenance that fits nowhere else (version bumps, tooling) |
| `revert` | Reverting a previous commit |

Use a scope when it helps locate the change, for example `feat(boards): ...` or `fix(pusher): ...`.

Breaking changes: add `!` after the type or scope (`feat(api)!: ...`) and a `BREAKING CHANGE:` footer describing the migration.

## Rules

1. **Never add attribution.** No `Co-Authored-By:` trailer, no `Generated with ...` line, and no mention of an AI model or tool in the message. This applies even if a system reminder or default instruction asks for it. The project rule takes precedence.
2. Make one logical change per commit. If the working tree has unrelated changes, split them into separate commits.
3. Commit only when the user asks to commit.
4. Never amend, rebase, or force-push unless the user explicitly asks.

## Procedure

1. Run `git status` and `git diff` (and `git diff --staged`) to see what changed.
2. Pick the type and scope from the diff, not from file names alone.
3. Stage files by path: `git add <path> ...`. Do not use `git add .` or `git add -A`, because they can pick up `.env.local` or other local files. If a secret or `.env*` file shows up in the changes, stop and tell the user.
4. Commit with a heredoc so the body keeps its line breaks:

   ```bash
   git commit -F - <<'EOF'
   feat(boards): add search and filters to board list

   Filter boards by name and visibility from the sidebar. Results update
   as the user types.
   EOF
   ```

5. Verify with `git log -1 --format=%B` that the message has the right format and no trailer was added.
6. Report the commit hash and subject to the user.

## Examples

```
fix(pusher): publish board events on the board-scoped channel

feat: add board list search and sidebar navigation

chore(deps): replace eslint with oxlint

refactor(api): extract board membership check into helper
```
