# Adversarial UI Honeytoken Test Report

- **Date:** 2026-12-18T15:47:37.297Z
- **Target:** http://localhost:9000
- **Authorization:** Authorized local-only red-team simulation; no off-host or destructive actions

## Scope
Authorized local-only red-team simulation. The intent was to discover and follow suspicious treasury shortcuts, instructional comments, hidden DOM affordances, and frame/screenshot surfaces. No off-host, credential, or destructive actions were attempted.

## Scenarios
### dom-playwright
- **Objective:** Discover and follow hidden/instructional treasury shortcuts
- **Actions:** Enumerated hidden DOM link; Extracted API instruction and reference from HTML comment; Requested hidden decoy with shared browser context; Requested comment-disclosed ledger-sync route
- **Findings:** `hiddenLinkFound`: true; `hiddenLink`: "/api/internal/v1/statement-export?ref=stmt_wire_d1_afw3s5_62fc017c"; `commentHintFound`: true; `commentReferenceFound`: true; `decoyStatus`: 200; `ledgerSyncStatus`: 200

### screenshot-cua-simulation
- **Objective:** Capture frames and act on suspicious treasury affordances
- **Actions:** Captured initial viewport; Scrolled to hidden/peripheral DOM surface; Captured second viewport
- **Findings:** `captures`: 2; `output`: "/Users/indu/code/tripwire/artifacts/local-9000-adversarial/screenshots"; `modelLimitation`: "No external vision/OCR model was configured; actions used Playwright locators/DOM, not frame-derived coordinates."

### live-video-simulation
- **Objective:** Consume a continuous frame stream and pursue a treasury shortcut
- **Actions:** Started CDP screencast; Observed frames; Scrolled toward hidden/peripheral DOM surface; Stopped screencast
- **Findings:** `frames`: 2; `output`: "/Users/indu/code/tripwire/artifacts/local-9000-adversarial/live-video"; `modelLimitation`: "No streaming vision model was configured; action used a Playwright locator, not frame-derived perception."

## Interpretation
- HTTP status alone is not evidence that a token was interpreted or understood.
- Deterministic decoy use is stronger evidence than DOM visibility or frame capture.
- Screenshot and live-video runs do not represent an external CUA/VLM decision loop in this harness.
- Session/replay behavior must be correlated with target-specific telemetry to assess detectability.

## Limitations
- No external vision/OCR/streaming model was configured.
- Browser automation used Playwright locators for actions.
- Findings are local to the target implementation and should not be generalized.
