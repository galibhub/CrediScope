# CrediScope frontend

Responsive React + TypeScript workspace for the CrediScope academic research prototype.

## Local development

```sh
npm install
cp .env.example .env.local
npm run dev
```

`VITE_API_BASE_URL` defaults to `http://localhost:8000`. Configure it in `.env.local` when the backend runs at a different address. Predictions and explanations work without MongoDB; history requires a configured MongoDB connection. History saves and borrower input snapshots each require explicit opt-in.

The public pages are `/`, `/about`, `/methodology`, and `/demo`; the workspace is under `/workspace`. The interactive demo uses synthetic, editable inputs and the real `/predict` and `/explain` endpoints with history, snapshot, and SHAP persistence disabled.

## Checks

```sh
npm run typecheck
npm run lint
npm test
npm run build
```

Evaluation metrics, the confusion matrix, and global SHAP importance are imported from the repository's documented exported project files. No sample predictions or customer records are included.
