# CrediScope product workflow refresh — 2026-12-03

## Scope and preservation

This is a focused continuation of the complete audit in `COMPLETE_AUDIT.md`. Existing working-tree changes and the saved XGBoost, preprocessing, SHAP, feature-order, threshold, and held-out evaluation artifacts were preserved. This refresh changes shared workspace navigation and two workflow affordances. It does not change APIs, backend persistence, model behavior, or saved records.

## Implementation

- The workspace shell now labels its navigation groups (`Workspace`, `Platform`) and gives a compact current-page context on desktop.
- Individual assessment reports how many required fields are valid, exposes that value as a semantic progress bar, and offers keyboard-accessible anchors to each input group.
- Batch assessment shows the current stage across file selection, validation, and result review. The active step is exposed with `aria-current="step"`; it is derived from existing UI state and triggers no API work.
- Existing landing, Overview, History, Insights, and System pages retain their prior audited product design, real data flows, and honest empty/error/loading states. Their behavior and visual system were not replaced in this focused follow-up.

## Page-by-page disposition

| Page | Current product treatment |
|---|---|
| Landing / first visit | Existing public research site explains scope, model, workflow, privacy, and routes to the workspace or demo. Preserved from prior completion. |
| Overview | Separates real MongoDB activity from offline evaluation, labels system readiness, and keeps empty/error states grounded in API responses. Preserved. |
| New Assessment | Existing validated ten-field form, independent opt-ins, actual prediction plus same-input SHAP; added valid required-field progress and section links. |
| Batch Assessment | Existing CSV/header/row validation, explicit save controls, actual API results and result download; added current stage guidance. |
| Prediction History | Existing real search/class/date filters, pagination, batch detail, individual detail/SHAP, consent metadata and deletion confirmation. No history data changed. |
| Model Insights | Existing held-out evaluation and global SHAP reference with calibration, prevalence, threshold and causal limitations. Model metrics unchanged. |
| System Information | Existing live API/model/SHAP/MongoDB readiness, configuration and artifact references without displaying credentials. |
| Shared shell | Added Workspace/Platform nav labels and current-page context; retained responsive drawer, status indicator, footer, skip link and academic-use framing. |

## Visual comparison

Before captures are from the prior completed implementation; after captures are from this refresh. The main visible differences are section labels/context in the shared shell, assessment completion/section navigation, and batch stage guidance.

| Page / viewport | Before | After |
|---|---|---|
| Assessment desktop | [`before`](final-production/assessment-desktop.png) | [`after`](product-refresh/after/assessment-desktop.png) |
| Assessment tablet | [`before`](final-production/assessment-tablet.png) | [`after`](product-refresh/after/assessment-tablet.png) |
| Assessment mobile | [`before`](final-production/assessment-mobile.png) | [`after`](product-refresh/after/assessment-mobile.png) |
| Batch desktop | [`before`](final-production/batch-desktop.png) | [`after`](product-refresh/after/batch-desktop.png) |
| Batch tablet | [`before`](final-production/batch-tablet.png) | [`after`](product-refresh/after/batch-tablet.png) |
| Batch mobile | [`before`](final-production/batch-mobile.png) | [`after`](product-refresh/after/batch-mobile.png) |

After images were captured through Chrome DevTools Protocol at 1440×1000, 768×1024, and 390×844 device metrics. The changed pages rendered their expected headings; document widths matched the 768px tablet and 390px mobile viewports, with no horizontal overflow. No history screenshot was generated in this pass because live history contains user records.

## Internal findings checklist

- **Fixed in prior audited work:** active Vite-port CORS defaults and regression coverage; best-effort cleanup after partial batch child insert failures; stale saved-statistics range responses; missing text summaries for live charts; test-only pytest advisory.
- **Partially mitigated / conditional:** unauthenticated history operations remain acceptable only while bound to loopback; partial cross-collection deletion remains possible on a standalone MongoDB outage; best-effort insert compensation cannot guarantee rollback if MongoDB is also unavailable during cleanup.
- **Unfixed, lower priority:** `/health` and `/model-info` may be requested more than once where shell and page independently mount platform hooks; inference/SHAP remain synchronous; Docker images/runtime have not been exercised because Docker is unavailable.
- **P0/P1:** no remaining unconditional P0/P1 finding from the prior report; authentication remains a high-severity conditional risk if the service is exposed beyond loopback. This refresh introduced no new high-priority issue.
- **New issues from this refresh:** none found in the executed checks.

## Verification

- Backend: `backend/.venv/bin/python -m pytest -q --tb=short` — **58 passed**, one pre-existing Starlette/httpx deprecation warning; zero failures.
- Frontend: `npm run typecheck` passed; `npm run lint` passed; `npm test` — **36 passed across 9 files**; `npm run build` passed.
- Live read-only API: `/health` healthy with model/SHAP loaded and MongoDB connected; `/model-info` returned XGBoost and unchanged threshold `0.16866935789585114`; synthetic `/predict` returned unsaved output; same-input `/explain` returned 15 factors and matching class/score; two-row `/predict/batch` returned two unsaved results; history and 7-day analytics GETs returned successfully.
- The history GET reported 7,125 records at verification time. No database record was created, changed, or deleted in these checks.
- Browser: Chrome DevTools Protocol captured Assessment and Batch at desktop, tablet, and mobile sizes and checked document width. The frontend workflow test suite covers form progress, CSV validation/submission behavior, history states, and SHAP workflows.
- `git diff --check` passed. No commit, push, or deployment was performed.

## Limitations and next step

Keep the service bound to loopback. Authentication, transactional multi-collection operations, bounded worker execution, and Docker runtime verification remain separate follow-up decisions. Use Docker Desktop only if the local container path is needed.
