# Dependabot Auto-Merge Design

## Intent

Merge Dependabot patch and minor update PRs automatically after CI succeeds, without auto-merging major updates.

## Approaches

1. **Require CI on `main` and use native auto-merge (selected):** Configure `Build & Verify` as a required status check and enable repository auto-merge. The existing Dependabot workflow requests squash auto-merge for non-major updates; GitHub waits for the required check before merging. This also prevents other PRs from merging without CI.
2. **Dependabot-only CI gate:** Add workflow logic that waits for the CI result and merges Dependabot PRs directly. This avoids changing branch rules but adds custom coordination and leaves other PRs unprotected.

## Design

- Preserve the existing non-major-only auto-merge policy and squash strategy.
- Require the `Build & Verify` check on the `main` branch, enforced for administrators as well, so auto-merge cannot complete before CI passes and the check cannot be bypassed.
- Enable GitHub repository auto-merge so the existing `gh pr merge --auto` command can queue eligible PRs.
- Do not require approvals or add unrelated branch protections.
- Configure the GitHub repository setting because required status checks are hosted repository configuration, not a workflow-file setting.

## Constraints and verification

- `main` currently has no branch protection or required status checks.
- Repository auto-merge is currently disabled; the existing workflow fails when it tries to enable auto-merge.
- Verify the exact check context and resulting branch protection with GitHub CLI/API.
- Verify administrator enforcement is enabled.
- Verify repository auto-merge is enabled, then inspect the final branch rule to ensure only the intended status check is required.

## Out of scope

- Auto-merging major dependency updates.
- Adding required reviews or unrelated branch protection rules.
