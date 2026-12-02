# Implementation Roadmap and Acceptance Checks

Execute phases in order. Do not skip backend verification to start styling the frontend.

## Phase 0 — Repository and model-contract audit
- Inspect all existing files and dependencies.
- Verify paths, required artifacts, model columns, threshold, SHAP background and test report values.
- Run syntax checks and existing backend tests where dependencies permit.
- Identify bugs before refactoring. Do not retrain or rewrite the model.
**Exit:** concise audit in `docs/STATUS.md`; exact command results; identified blockers and proposed minimal changes.

## Phase 1 — Complete and harden FastAPI backend
- Preserve the model pipeline and implement clean request/response schemas, prediction service, SHAP service and routes.
- Keep exact feature engineering and null/special-code handling from `DATA_AND_MODEL_CONTRACT.md`.
- Add tests for valid prediction, missing optional inputs, 96/98 rejection, negative/invalid values, batch limits, SHAP shape/direction and prediction parity with direct pipeline inference.
- Add clear error responses, startup artifact checks, safe CORS configuration and logs that do not contain borrower inputs.
**Exit:** backend starts locally; OpenAPI docs work; all backend tests pass; model prediction from API matches direct saved-pipeline prediction for the same input within numerical tolerance; docs updated.

## Phase 2 — MongoDB and prediction history
- Use the official PyMongo Async driver, environment config and optional Docker Compose MongoDB service.
- Store prediction metadata. Save borrower feature snapshots only after explicit opt-in; no names/IDs/emails/phones.
- Add paginated history and delete endpoints; database unavailable should fail clearly without corrupting prediction behavior.
- Do not seed fake data.
**Exit:** MongoDB lifecycle and indexes initialize; mocked create/list/delete tests pass; unconfigured history reports `503`; opt-in behavior and privacy text are documented; optional live tests remain gated on `MONGODB_URI`.

## Phase 3 — Frontend foundation and visual system
- Scaffold React + TypeScript + Vite + Tailwind in `frontend/`.
- Implement app shell, sidebar/navigation, responsive layout, reusable form/table/metric/alert/empty-state components and typography/color tokens from `DESIGN_SYSTEM.md`.
- Add typed API client and environment config; no mock prediction logic.
**Exit:** app builds; six routes render; responsive breakpoints and mobile navigation are implemented; no fake metrics/history; API is typed but not called until Phase 4; visual system follows `DESIGN_SYSTEM.md`.

## Phase 4 — End-to-end product workflows
- Build Overview using the real exported offline test metrics/CSV artifacts.
- Build New Assessment with all ten inputs, correct optional handling, API prediction and per-record SHAP explanation.
- Build Batch Analysis using the batch API and CSV download.
- Build History using MongoDB-backed endpoints and privacy-aware save/delete controls.
- Build Model Insights with global SHAP and the validation example labeled correctly.
**Exit:** each workflow works against the real backend; empty/error/loading states are complete; no fabricated results; user-facing disclaimers visible.

## Phase 5 — Final verification and handoff
- Run backend tests, frontend tests, lint/type checks and production build.
- Add/update Docker Compose and setup instructions for Mac Apple Silicon.
- Verify `.env` and secrets are ignored; inspect git diff for model/report changes.
- Capture a concise architecture, API, schema, setup, troubleshooting and agent-resume guide.
- Do not deploy publicly or claim regulatory/production readiness.
**Exit:** exact tests and build results recorded; `docs/STATUS.md`, `docs/CHANGELOG.md`, `docs/DECISIONS_LOG.md` and README updated; next human action is clear.
