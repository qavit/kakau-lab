# Interference 200% root-font reflow repair

The original horizontal page overflow is reproduced on main `c17159b555fdba68fe05a603941181d0d4cac929` and repaired by changing only the concept-summary display-formula overflow rule in `components/interference/InterferenceSummary.tsx`. Draft delivery; Owner acceptance and any release remain separate.

## Reproduction and cause

At `/interference`, set the viewport to 390×844, store `kakau-lab-interference-sidebar=open`, set `html{font-size:200% !important}`, and select activity `antiphase`. The original `interference-c4.spec.ts:72` fails: `document.documentElement.scrollWidth = 435`, `innerWidth = 390`.

The source is **below the simulator**, in the third concept-summary card (“同調不等於同相”):

- `.if-summary__formulas .formula` is 228px wide, beginning at x=81px.
- Its MathJax `mjx-container` has `max-width:100%`, but its intrinsic SVG is 354.4375px wide, reaching x=435.4375px.
- `.formula` explicitly uses `overflow:visible`; both the MathJax box and its ancestors allow the SVG to paint outside the card, extending document scroll width.
- The simulator's rail also has intrinsic-width content, and closed advanced controls have offscreen geometry. Neither is the source of this document-level 435px overflow. Changing rail grid/min-width alone left the document at 435px.

## Minimal repair

Replace that one scoped `overflow:visible` declaration with `overflow-x:auto;overflow-y:hidden`. Preserve formula dimensions, font size, scientific notation, content, and all simulator code. Enlarged equations scroll locally at their existing size; the page reflows vertically. No global overflow suppression, SVG scaling, shared layout/theme change, or model/Canvas modification.

Chromium's native scroll-container focus permits focusing an overflowing equation and using ArrowRight to reveal its remaining content. The regression test verifies actual focus and keyboard scrolling, in addition to scroll geometry. No new tab stops are introduced on equations that fit.

## Matched acceptance matrix

Both captures use Chromium, Light UI, sidebar open, activity 3, paused t/T=0, no P, dismissed plot hint; only source revision differs. Root-font enlargement is CSS root font size, not browser zoom. Each link is a full-page screenshot.

| Viewport | Root font | scrollWidth before → after | Plot width before = after | Screenshots |
| --- | --- | --- | --- | --- |
| 360×800 | 100% (16px) | 360 → 360 | 322.8125 | [Before](before/360-800-100.png) · [After](after/360-800-100.png) |
| 360×800 | 200% (32px) | 435 → 360 | 303.625 | [Before](before/360-800-200.png) · [After](after/360-800-200.png) |
| 390×844 | 100% (16px) | 390 → 390 | 352.8125 | [Before](before/390-844-100.png) · [After](after/390-844-100.png) |
| 390×844 | 200% (32px) | 435 → 390 | 333.625 | [Before](before/390-844-200.png) · [After](after/390-844-200.png) |
| 1280×800 | 100% (16px) | 1280 → 1280 | 487.03125 | [Before](before/1280-800-100.png) · [After](after/1280-800-100.png) |
| 1440×900 | 100% (16px) | 1440 → 1440 | 622.640625 | [Before](before/1440-900-100.png) · [After](after/1440-900-100.png) |

Measurements: [before](before/measurements.json), [after](after/measurements.json). Captures retain the natural page width, so the original overflowing screenshot is 435px wide. Formula SVG sizes remain unchanged; local horizontal scrolling at 200% is intentional, with the entire equation reachable.

The new `interference-text-reflow.spec.ts` adds the six matrix conditions × Light/Dark (12 cases), checks all five activities, 44px controls, advanced panel, keyboard P placement and movement, projection round trip, no page overflow, and unscaled scrollable equations. ThemeMenu bounds/focus are mandatory at 100%; the known 200% limitation below is isolated in four separate expected-failure tests so it cannot mask a reflow regression. Existing C2/C3/C4 coverage verifies focus, contrast, colors, waveform, playback, numerical readouts, dialogs, and desktop geometry.

## Scientific/interaction parity

[parity.json](parity.json) contains SHA-256 comparisons for six conditions at the same keyboard-placed P (Enter, ArrowRight), paused t/T=0: P position, rendered measurement text, geometry text, scientific SVG, Canvas data URL, and waveform markup. All 36 field comparisons are equal. This controlled comparison toggles only the original versus repaired CSS in the same synchronized DOM, waiting for measurement MathJax first.

The original independent page captures also show identical Canvas/SVG/waveform hashes for all six conditions. Their first-pass readout hashes differ in three captures because they sampled before asynchronous measurement MathJax completed; these are not used as proof of readout regression or parity. The synchronized comparison resolves that sampling limitation.

## Checks and baseline classification

- Main dev, existing Interference desktop E2E: **58 passed / 1 failed**. The sole failure is the original C4 390px/200% overflow. [Baseline log](baseline-interference.log).
- Interference dev E2E (desktop and mobile): **75/75 passed**, including the original C4 failure and 12 new reflow cases. [Log](interference.log). The final expanded reflow/ThemeMenu observation run is recorded separately below.
- Existing **Interference** ThemeMenu production E2E: **5/5 passed** (44px trigger, keyboard, Escape, outside click, focus return, selection, 1440/390/360 bounds). [Log](theme-menu.log). This is not a claim that all cross-module ThemeMenu tests passed.
- `npm run lint`: 0 errors; 2 unchanged warnings in `StandardAtmosphereLab.tsx`. [Log](lint.log).
- `npm test` (includes production build and all unit tests): **500/500 passed**. [Log](test.log).

Initial broad dev runs were discarded as release evidence: a file filter matched the worktree directory name, and two Playwright invocations reused `test-results`, causing artifact ENOENT errors. The broad dev ThemeMenu run also encountered menu-open timeouts during concurrent work. Final suites use distinct output directories. A broader production ThemeMenu attempt also stopped at Solar networkidle timeout (12 passed, 1 failed, 2 interrupted, 33 not run); [log](cross-module-theme-incomplete.log). Its main classification is **unverified**, and it is not evidence of Interference regression. The completed production ThemeMenu check is limited to Interference. No shared runtime or existing test is changed. These incomplete runs do not establish a new product regression or a main failure.

The historical 10 lifecycle failures described in PR #42 concern the dev-only harness on **production**. This change tests Interference on dev, where that harness is available, and does not change its deployment contract. No Electrostatics science suite is included in this bounded repair.

### Known 200% ThemeMenu limitation (reproduced before and after)

Opening the shared menu at 360/390px with a 32px root font makes its 14rem list too wide for its anchor. The existing runtime flips it to left alignment, which can extend beyond the right edge and be clipped by the simulator shell. This is separate from page-level overflow and is **not repaired by the summary rule**. Baseline measurements were taken with the actual main version of `InterferenceSummary.tsx` restored in this same isolated worktree, then the repaired file was restored. Menu document-space position/size are unchanged; baseline document overflow allowed a different horizontal scroll offset during the click.

- [Before measurements](before/theme-200.json) / [after measurements](after/theme-200.json).
- 360px: [before](before/theme-200-360.png) / [after](after/theme-200-360.png).
- 390px: [before](before/theme-200-390.png) / [after](after/theme-200-390.png).
- **Final observation run: 12 mandatory cases passed; 4 known failures occurred as expected** (Playwright reports 16 expected outcomes). Four explicit expected failures cover 360/390 × Light/Dark; the 12 mandatory reflow tests remain independently enforced. [Final observation log](reflow-final.log).

Do not interpret expected failures as accessibility PASS. This PR fixes the original page overflow, but the full 200% ThemeMenu acceptance remains open. No shared theme runtime or unrelated Lab is changed.

## Reproduce the evidence

Use a clean checkout at the main SHA for `before`, then this branch for `after`; install dependencies and start `npm run dev -- --port 3017`. Run `node docs/audits/interference-a11y-20261211/capture.mjs before` / `after` respectively (copy the capture script into the baseline checkout when reproducing). Run `node docs/audits/interference-a11y-20261211/parity.mjs` on the repaired checkout for the synchronized comparison. Capture scripts expect localhost:3017 and write under this audit directory. Measurement JSON stores hashes instead of large Canvas payloads.

```sh
BASE_URL=http://localhost:3017 PLAYWRIGHT_OUTPUT_DIR=test-results-interference npx playwright test 'tests/e2e/interference-[^/]+\.spec\.ts$' --workers=2
npm run lint
npm test
# In a separate terminal after build:
npm run start -- --port 3018
BASE_URL=http://localhost:3018 PLAYWRIGHT_OUTPUT_DIR=test-results-theme npx playwright test 'tests/e2e/theme-menu\.spec\.ts$' --grep 'ThemeMenu Interference:' --workers=1
```

## Limits, recommendation and rollback

Recommend **ITERATE for full acceptance**: the original summary-overflow repair is ready for review, but Owner must decide whether to accept this bounded slice with the separately evidenced pre-existing 200% ThemeMenu limitation or authorize that follow-up; this is not an Owner decision, WCAG certification, merge, or production approval. Chromium desktop and emulated mobile only. Physical phones, screen readers, Firefox/WebKit, /en completeness, 400% zoom, and a full WCAG audit are not verified here. Native keyboard focus for scroll containers is verified in the tested Chromium; older browsers may differ. No scientific image has been rescaled.

Rollback: revert this PR's commit to restore the original single summary CSS declaration and remove its regression/evidence additions. No data migration, state-schema change, configuration, or deployment rollback is needed. The old 435px overflow would return.
