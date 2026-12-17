---
name: lc-release
description: Prepare a Lean Coffee version release, covering the package.json version, the in-app version source, the CHANGELOG.md section that the app parses, verification, and a Conventional Commit. Use when the user asks to cut, bump, prepare, or document a release or version, or to add a changelog entry for a new version. Tag only when the user asks.
---

# Releasing a version (Lean Coffee)

Locate code with CodeGraph first (`codegraph_explore`, or `codegraph explore "<query>"`), and fall back to grep or Read only for non-code files.

## Version sources

- `package.json` `"version"` is the single source. It is currently `3.0.0`.
- `src/lib/version.ts` exports `APP_VERSION` by importing `../../package.json`. Bumping `package.json` updates the in-app version (login footer and board list footer) with no other edit. The comment in that file says "keep in sync", but the value is derived. Only edit `version.ts` if the import has been replaced with a hardcoded string. Check that before bumping.
- `src/lib/changelog.ts` `getLatestVersion()` returns the first parsed entry's version, falling back to `APP_VERSION`. The newest entry must be at the top of `CHANGELOG.md`.

Choose the number with semver. Breaking changes need a major bump (the 3.0.0 entry lists its breaking changes under a "Breaking Changes" heading). New features are a minor bump. Fixes are a patch bump.

## CHANGELOG.md format

The file starts with a title and intro, then one `## [X.Y.Z] - D Mon YYYY` section per version, newest first. Example header from the file: `## [3.0.0] - 16 Feb 2026`.

The parser is `src/lib/changelog-parser.ts` (`parseChangelogMarkdown`). It is read by `src/lib/changelog.ts` and served by `src/app/api/changelog/route.ts`. It uses these rules:

- Version header: `^##\s+\[(.+?)\]\s+-\s+(.+?)$`. The brackets, a space, a hyphen, and a space are all required.
- Date: the text after the hyphen goes through `new Date(...)` and then `toISOString()`. Use an English three-letter month and a four-digit year, such as `19 Nov 2026`. An unparseable date throws at runtime.
- Section header: `### Title`. Any text is accepted, so emoji in existing headers still parse. Use plain headers for new entries.
- Items: lines starting with `- `. Nested items are indented, and the parser keeps them with two leading spaces.

Use this structure for a new entry, inserted directly after the intro and above the current top entry:

```markdown
## [3.0.1] - 19 Nov 2026

### Fixed
- Short description of the user-visible change
  - Optional sub-detail

### Changed
- Another change
```

Use section names already used in the file where they fit: `Added`, `Changed`, `Fixed`, `Breaking Changes`, `Technical`, `Maintenance`.

## Procedure

1. Read `git status` and `git log` since the last release. Note which commits belong in the release. Do not use `git add -A`.
2. Bump `"version"` in `package.json` to the new version by editing the file directly.
3. Add the `CHANGELOG.md` section at the top, following the format above. Describe user-visible changes, not commit subjects.
4. Confirm `src/lib/version.ts` still imports `package.json` (see Version sources).
5. Check the parser by running it on the file:

   ```bash
   bun -e "import { parseChangelogMarkdown } from './src/lib/changelog-parser.ts'; const fs = require('fs'); console.log(parseChangelogMarkdown(fs.readFileSync('CHANGELOG.md', 'utf8'))[0])"
   ```

   The first entry must show your new version and the correct ISO date.

6. Verify:
   - `bun run lint` compared against the pre-change baseline. The baseline already has errors.
   - `bunx tsc --noEmit`.
   - `bun run build`.
7. Commit with the `lc-commits` skill. Stage `package.json` and `CHANGELOG.md` by path. Use `chore(release): ...` or `chore: ...` for a version bump, for example `chore(release): bump version to 3.0.1`. Put the summary of the changes in the body. Do not add attribution trailers.
8. Tag only when the user explicitly asks. The repository tags use the form `vX.Y.Z` (existing tags: `v1.4.0`, `v1.5.0`, `v2.0.0`). The `3.0.0` and `2.0.1` releases have no tag, so do not assume every release is tagged. When asked, create an annotated tag with `git tag -a vX.Y.Z -m "Lean Coffee X.Y.Z"` on the release commit. Do not push the tag unless the user asks for that too.

## Things not to do

- Do not use a version command to bump `package.json`. Edit it by hand so the change stays inside the `lc-commits` flow.
- Do not reorder or rewrite older changelog sections.
- Do not add a `v` prefix to the version inside `CHANGELOG.md` headers. The existing headers use `[3.0.0]`.
- Do not leave `package.json` and the top `CHANGELOG.md` entry with different versions.

## Report

Report the new version, the commit hash and subject (from `git log -1`), the lint comparison, the parser check result, and whether a tag was created. Say so if the tag was not created.
