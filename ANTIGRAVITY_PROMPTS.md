# Short Prompts for Antigravity (and future coding agents)

Use one prompt at a time. The full context is in `AGENTS.md` and `AGENT_CONTEXT.md`; do not paste the complete project history into chat.

## Start — Phase 0 + Phase 1 (backend)
Read `AGENTS.md`, `AGENT_CONTEXT.md`, `docs/STATUS.md`, `docs/IMPLEMENTATION_ROADMAP.md`, and `docs/DATA_AND_MODEL_CONTRACT.md`. Inspect the repository and execute Phase 0, then complete Phase 1 only. Use terminal tools to run the backend and tests; do not stop at a plan. Preserve all model artifacts, threshold, feature order and reports. Update STATUS, CHANGELOG and DECISIONS_LOG with actual results. Do not start PostgreSQL or frontend until Phase 1 acceptance checks pass. Keep changes small and report blockers precisely.

## Phase 2 — PostgreSQL
Read the agent rules and current STATUS. Implement only Phase 2 from the roadmap: PostgreSQL, SQLAlchemy, Alembic, privacy-aware prediction history, pagination and deletion. No fake seed records. Run migrations and tests, update docs, then stop.

## Phase 3 — Frontend foundation
Read the agent rules, product requirements, architecture and design system. Implement only Phase 3: React + TypeScript + Vite + Tailwind, polished responsive app shell, navigation and reusable UI primitives. No mock predictions, fake customers or decorative fake charts. Run build/lint/type checks, update docs, then stop.

## Phase 4 — Frontend/API integration
Read current STATUS and all relevant contracts. Implement only Phase 4: Overview, single assessment, SHAP explanation, CSV batch prediction, real history and model insights using the actual API and exported reports. Complete loading/error/empty states. Do not invent data. Run end-to-end checks and update docs.

## Phase 5 — Final QA and handoff
Read current STATUS and roadmap. Complete only Phase 5: backend/frontend tests, production build, local Docker Compose/setup docs, security hygiene, model-artifact integrity check and final handoff notes. Record exact commands/results. Do not deploy publicly or alter the model.

## Resume after switching agent/tool
Read `AGENTS.md`, `AGENT_CONTEXT.md`, and `docs/STATUS.md` first. Continue from the recorded next action. Do not repeat completed work unless a failed test requires it.
