# Playtest Scoring Rubric & Classification Rules

> **Important Disclaimer:** AI playtest scores are structured heuristic evaluations, **not** measured human user satisfaction. Single runs carry behavioral variance; use ≥2 runs or multi-commit trends before declaring a regression or improvement.

## 10-Category Rubric (1–5 Scale)

| Category | 1 (Broken) | 3 (Functional) | 5 (Premium) |
| :--- | :--- | :--- | :--- |
| **Onboarding** | Cannot reach lobby without help | Reaches lobby with minor hesitation | Zero-friction entry in <30s; crystal-clear first impression |
| **Usability** | Frequent misclicks, dead ends | Core flows work; some friction | Effortless primary actions, clear hierarchy, 44px+ targets |
| **Game clarity** | Unclear what to do or why events happened | Understandable after reading/trial | Every phase, role, and outcome is immediately legible |
| **Visual quality** | Broken layout, generic or clashing styles | Clean and readable | Cohesive Woodcut Almanac craft, strong typography and framing |
| **Game feel** | Flat, confusing transitions, dead waits | Smooth transitions, basic feedback | Dramatic pacing, crisp phase shifts, engaging waiting/ghost states |
| **Performance** | Slow loads, visible lag, stalled sync | Responsive under normal use | Snappy (<200ms tap response), instant phase updates |
| **Accessibility** | Missing labels, keyboard traps, poor contrast | Basic semantics intact | Full ARIA clarity, 44px targets, readable at 200% text |
| **Reliability** | Crashes, stuck phases, console/network errors | Minor recoverable glitches | Zero console/network errors, seamless reconnect and rematch |
| **Multiplayer experience** | Sync failures, secret leaks, confusing waits | Playable with minor coordination friction | Effortless invite, zero leaks, engaging social rhythm |
| **Replay motivation** | Exhausting or flat ending | Would play again if asked | Memorable Game Over, awards/score, immediate urge to rematch |

## Severity Taxonomy

- **P0 — Blocking:** Prevents completing a game, crashes to a white screen, leaks secret roles, or corrupts room state.
- **P1 — Major:** Causes significant confusion, repeated misclicks, broken mobile layout, or forces reload/explanation.
- **P2 — Improvement:** Noticeable friction, sub-44px touch targets, unclear copy, or missed game-feel polish.
- **P3 — Polish:** Minor visual, typographic, or copy refinements.

## Epistemic Classification (Required on Every Finding)

1. **Verified Bug:** Directly observed technical or functional defect with concrete evidence (screenshot, console/network error, DOM measurement, or trace).
2. **Subjective AI Assessment:** AI evaluation of visual aesthetics, copy tone, pacing, or perceived clarity.
3. **Real-Human Hypothesis:** Experience question that cannot be proven by AI alone (e.g., audio atmosphere, social laughter at a real table, real-finger ergonomics on physical phones).

## Regression Protocol

When running `/playtest regression`:
1. Match viewport, persona, and scenario to the baseline report.
2. Compare Verified Bugs first (fixed / persisting / newly introduced).
3. Treat 1-point rubric shifts as noise unless backed by concrete UI/telemetry changes or confirmed across ≥2 runs.
