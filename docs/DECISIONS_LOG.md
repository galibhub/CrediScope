# Decisions Log

## 2026-12-07 — Local showcase isolation and startup
- **Use `crediscope_staging` for live showcase writes:** the existing `crediscope` database contains user history, while staging was empty and had the required indexes. Override `MONGODB_DATABASE` per process; preserve the existing `.env` value and data.
- **Require staging/showcase suffix for diagnostic CRUD:** the checker permits `--crud` only for a database ending in `_staging` or `_showcase`, uses a unique synthetic ID, and deletes it in `finally`. Regular preflight remains read-only.
- **Bind the local launcher to loopback and refuse occupied ports:** never terminate an unrelated listener; stop both child services when the user presses Ctrl-C. Require MongoDB readiness before launching the UI.
- **Use Atlas on this Mac; document MongoDB Community as fallback:** Atlas DNS, TLS, ping, reads, indexes and CRUD work here. Friend laptop network/IP access has not been verified; Docker and `mongod` are not installed on this Mac.
- **Do not fabricate history:** the sample CSV contains only synthetic inputs (2 valid, 1 invalid); all displayed predictions and SHAP explanations come from the saved artifacts. History persistence remains opt-in and input snapshots remain off by default.

## 2026-12-07 — Readiness and known production-origin CORS
- **Separate process liveness from full readiness:** `/health/live` stays independent of model/database dependencies; `/health` remains backward-compatible as the readiness report and now returns 503 if MongoDB is missing or unreachable, while reporting component states. `/health/ready` is an explicit alias for hosting checks. Prediction and SHAP can still operate when history storage is unavailable.
- **Allow only the known Vercel origin in defaults:** Add `https://credi-scope-mu.vercel.app` alongside explicit local origins; keep credentials disabled and do not allow `*`. Normalize quoting/whitespace in comma-separated `CORS_ORIGINS` so dashboard formatting cannot silently invalidate origins.
- **Do not guess the current Atlas root cause:** Earlier live evidence showed Atlas recovery without source changes; current Render health was unreachable and the two supplied hostnames disagree. Skip live writes until a dedicated staging target is confirmed; preserve the current database name and data.
- **Retain both unrelated Git histories:** Complete path/tree comparison found no `main`-only paths. Merge `f91ce38` keeps the old `main` tip and audited `master` tip as parents, selects the later verified application tree, and preserves backup refs.
- **Verification:** Backend 58 passed, 2 URI-gated live DB tests skipped; frontend 58 passed across 15 files; compile, dependency checks/audits, typecheck, lint, build, and local synthetic API/preflight checks passed. Production dashboard checks and browser/container execution remain unavailable.

## 2026-12-04 — Final website polish
- **Use the audit's contrast palette across text-bearing components:** keep locally bundled Inter and set secondary text to `#52645D`, primary text/actions to `#172A29` / `#138560`, and tabular numerals for aligned values. Representative text pairs were measured against their actual surfaces; do not infer conformance from token values alone.
- **Keep health details in System Information:** remove generic persistent API status and the Overview health list, retain contextual operation errors, and show the model configuration and link on Overview. This preserves truthful health reporting without repeating it in every workspace screen.
- **Give no-history users a real next step:** show New Assessment and Batch Assessment only when the selected statistics period contains zero saved predictions; do not synthesize activity.
- **Use the mobile drawer before the desktop layout becomes cramped:** breakpoint is 1120px; Home stays above the Workspace group and each navigation link closes the drawer.
- **Preserve the saved backend/model contract:** all changes are frontend presentation, accessibility, and documentation. MongoDB records, API contracts, XGBoost/SHAP artifacts, feature order, threshold, and evaluation values remain untouched.
- **Treat 720 CSS px as a zoom-layout proxy, not a native zoom test:** browser zoom settings were unavailable in the headless CDP path. Report that distinction explicitly and retain follow-up manual zoom/screen-reader review.

## 2026-12-04 — Plain-language explanation over raw attribution first
- Keep default SHAP presentation focused on the top three verified contributors per direction; preserve all 15 raw factor values, base value, raw output, output scale and additivity residual behind a native disclosure.
- Derive concise summaries from absolute-ranked actual SHAP factors and centralized feature metadata. Show only original submitted values or deterministically documented derived values; show “not provided” for nulls and flag unverified transformed features.
- Reuse the summary utility in immediate result, historical detail, scenario comparison and PDF. Historical explanation remains available only from that record’s saved SHAP; no recomputation or global explanation substitute.
- Backend extraction was inspected: class index 1 is explained; signed SHAP directions target serious delinquency on raw model/log-odds output. No contributions are transformed to probability points.
- Verification: 53 frontend tests passed; typecheck, lint and production build passed. Immutable model and saved history remain unchanged.

## 2026-12-03 — Final workflow, reporting, and local verification
- **Route the brand and Home affordance to `/`:** The shell is shared with the workspace, so returning Home must leave `/workspace/...`; Overview remains a distinct workspace destination. Mobile drawer dismissal restores focus and Escape closes it.
- **Generate assessment PDFs from available response evidence:** Use the received prediction and only matching, saved/returned individual SHAP; do not recompute or substitute global SHAP. Historical reports explicitly say when input snapshots or SHAP were not retained. PDF generation stays client-side.
- **Keep scenario comparison ephemeral:** Call the existing prediction and explanation endpoints with all persistence flags false; describe changes as hypothetical, not causal or calibrated.
- **Keep original batch row identity and values:** Rejected exports preserve the source cells and reasons; successful CSV rows keep source order. Do not merge equal-valued rows because equal feature inputs are not proof of a duplicate customer.
- **Consolidate platform status polling in the shell provider:** Overview, System, and shared navigation consume one initial health/model-info request pair instead of issuing duplicate requests.
- **Verification and safety:** 56 backend tests passed (2 opt-in live-write cases skipped), 51 frontend tests passed, typecheck/lint/build passed, and actual live API checks used only unsaved synthetic inputs plus read-only history/analytics requests. Protected model/SHAP/metric artifacts were confirmed unchanged. No user data was written or deleted.

## 2026-12-03 — Assessment progress and batch-stage guidance
- **Use input-validity progress:** Count only required fields that have a non-empty value accepted by the existing input validator. This keeps the progress indicator tied to the current API contract without adding a separate validation implementation.
- **Keep batch guidance state-derived:** The three workflow steps reflect the existing file selection, parsed validation, and actual completed-result states. No prediction or persistence is triggered by the indicator.
- **Use native section links and semantic progress/list markup:** This supports keyboard navigation and assistive technology while avoiding another UI dependency.
- **Verification:** Frontend workflow tests cover assessment progress changes and batch current stage; desktop/mobile captures are in `reports/qa/PRODUCT_REFRESH.md`. Existing model, API, consent, and persistence behavior is unchanged.

## 2026-12-03 — Public research site and non-persistent demo
- **Use the root route for public research content:** Keep `/`, `/about`, `/methodology`, and `/demo` in a distinct public shell, and move the application workspace to `/workspace/...`. Redirect the previous direct workspace paths rather than breaking existing links.
- **Demonstrate the actual system without creating history:** Use clearly synthetic, editable examples and existing validation; send all three persistence flags as false and request individual SHAP for the same in-memory input. Do not call history APIs or hardcode prediction outcomes.
- **Source public performance claims from saved project artifacts:** Keep held-out model evaluation separate from live operational statistics and repeat the academic/non-lending limitation.
- **Verification:** All 10 public/canonical workspace routes were smoke-checked at three viewport sizes; the mobile menu opened, navigated, and closed, and five legacy URLs redirected. A real synthetic `/predict` returned `persisted=false`, `/explain` returned 15 individual factors, and saved-history totals were unchanged. Typecheck, lint, all 34 frontend tests, and production build passed.

## 2026-12-02 — Self-hosted font and readable application-wide type scale
- **Bundle Inter locally:** Use `@fontsource-variable/inter` and the `"Inter Variable", Inter, ui-sans-serif, system-ui, -apple-system, BlinkMacSystemFont, "Segoe UI", sans-serif` stack. This avoids an external runtime font request and retains a native fallback.
- **Centralize sizes in CSS tokens:** Use 28–32px page titles, 20px section headings, 18px card headings/explanations, 16px body/control text, 15px form labels, and 14px secondary/table/metadata text. Keep explanation line-height at 1.65 and retain regular/medium/semibold/bold weight roles instead of bolding all content.
- **Apply typography within the existing visual system:** Adjust shared CSS and chart labels while preserving the deep-teal sidebar, emerald accents, off-white canvas, white panels, and responsive layouts. Keep the wide history table internally scrollable rather than shrinking its text or widening the document.
- **Verification:** Chrome covered all six pages at three target sizes and captured a final screenshot set in `../reports/qa/typography/`. Use DevTools Protocol device-metric overrides for screenshots: a headless CLI `--window-size` can set the output crop without setting the CSS viewport to that size. The final 18 captures were pixel-checked against the requested dimensions. A synthetic, non-persisted prediction and its returned individual SHAP explanation were checked with consent controls off. Typecheck, lint, frontend tests, production build, and diff checks passed.

## 2026-12-02 — Unified history, batch identity, and historical SHAP consent
- **Keep history, input snapshots, and SHAP retention as three independent opt-ins:** Turning off history clears/disables dependent stored-data choices. Predictions and the immediate single-assessment `/explain` request continue without history persistence.
- **Store batch metadata separately from prediction records:** Each persisted batch has a unique parent `batch_id`; every valid CSV row is a separately UUID-addressable child with its original row number. Dashboard aggregation reads only the `predictions` collection and therefore counts each actual prediction once.
- **Persist only consented SHAP attribution, not transformed input values:** Save individual class/score/threshold/horizon and SHAP factors only on explicit SHAP consent; remove preprocessed feature values from the stored explanation. List APIs return summaries and detail retrieval lazy-loads snapshots/SHAP.
- **Never reconstruct missing historical explanations:** If a saved record has no SHAP response, explain that it is unavailable—even if its input snapshot exists. Do not call `/explain` from history detail and do not substitute global validation SHAP.
- **Keep legacy history records readable:** New batch and SHAP fields default to null/false for older documents. Date and ID search are additive API parameters; existing pagination/filter contracts remain available.
- **Maintain grouped batch summary after child deletion:** Recompute valid/class totals from remaining child records; deleting a batch removes its summary and any remaining children. This keeps the batch summary and overview counts aligned.
- **Verification:** Backend regression, front-end tests/type/lint/build and isolated database-disabled browser smoke passed. The full backend suite also ran its existing URI-gated MongoDB round-trip/statistics tests, which clean up their temporary records; no extra browser/manual Atlas write was made.

## 2026-12-02 — Dynamic individual prediction explanation
- **Treat `/predict` and `/explain` as separate actual model responses:** On successful single prediction, call `/explain` with the same validated in-memory input immediately. This does not require or trigger history persistence; history and snapshot consent remain independent.
- **Map returned transformed names centrally, but source display values only from submitted input:** Strip documented `other__`/`payment__` prefixes, map feature labels centrally, derive total/any-delay values only when all three delay counts are supplied, and display missingness indicators against the original nullable input. Never display `preprocessed_value` as a borrower value.
- **Reserve numeric SHAP contributions for technical details:** Human sections explain returned direction; the centered chart ranks the five largest absolute contributions with relative bar lengths and directional labels. Exact signed log-odds values are placed in a keyboard-accessible disclosure so they are not mistaken for probability-point changes.
- **Do not reconstruct historic individual explanations:** The persisted record contract stores no SHAP response. History detail states individual SHAP is unavailable even if an opted-in snapshot exists; global validation SHAP is never substituted.
- **Evidence:** two synthetic profiles passed through the running saved model and `/explain` (class 0 at 0.011443 and class 1 at 0.792018); browser verification confirmed both layouts and that saved-history counts remained unchanged. Two `/health` checks returned expected HTTP 503 database-degraded responses; model-only prediction and explanation succeeded. No Atlas retry loop or database write was performed.

## 2026-12-02 — Dynamic prediction statistics
- **Aggregate in MongoDB, not from the history page:** `$facet` computes summary, daily trend, request source and probability buckets at the database, so pagination does not change dashboard totals and input snapshot fields are never read into the service.
- **Treat saved history as a separate data stream:** KPI totals count records in `predictions`; non-persisted model requests do not affect analytics. Frontend history-change events fire only for persisted single/batch outcomes and confirmed deletions, alongside 30-second polling while Overview is mounted.
- **Use UTC rolling windows and UTC daily group keys:** 7-day and 30-day requests use UTC cutoffs; all-time omits the timestamp match. Empty aggregation results normalize to zero counts, while database errors remain `503` and never become false zeros.
- **Keep inference/evaluation distinct:** charts show saved prediction activity, while held-out model metrics remain labeled offline; no model, threshold, feature contract or SHAP artifact was altered.
- **Verification evidence:** mock aggregation suite, full backend suite with Atlas configured, frontend suite/build, and Chrome responsive checks were run. The live check used three temporary synthetic records and removed them in `finally`; the browser save/delete check also returned to its original total.

## 2026-12-01 — Project handoff
- Treat the exported XGBoost pipeline, preprocessing, threshold `0.16866935789585114`, reports and SHAP reference artifacts as immutable.
- Build backend first, PostgreSQL second, frontend third, then end-to-end QA.
- Use actual evaluation reports only; do not fabricate sample customer activity or monitoring.
- Label model outputs as uncalibrated estimates within two years.
- Store borrower feature snapshots only after explicit opt-in; never collect identity fields.
- Use a restrained financial analytics design rather than generic AI-themed visuals.

Add future decisions with date, context, decision, and trade-off. Do not silently contradict earlier decisions; record superseding decisions explicitly.

## 2026-12-03 — Full-stack audit fixes
- **Allow only explicit local Vite origins by default:** Add localhost/127.0.0.1 for 5173 and 5174 after a live preflight showed the active 5174 origin was rejected. Preserve `CORS_ORIGINS` as the deployment override and keep wildcard origins disabled.
- **Compensate for failed partial batch inserts:** Attempt to delete all UUIDs in a batch if the driver reports an insert failure; log cleanup failures without changing the prediction response or exposing input values. Trade-off: cleanup is best-effort because standalone MongoDB offers no multi-collection transaction guarantee.
- **Let newly selected analytics ranges supersede stale requests:** Track request generations so late responses cannot overwrite the current range. Same-range requests remain deduplicated.
- **Expose chart values to assistive technology:** Keep compact visual axis labels and add full-text summaries sourced from the same API data; no new chart dependency or data source is introduced.
- **Patch the vulnerable test runner conservatively:** Upgrade pinned pytest to 9.0.3, the reported fixed release for the identified test-only vulnerability; inference/runtime dependencies and model artifacts remain unchanged.

## 2026-12-03 — Local startup environment configuration
- **Keep the existing backend dotenv path:** `Settings.from_env()` already calls `load_dotenv(BASE_DIR / ".env", override=False)` and `python-dotenv` is pinned. This makes `uvicorn app.main:app --reload` independent of shell exports and preserves explicitly supplied environment overrides.
- **Use Vite's standard env file and port selection:** Add ignored `frontend/.env.local` with the loopback API URL and configure port 5173 with `strictPort: false`, so Vite uses the familiar port when free and its normal fallback when occupied.
- **Leave already-running services untouched:** Ports 8000 and 5173 were occupied during this setup. The current API health response reports MongoDB unreachable; do not claim successful startup verification from that status. Trade-off: fresh process startup and frontend env-file reload remain pending restart of those services.

## 2026-12-02 — Phase 3.5 Visual Refinement
- **Keep the refinement in the existing shared stylesheet and components:** Applying design tokens and page-class overrides improves all six pages without risking API, validation, data, or model behavior. Trade-off: some legacy page-specific rules remain earlier in the stylesheet; the final refinement layer deliberately supersedes only presentation rules.
- **Retain browser-native fonts and dependencies:** Prefer Inter/Geist when installed, then the system sans stack, rather than adding a font download or UI package. This keeps local startup and offline review simple.
- **Capture actual application states only:** Desktop/mobile screenshots come from the running app and synthetic API requests. Batch output and prediction values are real local backend responses; history remains visibly unavailable with MongoDB unset.

## 2026-12-02 — Final Local Run
- **Run with `MONGODB_URI` explicitly empty:** Atlas had a previously verified TLS handshake failure, and repeated attempts were disallowed. Explicitly unsetting the URI ensures local inference tests exercise database-disconnected behavior without contacting Atlas.
- **Keep both loopback development servers running after verification:** The requested Mac Mini handoff is to an immediately usable local app. FastAPI serves on port 8000 and Vite on port 5173 with the frontend API base set explicitly to the FastAPI origin.
- **Retain only screenshots as final-run visual evidence:** The synthetic CSV download was verified in Chrome, and temporary downloaded files were removed; final screenshots and test details are retained in `reports/final-run/` and `reports/qa/FINAL_RUN_REPORT.md`.

## 2026-12-02 — Green Financial Dashboard Visual Framework
- **Supersede the prior navy/teal reference with the supplied deep-teal and emerald design:** A fixed 232px desktop navigation rail, green active item, off-white canvas and compact white panels now define the shared framework. At narrower breakpoints navigation becomes a drawer and panels stack. Trade-off: the desktop sidebar is intentionally compact to preserve room for actual analytics.
- **Use the dashboard composition with verified static project data:** The overview's KPI row, performance bars and confusion matrix use only exported held-out metrics; lower history and service panels use actual API state or honest unavailable copy. No generated operational activity or timeline chart is shown.
- **Keep visual refactoring in shared React components and CSS:** Page composition, chart labels/colors, heading hierarchy and reusable shell/card styling changed while API contracts, validation, model behavior and consent controls stayed intact. This limits visual changes from affecting data workflows.
- **Keep visual evidence local:** Chrome 158 CDP captures for all six pages at three viewport sizes and functional result states are in `reports/final-design/`; no new browser dependency was added.

## 2026-12-02 — Final Production-Preparedness QA and Containers
- **Target native ARM64 for the Mac Mini Compose profile:** Backend and frontend images build from official Python 3.13, Node 22 and nginx base images; Compose defaults to `linux/arm64` with a platform override for other hosts. The optional local MongoDB service uses a Compose profile, while the normal backend consumes ignored `backend/.env`. Trade-off: image build/runtime could not be verified because Docker is not installed in this workspace.
- **Bind container ports to loopback and exclude secrets from build contexts:** Compose only publishes host-local ports; `.dockerignore` excludes backend/frontend env files, and the backend receives settings through Compose env_file at runtime. UI API origin and CORS origins align with the Compose frontend port.
- **Probe model startup separately from database readiness in Docker healthcheck:** `/model-info` verifies API/model artifacts while Atlas status remains separately reported by `/health`; a database outage does not incorrectly prevent model-only inference.
- **Constrain tablet horizontal scrolling at the document boundary:** The live history table intentionally scrolls within its own table container, while root overflow is clipped to prevent the wide table's scrollable overflow from moving the whole page. Browser checked all routes at desktop/tablet/mobile after the fix.
- **Use real synthetic API records for end-to-end history pagination:** Temporary test predictions were generated by the actual saved model, removed after browser verification, and not retained as seeded application data.

## 2026-12-01 — Phase 0 & Phase 1 Backend Decisions
- **Python 3.13.14 virtual environment (`backend/.venv`):** System default `python3` was 3.14.0 while Colab artifacts were exported on Python 3.13.18. Used `uv venv --python 3.13` so all pinned versions in `backend/requirements.txt` (`scikit-learn==1.6.1`, `xgboost==3.4.1`, `shap==0.54.1`, `numpy==2.4.6`, `pandas==2.2.3`) install with prebuilt Apple Silicon wheels and exact serialization compatibility, avoiding dependency changes.
- **Full-precision threshold and probabilities in API responses:** Starter `main.py` rounded `decision_threshold` to 6 decimals in `/predict` while returning the full float in `/explain` and `/model-info`. Returned exact unrounded `float` values for `decision_threshold` (`0.16866935789585114`), `estimated_probability`, and SHAP log-odds contributions so API classification matches direct pipeline comparison without rounding drift; presentation rounding belongs in the frontend.
- **Pydantic v2 schema-level validation for `96`/`98` and booleans:** Moved `96`/`98` delay-code rejection from `prepare_input` into `BorrowerInput` field validators and added boolean rejection (`mode="before"`), `allow_inf_nan=False`, and `ConfigDict(extra="forbid")`. Trade-off: batch requests fail fast at request validation (HTTP 422) with exact row/field `loc` pointers rather than partially executing mixed batches.
- **SHAP response includes `top_factors` (10) and `all_factors` (15):** Kept `top_factors` (top 10 by `|shap_value|`) for starter compatibility and added `all_factors` (all 15 preprocessed features) plus `shap_sum_plus_base` so callers and tests can verify full log-odds additivity against `raw_model_output`.
- **Registry initialization in lifespan with lazy fallback:** `ArtifactRegistry.initialize()` runs during FastAPI `lifespan` so `uvicorn` fails fast if artifacts are corrupted or mismatched, while `registry.get()` lazily initializes if `TestClient(app)` is used without a context manager.
- **Non-PII structured JSON logging:** HTTP request and prediction logs record method, path, status, duration, batch size, and predicted class counts only, never borrower feature values.

## 2026-12-02 — Phase 2 PostgreSQL & Persistence Decisions
- **SQLAlchemy 2.x + `psycopg` v3 (`psycopg[binary]==3.3.9`) + `python-dotenv`:** Matches `postgresql+psycopg://...` already documented in `backend/.env.example`, installs cleanly on Python 3.13 Apple Silicon, and reads `DATABASE_URL` from `.env` or environment without hardcoding credentials.
- **Database-level opt-in enforcement (`none_as_null=True` + `CHECK` constraint):** Used `JSON(none_as_null=True).with_variant(JSONB(none_as_null=True), "postgresql")` on `PredictionRecord.input_snapshot` paired with a PostgreSQL `CHECK` constraint so Python `None` binds as SQL `NULL` (not JSON `'null'`) and opt-out records can never store borrower inputs.
- **Separate `/predictions` CRUD routes + optional non-blocking `?persist=true` on `/predict`:** Preserves exact Phase 1 behavior for `/predict` and `/predict/batch` (`persist=False` default), computes predictions server-side using the real pipeline when saving via `POST /predictions` or `POST /predictions/batch`, and ensures PostgreSQL outages return `503` on history endpoints without failing prediction or SHAP inference.
- **Isolated ephemeral PostgreSQL 18 cluster in pytest (`TEST_DATABASE_URL` or `initdb`/`pg_ctl`):** Avoids SQLite dialect divergence on `JSONB`/`UUID`/`CHECK` constraints and tests real Alembic `upgrade`/`downgrade` cycles without touching the host's port `5432` PostgreSQL cluster or requiring hardcoded passwords. Uses a short `/tmp` socket directory to stay within macOS's 104-byte `sun_path` limit.

## 2026-12-02 — MongoDB Migration Supersedes PostgreSQL Persistence
- **PyMongo `AsyncMongoClient` with FastAPI lifespan:** Replaced the Phase 2 PostgreSQL persistence choice per the migration goal. `MONGODB_URI` and `MONGODB_DATABASE` are environment settings; a missing or unreachable database does not prevent inference startup.
- **MongoDB `predictions` collection and compound indexes:** Store the existing response metadata under UUID string `_id`s and UTC timestamps; create indexes for newest-first history, predicted-class filtering, and source filtering at startup.
- **Snapshot consent remains opt-in:** `input_snapshot` is null unless the request explicitly sets `save_input_snapshot=true`; only validated borrower features are persisted and identity fields remain forbidden.
- **Mock-based API verification plus gated live test:** Deterministic tests exercise history routes without external services. The live round trip runs only when `MONGODB_URI` is explicitly supplied; no live Atlas status is claimed before that check.
- **Trade-off:** MongoDB indexes are initialized idempotently at startup instead of using schema migrations. Multi-document batch insertion uses ordered `insert_many`; MongoDB does not guarantee cross-document transactional atomicity on a standalone local server.

## 2026-12-02 — Phase 3 Frontend Foundation Decisions
- **Tailwind tokens with a small semantic CSS layer:** Tailwind CSS 4 provides the utility/build foundation; design-specific semantic classes preserve the supplied navy, neutral and teal system and keep responsive components readable.
- **Use repository artifacts as the static evaluation source:** Overview and Model Insights import model configuration and the actual held-out metrics, confusion matrix and global SHAP CSV. Live history and monitoring remain empty until real API data exists.
- **Prepare, but do not invoke, the typed API client:** `VITE_API_BASE_URL` and endpoint/request/response types are in place; page components make no API requests until Phase 4.
- **Lazy-load page routes:** Recharts and the Insights page are split from the initial route bundle; the final production build has no chunk-size warning.
- **No browser automation dependency:** No browser executable/tool was available in the workspace. Verification used dev-server route/module checks, React SSR route rendering, and responsive breakpoint/reduced-motion source checks.

## 2026-12-02 — Phase 4 API Integration Decisions
- **Mirror the checked-in FastAPI contract:** The centralized client uses the backend's existing request/response shapes and paths; no backend endpoint or schema changes were needed. API error status is retained so database `503` can be distinguished from an empty history.
- **Model-only workflows stay available without MongoDB:** The existing app already initializes artifacts independently and degrades database startup safely. Prediction and explanation use the current model when no URI is configured; history shows an unavailable state, and persistence responses are checked before reporting a save.
- **Two distinct consent choices:** History persistence defaults off, and snapshot storage defaults off separately. Snapshots are only requested when history is explicitly enabled and the snapshot checkbox is selected.
- **Actual batch responses only:** CSV parsing enforces supported headers, ten-feature validation, 500-row and 2 MB limits; valid rows alone are submitted. Invalid rows stay visible and downloadable results include original source row numbers.
- **No live Atlas/browser claim:** Frontend API calls are covered by mock-based tests; actual backend routes were smoke-tested with `mongodb_uri=None`. Atlas integration remains pending the user's URI and network access configuration, and browser automation was unavailable.

## 2026-12-02 — Phase 5 Local QA Decisions
- **Exercise actual local endpoints with MongoDB disabled:** Started the real FastAPI and Vite processes with an empty `MONGODB_URI` and explicit loopback `VITE_API_BASE_URL`; this verifies useful prediction/SHAP operation and honest history failure without repeating the blocked Atlas connection.
- **Use installed Chrome through DevTools Protocol:** Chrome was available but Playwright/Selenium packages were not. Used headless Chrome 158 CDP automation for route navigation, synthetic prediction/SHAP, CSV upload/download, responsive viewports, screenshots, network, and console checks without adding a browser dependency.
- **Keep evidence local and synthetic:** Stored responsive screenshots and the actual synthetic batch CSV under `reports/qa/`; no real borrower information or persistence was used.
- **Fix verified stale UI and asset defects:** Changed the global API badge and System Information MongoDB status to reflect live `/health`, and added the missing SVG favicon after the browser showed a 404. Final browser pass had no failed assets or unexpected errors.
- **Do not claim Atlas CRUD:** The previous direct connection ended with a TLS handshake alert before MongoDB answered ping. During this QA, the backend regression deliberately skipped the live test; live history CRUD remains blocked.
