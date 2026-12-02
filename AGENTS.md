# CrediScope — Agent Working Rules

This file is the entry point for Antigravity, Gemini, Claude, Codex, or any future coding agent.

## Read before changing code
1. `AGENT_CONTEXT.md` — compact project facts and non-negotiable constraints.
2. `docs/STATUS.md` — current implementation status and next action.
3. `docs/IMPLEMENTATION_ROADMAP.md` — phase order and acceptance checks.
4. Read only the relevant supporting document for the current phase: `docs/DATA_AND_MODEL_CONTRACT.md`, `docs/ARCHITECTURE.md`, or `docs/DESIGN_SYSTEM.md`.

## Working protocol
- Work in the listed phase order. Complete and test one phase before starting the next.
- Use the terminal, edit files, run the application and tests, inspect browser output when browser tools are available. Do not stop after writing a plan.
- Prefer small, maintainable changes over unnecessary abstractions or large dependency additions.
- Before editing, inspect the existing implementation and preserve useful working code.
- Never delete or overwrite project folders, model artifacts, reports, notebooks, user data, or configuration wholesale.
- Never retrain, replace, refit, recalibrate, or alter the exported ML pipeline, threshold, feature order, SHAP reference artifacts, or reported held-out test metrics.
- Never invent dashboard numbers, customer records, prediction history, model-monitoring results, or successful test results. Empty states are better than fake data.
- Keep offline test-set evaluation metrics separate from live prediction activity and operational monitoring.
- Do not describe this academic prototype as a real lending, approval, rejection, or production credit-scoring service.
- Do not store personal identifiers. Persist borrower input values only after explicit user opt-in; explain what is saved.
- Keep secrets in local environment files. Commit `.env.example`, never `.env`, credentials, or API keys.
- Keep the Mac Mini local-development path straightforward. Do not deploy publicly or create paid cloud resources without explicit approval.

## Required documentation after every phase
Update `docs/STATUS.md`, append a concise entry to `docs/CHANGELOG.md`, and record important technical choices in `docs/DECISIONS_LOG.md`. Record commands run, actual test results, known failures, and the exact next step. Never claim a check passed unless you ran it.

## Completion standard
A phase is complete only when its acceptance criteria in `docs/IMPLEMENTATION_ROADMAP.md` are met, tests are run, and the documentation is updated. At the end, provide a short summary of files changed, commands/tests actually run, any blockers, and the next phase. Do not print long code in chat when a file change is sufficient.
