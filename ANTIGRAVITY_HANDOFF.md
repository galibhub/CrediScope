# CrediScope – Antigravity Development Instructions

## Project Rules

1. Inspect the existing repository before editing.
2. Do not retrain the final ML model.
3. Do not change the saved threshold.
4. Preserve the complete preprocessing pipeline.
5. Do not invent model metrics or prediction history.
6. Use the exported SHAP background and configuration.
7. Keep the original ten input features and feature order.
8. Do not commit passwords, API keys or .env files.
9. Work one phase at a time.
10. Run tests after each phase.

## Development Roadmap

Phase 1: Audit and test the FastAPI backend.
Phase 2: Finalize prediction and SHAP endpoints.
Phase 3: MongoDB persistence (implemented; Atlas verification pending).
Phase 4: Build the React and Tailwind frontend.
Phase 5: Create the analytics dashboard.
Phase 6: Integrate individual and batch prediction.
Phase 7: Add model performance and SHAP visualizations.
Phase 8: Docker and deployment.
Phase 9: Documentation and final testing.

Always show a plan before modifying multiple files.
Never replace the exported ML model without explicit approval.
