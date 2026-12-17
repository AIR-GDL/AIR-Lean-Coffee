---
name: lc-deps-security
description: Update, audit, and verify dependencies in the Lean Coffee project using Bun only. Use when checking outdated packages, running a vulnerability audit, bumping a dependency or major version, changing package.json overrides or trustedDependencies, or preparing a dependency commit.
---

# Dependency updates and audits (Lean Coffee)

Locate code with CodeGraph first (`codegraph_explore`, or `codegraph explore "<query>"`), and fall back to grep or Read only for non-code files.

Bun is the only package manager. Do not run npm, npx, pnpm, or yarn. `bun.lock` is the committed lockfile. `package-lock.json` and `bun.lockb` are in `.gitignore`, so do not create or commit them.

## Pinned and special entries in package.json

- `next` is pinned to an exact version (`16.4.6`), as are `react` and `react-dom` (`19.3.1`). Do not add a caret to these without a reason.
- `overrides` and devDependencies pin `@types/react` and `@types/react-dom` to `19.3.0`. Change both places together.
- `trustedDependencies` contains `unrs-resolver`. Keep it. Add a package there only when Bun blocks its install script and the script is needed.
- `typescript` is on `^7.0.2`, and `oxlint` is on `^1.94.0`. Treat major bumps of these as high-risk.

## 1. Survey

1. `bun outdated` lists current, wanted, and latest versions.
2. `bun audit` reports known vulnerabilities from the advisory database.
3. Read `git status` first. `bun.lock` and `package.json` may already have uncommitted changes from earlier work. Do not overwrite them.

## 2. Update

- Update one package with `bun update <package> --latest` when you can. Scoped updates are easier to review and roll back.
- `bun update --latest` updates every dependency and can cross major versions at once. Use it only when the user asks for a full refresh.
- For a security fix, bump the affected package and confirm `bun audit` no longer lists it.

## 3. Review major bumps

Before accepting a major version, read its changelog and migration notes through the context7 MCP. Call `resolve-library-id` for the package, then `query-docs` for the upgrade topic. Check these areas in particular:

- React, Next.js, and Tailwind: breaking changes to rendering, routing, `params` handling, and config.
- Mongoose: schema, query, and connection changes. `mongoose` is listed in `serverExternalPackages` in `next.config.ts`, so keep it there.
- Pusher and pusher-js: event and auth changes.
- oxlint: rule and plugin changes that can change the lint baseline.

## 4. Verify

Run the checks in this order and keep the output of each:

1. `bun run lint` runs `bun --bun oxlint .`. The baseline already has errors, so do not expect zero. Save the output before your change, then compare after it. Save these files outside the repo, for example in the session scratchpad. Fail the change only for new errors.
2. `bunx tsc --noEmit` for type checking.
3. `bun run build` runs `next build --turbopack`. A build failure blocks the change.
4. If the change touches runtime behavior, run the app and check it with the `lc-browser-verify` skill.

If lint errors increase, find the rule that now fires and fix the cause. Do not disable rules in `.oxlintrc.json` to hide new errors.

## 5. Commit

Use the `lc-commits` skill. Stage files by path only, `bun.lock` and `package.json`, and never with `git add .`.

- `build(deps): ...` for dependency version bumps, overrides, and lockfile updates. Example: `build(deps): bump next to 16.4.6`.
- `chore(deps): ...` for dependency maintenance that is not a version bump, such as replacing a tool. Example from the project history: `chore(deps): replace eslint with oxlint`.
- Put the reason in the body when a major version is involved, and name the breaking changes you checked.
- Do not add attribution trailers. `lc-commits` forbids them.

## Framework alignment

Improving keeps an internal SOC 2 Type II program, and RSM performs a separate audit. Dependency hygiene supports CIS Controls 2 (software inventory) and 7 (continuous vulnerability management). Cite these when a user asks how an update maps to a control. Do not describe an update as meeting SOC 2 on its own.

## Checklist before reporting

- `bun outdated` and `bun audit` were run and the results are reported.
- Every bumped major version has its changelog reviewed, with the source noted.
- `bun run lint` compared before and after, with the new error count stated.
- `bunx tsc --noEmit` and `bun run build` passed.
- `bun.lock` changed, `package-lock.json` did not appear, and only the intended files are staged.
