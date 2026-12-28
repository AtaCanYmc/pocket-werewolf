# Package Release Qualification Checklist (DX-09)

The workspace packages (`@pocket-werewolf/sdk`, `@pocket-werewolf/mcp`, `@pocket-werewolf/cli`) are published under the [`@pocket-werewolf`](https://www.npmjs.com/org/pocket-werewolf) npm organization via OIDC Trusted Publishing (`.github/workflows/packages-publish.yml`, `workflow_dispatch` only, protected `npm-publish` environment, `dry_run` defaults to `true`). Follow this checklist for every release.

## 1. Automated Qualification Gates

Every PR and push to `main` runs `Installed Packages` across Linux, macOS, and Windows (Node 20.19, 22.12, 24, 26) via `scripts/verifyPackages.mjs`. On-demand dry-run rehearsal is available via **Actions → Packages Release Qualification (Dry Run)** (`.github/workflows/packages-release-dry-run.yml`, `contents: read` only).

The automated script enforces:
- **Exact file allowlists** and `npm pack --dry-run` parity for all three tarballs.
- **GPL-3.0 license parity**: `dist/LICENSE` in every tarball matches root `LICENSE`.
- **Zero lifecycle scripts**: no `preinstall`, `install`, `postinstall`, or `prepare` hooks.
- **Dependency isolation**: `@pocket-werewolf/sdk` and `@pocket-werewolf/mcp` never pull `@electric-sql/pglite`, `ws`, `react`, `react-dom`, or `vite` (directly or transitively).
- **Archive size budgets**: SDK < 150 KB, MCP < 100 KB, CLI < 2.5 MB.
- **Content hygiene**: scans all packed `dist/` files for leaked local paths (`/Users/`, `/home/runner/`, `C:\Users\`) and secret tokens (`sb_secret_*`, `sbp_*`, `phc_*`, JWTs).
- **Clean-room install outside checkout**: installs tarballs with `--ignore-scripts` from a spaced Unicode path with no workspace symlinks, verifies TypeScript `NodeNext` declarations, CLI `--version` / `mcp config` / `serve` / `doctor`, MCP stdio JSON-RPC `initialize` + `tools/list`, and two SDK seats against local SQL.

## 2. Prerequisites (Manual Approval Required)

These were met for `0.1.0-next.0`. Check them again before each release, with a new version number in step 3:

1. **Registry & namespace ownership**: Verify control of the `@pocket-werewolf` npm scope (and unscoped `pocket-werewolf` if used, or confirm scoped `@pocket-werewolf/cli` fallback).
2. **Trusted Publishing (OIDC)**: Configure [npm Trusted Publishers](https://docs.npmjs.com/trusted-publishers/) for each package tied to a dedicated protected release workflow with `id-token: write` and maintainer approval. Do not grant publish rights to ordinary PR workflows.
3. **Coordinated version bump**: Assign the first public DevKit version (e.g. `0.1.0-next.0`) across `@pocket-werewolf/sdk`, `@pocket-werewolf/mcp`, and `@pocket-werewolf/cli` with exact SDK version pins, independent of the main game's Release Please version.
4. **License & notice check**: Confirm SPDX expression (`GPL-3.0-only` vs `GPL-3.0-or-later`) matches `LICENSE` and maintainer intent.
5. **Dry-run artifact review**: Run `Packages Release Qualification (Dry Run)` on the exact release commit and inspect uploaded `qualification-*.json` integrity digests and sizes across all 6 OS/Node runners.

## 3. Ordered Release Sequence

When publishing is authorized, release strictly in dependency order under the `next` dist-tag first:

1. **`@pocket-werewolf/sdk`** — publish, verify registry tarball digest + provenance + clean install.
2. **`@pocket-werewolf/mcp`** — verify it resolves the newly published `@pocket-werewolf/sdk`, then publish and smoke-test `npx -y @pocket-werewolf/mcp@next`.
3. **`@pocket-werewolf/cli`** — verify it resolves the published SDK, then publish and smoke-test `serve`, `doctor`, and `mcp config` from an empty directory.

Promote `next` → `latest` only after cross-platform smoke checks pass. npm gave `latest` to the first version by itself, so `latest` and `next` both point to `0.1.0-next.0` for now.

## 4. Partial-Publication Recovery Runbook

If step 2 or step 3 fails after `@pocket-werewolf/sdk` is already live:

1. **Freeze downstream steps immediately** — do not force-publish dependent packages against a broken SDK.
2. **Preserve the last good tag** — never move `latest` to an incomplete set.
3. **Patch forward** — fix the defect on `main`, bump the coordinated prerelease/patch version (e.g. `0.1.0-next.1`), re-run all qualification gates, and publish the full ordered set.
4. **Deprecate broken prerelease** — mark any unusable published version with `npm deprecate` pointing to the fixed version and record the incident in the release notes.
