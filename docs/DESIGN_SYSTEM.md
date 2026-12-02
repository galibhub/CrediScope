# CrediScope — UI/UX and Visual Design System

## Design direction
A serious fintech/research analytics workspace: quiet confidence, legibility, precise data presentation. It should look like a credible credit-risk research console, not an AI chatbot landing page or a generic SaaS template.

## Visual rules
- Light, warm-neutral main canvas; deep navy/charcoal navigation and typography; one restrained teal/blue primary accent; amber only for caution/positive-class risk states; red for errors only.
- Suggested tokens: `--canvas: #F4F6F8`, `--surface: #FFFFFF`, `--ink: #172536`, `--muted: #64748B`, `--border: #DCE3EA`, `--nav: #142235`, `--primary: #1F6B68`, `--primary-soft: #E7F1F0`, `--warning: #B7791F`, `--danger: #B54747`.
- Use Inter or a system sans-serif. Use tabular numerals for metrics and table values.
- 8px spacing rhythm, consistent 8–12px radii, subtle borders, almost no shadows.
- Avoid gradients, neon, glassmorphism, oversized rounded cards, cartoon illustrations, decorative AI sparkle motifs, unnecessary animation and rainbow charts.
- Use Lucide icons sparingly and consistently.

## App shell
- Desktop: compact left navigation (about 232–248px), top header with page title, model/API state, and content canvas.
- Content max width around 1440px; use a clear 12-column grid and meaningful whitespace.
- Mobile/tablet: collapsible navigation, single-column cards, horizontally scrollable wide tables only when necessary.

## Overview page
1. Header: `Credit Risk Overview` and a clear subtitle: offline evaluation + recent saved predictions.
2. Evaluation snapshot: PR-AUC, recall, precision, F1 as priority metrics. Show `Test set · n=22,499 · prevalence 6.51%`. Put accuracy in secondary position with imbalance context.
3. Confusion matrix: actual vs predicted with counts and labels.
4. SHAP global drivers: horizontal ranked bar chart from `global_feature_importance.csv`; describe values as mean absolute SHAP on model-output scale.
5. Recent prediction activity: real rows only; otherwise a useful empty state prompting a first assessment.
6. Monitoring panel: display no-data state until actual history exists. Never show fake trend lines.

## New Assessment page
- Form grouped into clear sections: Credit utilization & debt; Payment history; Borrower profile.
- Use explicit labels, concise helper text, units, examples, optional/unknown markers and inline validation.
- Primary submit action `Run assessment`; disabled while loading.
- Results are visually distinct: predicted class, uncalibrated model score, fixed decision threshold and two-year horizon. Include a persistent academic-use disclaimer.
- SHAP list uses neutral rows with direction indicators and plain-language feature names. Do not call them causal reasons.
- Avoid a dramatic speedometer/gauge that suggests precise calibrated risk.

## Batch Analysis page
- Drag/drop and browse CSV, template download, accepted-column list, row count and file validation before submission.
- After completion: true counts, validation errors, result table and download action.
- Do not generate demo records to fill the table.

## History page
- Search/filter/pagination only for actual saved rows.
- Clear no-history state and a short note about what is saved.
- Provide delete controls. No identities or personally identifying fields.

## Model Insights page
- Tabs/sections for test metrics, confusion matrix, global SHAP, saved validation waterfall example, model/threshold details and limitations.
- Explicitly label historical test-set analytics vs live operational data.

## Interaction and accessibility
- Every page must have loading, empty, error and success states.
- Strong focus styles, semantic headings, keyboard accessible controls, visible labels, WCAG AA contrast target.
- Tables must have headings, aligned numbers, sorting/pagination where useful.
- Charts need titles, units, readable axes and text/table alternatives.
- Avoid color as the only way to convey the predicted class or SHAP direction.

## Copy and terminology
- Prefer `Serious delinquency estimate` and `Estimated model probability (uncalibrated)`.
- Never say `loan approved`, `loan rejected`, `creditworthy`, `guaranteed`, `AI decision`, or `production monitored`.
- Show the prediction horizon `within 2 years` wherever the result is presented.
