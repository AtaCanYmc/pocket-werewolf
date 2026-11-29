# Dependabot Auto-Merge Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Make Dependabot patch and minor PRs auto-merge only after the `Build & Verify` CI check passes.

**Architecture:** Keep the existing `pull_request_target` workflow that enables GitHub native squash auto-merge for Dependabot non-major updates. Enable repository auto-merge and require `Build & Verify` on `main` for everyone, including administrators; GitHub's native auto-merge then waits for CI.

**Tech Stack:** GitHub Actions, GitHub branch protection, GitHub CLI (`gh`).

**Spec:** `docs/superpowers/specs/2026-11-30-dependabot-automerge-design.md`

## Global Constraints

- Preserve the existing policy: patch and minor Dependabot updates auto-merge; major updates remain manual.
- Require only the `Build & Verify` status check; do not require reviews or add unrelated protections.
- Enforce required checks for administrators too.
- Enable the GitHub repository auto-merge setting so `gh pr merge --auto` can queue eligible PRs.
- Configure the GitHub branch protection setting because required status checks are not configured in workflow YAML.

## Review Focus

- A non-major Dependabot PR with CI pending must not merge until `Build & Verify` succeeds. Verify through the required check in branch protection; exercise on a future Dependabot PR.
- A failed `Build & Verify` check must block merge. Verify through the required check configuration; exercise on a future failing PR.
- Major Dependabot updates must remain manual. Verify the existing workflow's major-update condition.
- Other PRs must also require `Build & Verify`, as this branch rule applies to all merges into `main`. Verify the branch rule is scoped only to `main`.
- No review requirement should be added. Verify `required_pull_request_reviews` remains unset.

---

### Task 1: Require the CI status check on `main`

**Files:**
- Modify GitHub repository settings: enable auto-merge and protect `main` with a required status check (hosted configuration; no source file changes).
- Reference: `.github/workflows/ci-cd.yml` reports the exact check context `Build & Verify`.
- Reference: `.github/workflows/dependabot-auto-merge.yml` already enables native auto-merge for non-major Dependabot PRs.

**Interfaces:**
- Consumes: Existing GitHub Actions check context `Build & Verify`.
- Produces: A branch protection rule for `main` with `Build & Verify` as its sole required status check.

- [x] **Step 1: Confirm the check context before changing repository settings**

Run: `gh api repos/AtaCanYmc/pocket-werewolf/commits/<main-sha>/check-runs --jq '.check_runs[].name'`
Expected: Includes `Build & Verify`.

- [x] **Step 2: Configure `main` to require `Build & Verify`**

Use the GitHub branch-protection API through `gh api` to set `required_status_checks.contexts` to exactly `["Build & Verify"]` and `strict` to `false`. Leave pull-request reviews unset and do not add other restrictions.

- [x] **Step 3: Enforce the required check for administrators**

Use the GitHub branch-protection API to enable admin enforcement on `main`.

- [x] **Step 4: Enable repository auto-merge**

Use the GitHub repository API through `gh api` to set `allow_auto_merge` to `true`. This enables the existing workflow's `gh pr merge --auto --squash` command.

- [x] **Step 5: Verify the resulting repository settings**

Run: `gh api repos/AtaCanYmc/pocket-werewolf/branches/main/protection --jq '{required_status_checks, required_pull_request_reviews}'`
Expected: `required_status_checks.contexts` contains only `Build & Verify`; `enforce_admins.enabled` is `true`; `required_pull_request_reviews` is unset or `null`.

Also run: `gh api repos/AtaCanYmc/pocket-werewolf --jq '.allow_auto_merge'`
Expected: `true`.

- [x] **Step 6: Confirm Dependabot auto-merge behavior remains scoped**

Inspect `.github/workflows/dependabot-auto-merge.yml`.
Expected: It still enables squash auto-merge only for `dependabot[bot]` updates that are not major; GitHub waits for the required `Build & Verify` check before completing the merge.

PR #54 was queued and merged after its `Build & Verify` check passed, with user approval.
