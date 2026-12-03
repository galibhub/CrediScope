# CrediScope — UI/UX and Visual Design System

## Design direction
A serious fintech/research analytics workspace: quiet confidence, legibility, precise data presentation. It should look like a credible credit-risk research console, not an AI chatbot landing page or a generic SaaS template.

## Visual rules
- Use an off-white main canvas, white panels, deep teal navigation, and restrained emerald accents. Red is reserved for errors/negative states; green status must also include text.
- Current tokens: `--canvas: #F4F6F5`, `--surface: #FFFFFF`, `--ink: #172A29`, `--muted: #879391`, `--border: #E8EEEB`, `--nav: #092F2D`, `--nav-secondary: #0B3430`, `--primary: #20B486`, `--primary-strong: #18A978`, `--primary-soft: #E7F6F0`, `--warning: #B7791F`, `--danger: #B54747`.
- Use Inter when available, then the system sans-serif. Use tabular numerals for metrics and table values.
- Follow an 8px spacing rhythm, 10–16px panel radii, subtle borders and low-contrast shadows.
- Avoid gradients, neon, glassmorphism, oversized decoration, decorative AI motifs, fake user/activity data and unnecessary animation.
- Use Lucide icons consistently and only where they clarify navigation or state.

## App shell
- Desktop: fixed deep-teal left navigation, 232px wide, with the CrediScope mark and name at top, six page links, a divider before System Information, and a short academic-use note. Active navigation uses a rounded emerald fill. Do not add profile, logout, notification, or search controls without real behavior.
- The white top bar carries the actual API connection state. Page-specific title and description live in the content canvas.
- Content uses consistent 24–32px desktop insets and a responsive two-column grid. Tablet and mobile use a keyboard-accessible collapsible navigation drawer; mobile panels stack and wide tables scroll within their own container.

## Overview page
- The welcome/title header introduces offline model evaluation and reports the actual test-set sample size and prevalence.
- Show four compact KPI cards: ROC-AUC, PR-AUC, Recall and F1, sourced from the exported held-out evaluation metrics.
- The central two-column row pairs a horizontal comparison of actual exported performance metrics with the actual held-out confusion matrix. Do not imply a time series or live monitoring.
- The lower row pairs saved prediction history (actual rows only, or an unavailable/empty state) with current API, model, SHAP and MongoDB status.
- Label offline evaluation clearly. Never mix test-set metrics with live prediction activity.

## New Assessment page
- Form grouped into clear sections: Credit utilization & debt; Payment history; Borrower profile.
- Use explicit labels, concise helper text, units, examples, optional/unknown markers and inline validation.
- Primary submit action `Run assessment`; disabled while loading.
- Results lead with a plain-language summary generated from the actual prediction response, submitted input, threshold and horizon. Show class, uncalibrated score, exact saved threshold, score-to-threshold distance in percentage points and a threshold marker. Include what the classification means and does not mean.
- Automatically follow a successful single prediction with its individual `/explain` result, regardless of the separate history and snapshot consent choices. Show direction-grouped factors with submitted/derived values, a centered top-five absolute-contribution chart, and expandable raw log-odds details. Transformed values must never be presented as user-submitted values.
- Use direction labels and color together. Explain relative influence for this assessment and warn that derived/correlated delay features overlap; do not call SHAP contributions causal reasons or probability-point changes. Link to global SHAP with an explicit evaluation-sample scope distinction.
- If SHAP is empty or unavailable, state that clearly and offer retry only after a request failure. Historical records without persisted SHAP values must say the individual explanation cannot be reconstructed; never recompute it from a saved snapshot or metadata.
- Avoid a dramatic speedometer/gauge that suggests precise calibrated risk.

## Batch Analysis page
- Drag/drop and browse CSV, template download, accepted-column list, row count and file validation before submission.
- After completion: true counts, validation errors, result table and download action.
- Do not generate demo records to fill the table.

## History page
- Provide distinct All Predictions, Individual Assessments, and Batch Assessments views with search, class/date filtering, and pagination.
- Show batch summaries separately from their individual CSV-row predictions; opening any child prediction uses the standard individual detail panel.
- Detail shows the actual saved class, uncalibrated score, exact threshold, time, interpretation, consented inputs, and saved per-prediction SHAP contributions. Explain when historical inputs or SHAP are unavailable; never reconstruct or substitute global SHAP.
- Provide delete controls for an individual prediction or whole batch. Show only API records and no identities or personally identifying fields.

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

## Superseded visual reference
The earlier navy/teal Phase 3.5 appearance was replaced on 2026-12-02 by the user's new green financial-dashboard reference. The palette, sidebar, compact KPI row, paired analytics panels and lower two-column layout above are now the default for all six pages.

## Responsive and interaction details
- Desktop sidebar is 232px; at tablet/mobile widths it becomes an accessible slide-in drawer. Keep page content free of horizontal overflow.
- Assessment controls are touch-friendly and grouped by model feature concepts. Keep the exact threshold, two-year horizon and uncalibrated probability visible with results. SHAP is described as log-odds contribution, not cause.
- Individual result panels stack in this order: prediction summary, threshold comparison and research limitation; upward/downward SHAP factors; top-five signed contribution chart; correlated-feature note; keyboard-operable technical details disclosure.
- Batch and history tables preserve semantic headings and scroll within their own containers when wide. All chart values must come from actual project artifacts or API responses.
- Apply restrained hover/focus/loading/success/error/unavailable states. Honor reduced-motion preferences and never rely on color alone to communicate status.
- Latest Chrome captures for every page at 1440×900, 768×1024 and 390×844 are in `reports/final-design/`.

## Public research website
- Use a responsive public header, keyboard-accessible mobile navigation, and footer for the landing, About, Methodology, and Demo pages; keep the six-page analytics workspace in its existing sidebar shell.
- Preserve the deep-teal/emerald, off-white, and white-panel visual language. Public pages may use more editorial section layouts, but must remain consistent with workspace typography, contrast, focus, and responsive behavior.
- Keep project claims tied to the saved model contract and exported evaluation artifacts. Label held-out metrics as offline, and keep the academic/non-lending limitation visible.
- Demo presets must be identified as synthetic, remain editable, and never imply a fixed prediction. Show only real API prediction and individual SHAP responses; make its no-persistence behavior explicit.
