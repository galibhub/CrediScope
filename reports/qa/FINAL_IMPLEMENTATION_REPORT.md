# CrediScope — Final Product Refinement Report

**Date:** 2026-12-03  
**Recovery checkpoint:** `4b23ad552a935d0a2ef3d6d781eda9b9f546b247` (`master`, same as `origin/master` at start)  
**Delivery status:** Implemented and verified; working tree intentionally uncommitted.

## Summary

Continued from the existing checkpoint without repeating or undoing the earlier audit and implementation. Fixed the public Home navigation defect, completed several user-facing assessment/reporting and batch workflow improvements, consolidated duplicate platform status requests, refreshed model documentation, and added regression tests. Existing model behavior, persistence contracts, and user history were preserved.

## Page-by-page UX changes

| Page or shared area | Improvements in this continuation |
| --- | --- |
| Landing page | The shared CrediScope logo now navigates to public `/`; workspace users can also select a visible Home link. Existing landing-page introduction and workspace entry are retained. |
| Overview dashboard | Retains live, real-history-only summaries and current empty/error states. Shares the shell’s single health/model-info request pair. No live-record screenshot was saved. |
| New assessment | After an actual API prediction, users can download a PDF with the actual result and any matching individual SHAP explanation. The report distinguishes returned evidence from data that was not retained. A scenario comparison reuses the existing predict/explain API with persistence disabled. |
| Batch assessment | Clearer file/validation/results stages; distinct header-only template and synthetic sample downloads; rejected-row CSV preserves the original row values and rejection reasons; successful-result export has source-order/multirow regression coverage. |
| Prediction history | Existing real-record filters, paging and detail view remain. Saved records can be exported as PDFs from only their saved snapshot and matching saved SHAP data; no SHAP is recomputed for old history. Screenshots were intentionally omitted because the connected database contains user records. |
| Model insights | Retains artifact-backed evaluation and explanation content; now reads shared platform status data without duplicate health/model-info requests. |
| Methodology | Clarifies the documented threshold selection, class imbalance, held-out metrics, and the difference between 10 API inputs, 14 pipeline columns and 15 SHAP outputs. |
| System information | Uses shared health/model-info data, retaining explicit API, model, SHAP and MongoDB readiness states. |
| Navigation/shared shell | Home and Overview are distinct routes; logo returns to public home. Mobile drawer supports Escape, accessible control labels, and focus handling. Current route context is based on React Router. |

## Bugs fixed and reliability work

- The logo previously kept users in the workspace. It now routes to `/`, with regression tests for logo, Home, Overview, mobile drawer, browser back and forward.
- PDF output uses the actual prediction response, fixed threshold, model version, timestamp and limitation language. It adds individual SHAP only when the explanation matches the prediction; missing snapshot/SHAP data is stated rather than invented.
- What-if comparisons are explicitly hypothetical and non-causal. Every call sends persistence flags as false; no history is created.
- Batch rejected rows now remain actionable with original source cells and validation reasons. Equal-valued rows are retained separately, since equal model inputs do not establish that they are the same person or assessment.
- Platform health/model-info requests are provided once through the shared application shell context.
- Model card and methodology counts/metrics were reconciled against checked-in artifacts. Saved XGBoost model and preprocessing, decision threshold, feature order, SHAP artifacts and offline test metrics were not changed.

## Visual evidence

Chrome 158 screenshots were refreshed after waiting for lazy-loaded routes to finish rendering. Six pages have desktop, tablet and mobile captures under [`ultimate-final`](ultimate-final/): landing, assessment, batch, insights, system and methodology. All eight routes were also checked at all three viewports; overview/history were inspected only for route rendering and layout dimensions to avoid capturing connected user records.

Assessment before/after at desktop size:

| Before | After |
| --- | --- |
| [Earlier assessment capture](final-production/assessment-desktop.png) | [Current assessment capture](ultimate-final/assessment-desktop.png) |

The current assessment adds required-field progress, section links and explicit separate history/input/SHAP consent language. The current batch page makes workflow stages, CSV choices and validation rules visible before a file is selected. Both were visually inspected at desktop; tablet/mobile route rendering and overflow checks also passed.

## Verification report

| Check | Result |
| --- | --- |
| Backend suite: `MONGODB_URI='' .venv/bin/python -m pytest -q --tb=short` | **56 passed, 2 skipped** (the opt-in live-write tests); one existing Starlette/httpx deprecation warning. |
| Frontend `npm run typecheck` | Passed. |
| Frontend `npm run lint` | Passed. |
| Frontend `npm test -- --run` | **51 passed across 13 files.** |
| Frontend `npm run build` | Passed (Vite production build). PDF library remains a lazy-loaded chunk. |
| Live `/health` | Healthy; model, SHAP artifacts and MongoDB connected. |
| Live `/model-info` | Model version `1.0.0`; threshold `0.16866935789585114`; prediction period “Within 2 Years”. |
| Individual prediction + matching SHAP | Actual synthetic unsaved prediction; same predicted class and probability; **15 SHAP factors**. |
| Batch prediction | Actual two-row synthetic batch; both responses reported `persisted=false`. |
| History and analytics | Read-only requests succeeded; history and all-history analytics both reported 7,125 records. No history record was created or deleted; count remained 7,125. |
| Browser routes and responsive layout | 8 routes × 3 viewports = **24 combinations**; all route headings rendered, no horizontal document overflow. |
| Browser workflows | Synthetic assessment, SHAP, what-if, mixed-validity batch and PDF download exercised with persistence off. Browser console/network error list was empty in the interactive pass. |
| PDF output | Browser download inspected; file begins with `%PDF-`. PDF content generation also has an automated regression test. |
| Batch CSV correctness | Unit tests cover rejected-row values/reasons, result source order and retaining every successful row. |
| Protected artifact diff | `git diff --quiet HEAD -- backend/models backend/artifacts/shap reports/final_test_metrics.csv` returned clean. |
| Whitespace validation | `git diff --check` passed. |

No test wrote or deleted real user records. Live prediction checks used synthetic inputs and explicit persistence-off defaults. Browser screenshots of overview/history were omitted because real saved history is connected.

## Changed files

- Documentation: `docs/STATUS.md`, `docs/CHANGELOG.md`, `docs/DECISIONS_LOG.md`, `docs/model_card.md`, `reports/qa/FINAL_IMPLEMENTATION_REPORT.md`.
- Frontend dependencies: `frontend/package.json`, `frontend/package-lock.json` (adds `jspdf`).
- Shared shell/status: `frontend/src/components/layout/AppShell.tsx`, `frontend/src/components/layout/AppShell.test.tsx`, `frontend/src/hooks/usePlatformData.ts`, `frontend/src/hooks/platformDataContext.ts`, `frontend/src/hooks/PlatformDataProvider.tsx`, `frontend/src/hooks/usePlatformData.test.tsx`.
- Reporting and scenario flow: `frontend/src/lib/assessmentReport.ts`, `frontend/src/lib/assessmentReport.test.ts`, `frontend/src/components/data/IndividualPredictionExplanation.tsx`, `frontend/src/components/data/ScenarioComparison.tsx`, `frontend/src/components/data/ScenarioComparison.test.tsx`, `frontend/src/pages/AssessmentPage.tsx`, `frontend/src/pages/HistoryPage.tsx`.
- Batch and methodology: `frontend/src/lib/csv.ts`, `frontend/src/lib/csv.test.ts`, `frontend/src/pages/BatchAssessmentPage.tsx`, `frontend/src/pages/MethodologyPage.tsx`, `frontend/src/pages/workflows.test.tsx`, `frontend/src/styles.css`.
- Visual evidence: 18 screenshots in `reports/qa/ultimate-final/`.

## Remaining limitations

- The service stays bound to loopback. Authentication/public deployment would require an explicit deployment and identity strategy and was not added.
- Batch deletion across MongoDB collections is not transactionally atomic on a standalone server; synchronous inference can also limit throughput.
- Browser checks cover route rendering, responsive dimensions and the exercised workflows, not a formal WCAG audit or exhaustive browser/assistive-technology matrix.
- Docker runtime was not revalidated in this continuation.
- History UI retains the existing newest-first ordering and search/filter/page controls; customizable sort fields were not added.

## Final status

No commit, push, deployment, model retraining, model replacement, threshold change, artifact change, or database write/delete was made. The checkpoint remains available for recovery, and the resulting implementation is in the working tree.

## Follow-up: reported Home link absent from localhost:5173

On 2026-12-03, the running page was rechecked. The cause was a stale/different checkout: port 5173 was running Vite from `/Users/galib/Downloads/CrediScope-main/frontend`, while the completed changes were in `/Users/galib/Downloads/CrediScope/frontend`. That server was replaced with this repository's Vite server on 127.0.0.1:5173; its current process working directory was verified. The existing same-repository Vite server on 5174 remains available.

The Home link was moved above the Workspace group, with a house icon and accessible label. The complete branding area remains a React Router link to `/`; Overview remains `/workspace`. Browser verification on the active port confirmed: `/` renders the landing page; Home is visible before Workspace on desktop and routes to `/`; the logo has `href="/"` and navigated home from all six workspace routes; mobile Home is visible and closes the drawer after navigation; a direct nested-route refresh rendered successfully; browser back/forward changed workspace routes correctly. The route tests now additionally cover the logo href and return behavior from every nested route. Current screenshots: [`desktop`](ultimate-final/workspace-home-navigation-desktop.png) and [`mobile drawer`](ultimate-final/workspace-home-navigation-mobile.png).

Follow-up verification: `npm test -- --run src/components/layout/AppShell.test.tsx` — **5 passed**; `npm run typecheck` and `npm run lint` passed. No backend/API, MongoDB, model, SHAP, threshold, or metrics changed.
