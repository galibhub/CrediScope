# Human-friendly prediction explanation refinement

Date: 2026-12-04

## Findings before the change

- The saved classifier returns `predict_proba(...)[0, 1]`; class 1 is serious delinquency within two years. The configured validation-selected threshold is returned in the response and class 1 is selected when score >= threshold.
- `/explain` rebuilds model features from the submitted ten inputs, computes its own probability and class, and extracts SHAP class index 1. The returned class/probability/threshold are therefore checked against the prediction before the UI presents them.
- The SHAP output scale is the configured raw model output (log-odds). Signed positive values push the class-1 raw score upward; negative values push it downward. They are not probability-point changes and do not establish causes.
- API response contains 15 ordered transformed factors, `base_value`, `raw_model_output`, and `shap_sum_plus_base`. Backend computes the sum as base plus all returned class-1 contributions; its prediction endpoint also returns the same input's probability and class.
- Frontend already had a central mapping for the ten submitted API inputs and the two documented engineered payment features. It avoids presenting transformed/imputed values as submitted input values. Unknown feature names had neutral humanized labels but lacked an explicit “meaning unverified” note.
- Before this pass, immediate results showed every directional row and numerical direction chart by default; scenario/history/PDF each presented a different technical summary. Simple-reader guidance was spread across notices.

## Changes

- Added `buildPlainLanguageSummary` using strongest actual SHAP factors, existing input-derived feature mapping, and verified meanings. Unknown transformed names explicitly carry a “meaning not verified” description.
- Immediate result now leads with “Why did the model make this prediction?”, a dynamic cautious summary and three strongest factors per direction; additional factors remain available with an expansion control. Submitted, missing and verified derived input values are distinguished. Native `<details>` disclosures remain keyboard-operable.
- Technical disclosure preserves all factor rows and raw SHAP values and now explicitly identifies class 1, raw log-odds scale, base, raw model output, sum and their residual.
- Added concise “How to read this result” guidance. No risk bands were introduced and raw attributions are never converted to probability points.
- Reused the shared summary in saved history (without recomputation), scenario results, and PDFs. Scenario factors are now described in human language with input values; reports retain the full detailed SHAP listing and limitation language.
- Batch predictions have no individual `/explain` response in the existing API contract, so no SHAP explanation is invented for batch rows.

## Files changed

- `frontend/src/lib/explanation.ts`
- `frontend/src/lib/explanation.test.ts`
- `frontend/src/components/data/IndividualPredictionExplanation.tsx`
- `frontend/src/components/data/ScenarioComparison.tsx`
- `frontend/src/pages/HistoryPage.tsx`
- `frontend/src/lib/assessmentReport.ts`
- `frontend/src/pages/PublicExperience.test.tsx`
- `frontend/src/pages/workflows.test.tsx`
- `frontend/src/styles.css`
- `docs/STATUS.md`, `docs/CHANGELOG.md`, `docs/DECISIONS_LOG.md`

## Verification

- `npm run typecheck` — passed.
- `npm run lint` — passed.
- `npm test -- --run` — **53 tests across 13 files passed**.
- `npm run build` — passed.
- Backend source was inspected for SHAP class selection, output scale, additivity fields and prediction parity; it was not modified. No database records were created/deleted and no model, threshold, SHAP artifacts or held-out metrics changed.

## Limits

- SHAP remains a model-behavior explanation, not a causal explanation or a breakdown of probability points.
- The UI cannot provide safe natural-language meanings for undocumented transformed features; these are identified as unverified.
- The batch API returns predictions but not per-row SHAP; batch rows remain explanation-free unless the API is deliberately extended later.
