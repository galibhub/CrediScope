# CrediScope Website Design & UX Audit

**Audit date:** 2026-12-04<br>
**Repository inspected:** `/Users/galib/Downloads/CrediScope`<br>
**HEAD:** `464c7d8` (working tree already contained 20 changed/untracked paths before this audit).<br>
**Scope:** Read-only application review. No application code, styling, dependencies, environment, model, API, or database was changed. This report is the only new audit artifact.

## A. Executive summary

CrediScope is a substantially implemented research product, not a bare student scaffold. It has a public landing site, real workspace routes, individual and CSV assessments against the saved model, individual SHAP explanations, consent-based history, actual history analytics, model evaluation pages, system health reporting, and a what-if flow. The visual system is coherent: locally bundled Inter, restrained green/navy colors, consistent cards and forms, and meaningful empty/error states. The application avoids fabricated history and distinguishes held-out metrics from live activity.

The strongest areas are model-integrity language, explainability provenance, clear opt-in persistence, functional public/workspace navigation, input validation, and consistent page composition. A live browser route check at 1440, 1024, 768, 390, and 360 CSS pixels found all ten routes rendered a page heading and no document-level horizontal overflow (50 route/viewport checks). `/health` returned healthy with model, SHAP artifacts, and MongoDB connected during this audit.

The main product tension is positioning: repeated “academic research prototype”/“not lending” language is truthful but often redundant, while the product is also branded as an analytics workspace. Keep disclosures at decision points, but reduce repetition in persistent chrome. Some technical status details are useful to operators but intrude into analyst workflows. Contrast is generally good after existing readability refinements, but some muted metadata and the primary green on white miss WCAG AA for normal-size text. At laptop widths, the permanent 232px sidebar constrains content earlier than necessary. Tables, forms, histories, and dense technical content remain the most important interaction surfaces to polish.

**Overall score: 7.5/10.** This reflects strong implementation maturity and trustworthiness, offset by repeated prototype framing, a few measurable contrast gaps, and remaining density/responsive/accessibility validation work.

## B. Current implementation overview

### Routes and pages

| Route | Page | Observed implementation |
|---|---|---|
| `/` | Landing | Public product explanation, actual evaluation artifacts, feature overview, FAQs, responsible-use copy, launch links. |
| `/about` | About | Project scope, capabilities and responsible-use explanation. |
| `/methodology` | Methodology | Dataset/model/threshold/evaluation/SHAP provenance and limitations. |
| `/demo` | Interactive demo | Synthetic editable profiles use real `/predict` and `/explain`; persistence flags are disabled. |
| `/workspace` | Overview | Saved MongoDB activity and offline held-out evaluation shown separately. |
| `/workspace/assessments/new` | New Assessment | Ten validated inputs, optional consent controls, actual prediction, SHAP, PDF, what-if. |
| `/workspace/assessments/batch` | Batch Assessment | CSV parsing/validation, valid-row prediction, rejected rows, downloads and optional persistence. |
| `/workspace/history` | Prediction History | Search, class/source/date views, paging, details, saved explanation and consent-aware PDF. |
| `/workspace/insights` | Model Insights | Exported held-out metrics, confusion matrix and global SHAP evidence. |
| `/workspace/system` | System Information | Live API/model/SHAP/MongoDB readiness and local runtime configuration information. |

Unknown paths redirect to `/`; old direct workspace URLs redirect to canonical `/workspace/...` routes. Routing is in `frontend/src/App.tsx`. The shared workspace shell is `frontend/src/components/layout/AppShell.tsx`; public shell is `frontend/src/components/layout/PublicShell.tsx`.

### Stack and actual data flow

- React 19, TypeScript, Vite, React Router, Recharts, lucide-react, locally bundled Inter Variable; CSS semantic classes/tokens in `frontend/src/styles.css`. jsPDF is used for client-side reports.
- FastAPI API client is in `frontend/src/lib/api.ts`, configured by `VITE_API_BASE_URL`. Current health check at `http://127.0.0.1:8000/health` returned `healthy`, `model_loaded=true`, `shap_loaded=true`, `artifacts_verified=true`, and MongoDB `connected`; UI at `localhost:5173` returned HTTP 200 and its Vite process had previously been verified against this repository.
- The application calls real APIs for prediction, explanation, history, batch inference, analytics and health. Offline metrics and global explanations come from checked-in evaluation artifacts. History and analytics are MongoDB-backed; the health response verifies availability, but this audit did not inspect or display record contents.
- Model contract remains XGBoost, class 1 serious delinquency within two years, uncalibrated scores, fixed validation-selected threshold. No model changes proposed as part of this audit.

## C. Design evaluation scorecard

Scores are heuristic product-review judgments, not usability-study results.

| Area | Score | Evidence and reasoning |
|---|---:|---|
| Typography | 8 | Inter Variable is bundled locally; CSS tokens establish page, section, body, label, metric and metadata scales. Some 14px secondary text still competes with critical support copy. |
| Color palette | 8 | Navy/green, neutral canvas, clear warning/danger surfaces and few decorative effects. Green is the dominant action and status color; semantic meaning is mostly consistent. |
| Color contrast | 7 | Several primary combinations pass AA; muted grey and primary green on white do not for normal text. See measured ratios below. |
| Visual hierarchy | 8 | Shared headings, cards, metric hierarchy and page groupings are consistent. Dense result/history surfaces can compete with their primary action. |
| Layout and spacing | 8 | Stable card and grid rhythm. At desktop, workspace sidebar is fixed 232px; at 1024px it remains fixed, reducing working width. |
| Navigation | 8 | Public site and workspace have distinct shells, visible Home and Overview, mobile drawers, skip links and canonical routes. Public menu is content-rich; keyboard/focus behavior merits manual AT review. |
| Forms | 8 | Real field labels, required/optional distinction, validation, hints, optional privacy controls and grouped assessment inputs. Batch row validation could make repair/resubmission more direct. |
| Dashboard | 8 | Real saved-history activity is distinct from offline evaluation; range and refresh controls exist. First-use dashboard may be visually dense before live history exists. |
| Data visualization | 7 | Recharts supports actual evaluation and operational series with explanatory notes. Axis/legend and small-screen interaction need screen-reader and touch testing beyond route dimensions. |
| Responsive design | 8 | 50 browser route/viewport checks at five widths: all headings rendered and no document overflow. This does not prove table usability, correct text zoom, or touch target adequacy. |
| Accessibility | 7 | Semantic headings/forms, skip links, focus-visible, screen-reader chart summaries and native disclosure elements exist. Full keyboard, screen reader, zoom, contrast-state and reduced-motion audit was not performed. |
| Product credibility | 7 | Actual data, explicit limitations and privacy choices build trust. Repeated “academic prototype” phrasing and operational API status in persistent shell make it feel more like a research console than a focused analyst product. |
| Overall user experience | 8 | Main single/batch/history flows are real and tested in prior project QA. Repeated disclaimer copy and dense technical details are the main refinement opportunities. |

### Measured text contrast

Calculated from the declared CSS sRGB hex colors using the WCAG relative-luminance contrast formula. Ratios describe these exact pairs, not every rendered state. WCAG AA normal text target is 4.5:1; large text target is 3:1.

| Foreground / background | Ratio | AA normal text |
|---|---:|---|
| `#52645D` on `#F4F6F5` (readable muted on canvas) | 5.79:1 | Pass |
| `#73817D` on `#FFFFFF` (base muted on surface) | 4.07:1 | Fail |
| `#909B97` on `#FFFFFF` (light muted on surface) | 2.87:1 | Fail |
| `#138560` on `#FFFFFF` (strong primary text) | 4.61:1 | Pass |
| `#18A978` on `#FFFFFF` (primary green text) | 3.01:1 | Fail for normal text; passes large text |
| `#80A49A` on `#092F2D` (sidebar section labels) | 5.28:1 | Pass |
| `#B5C9C3` on `#092F2D` (sidebar nav muted) | 8.31:1 | Pass |
| `#67552F` on `#FBF5E9` (warning readable text) | 6.63:1 | Pass |
| `#FFFFFF` on `#092F2D` (white on nav) | 14.42:1 | Pass |

Recommendation: use `#52645D` or darker for important metadata; reserve `#909B97` for decorative/nonessential text. Use `#138560` for text links/actions on white; keep brighter `#18A978` for fills, icons, or larger text with adequate contrast. Recheck hover, disabled, badge, and chart combinations individually.

## D. Detailed findings

| Priority | Page/component and file | Current implementation | Issue / why it matters | Recommendation |
|---|---|---|---|---|
| High | Shared shell — `frontend/src/components/layout/AppShell.tsx`, `PublicShell.tsx` | Workspace always shows API reachable/unavailable status in top bar; both shells include multiple brand/prototype disclosures. | The API pill is actionable to operators but adds a persistent developer-console feel to assessment/history work. Repeated identity/disclaimer copy adds noise. | Keep full service health in System Information; show a compact status only where it changes the action (e.g., persistence unavailable). Keep a concise trust statement in footer/about and detailed limits on result/methodology pages. |
| High | Color tokens — `frontend/src/styles.css` | `--muted:#73817d`, `--muted-light:#909b97`, `--primary:#18a978`. | Exact pairs against white yield 4.07:1, 2.87:1 and 3.01:1; normal-size metadata or text may fail AA. | Darken body-muted and metadata tokens to >=4.5:1; use strong primary for text. Recheck all state colors with actual surfaces. |
| Medium | Workspace layout — `AppShell.tsx`, `styles.css` | Fixed 232px desktop sidebar persists down through 1024px; main content starts at x=232 and adds 36px side padding. | At laptop/tablet widths this consumes notable area on multi-column forms, charts and history. No overflow appeared, but density and scanability are affected. | Collapse to icon rail or drawer at an intermediate breakpoint; reserve full sidebar for wider screens. Test 1024 and 768 task completion, not only overflow. |
| Medium | Assessment result — `IndividualPredictionExplanation.tsx`, `AssessmentPage.tsx` | Score, class, threshold, SHAP directions, chart, full details, guidance, PDF and what-if are all available in one long page. | Rich information is correct but the result’s first-screen hierarchy can be crowded; the primary takeaway and next action may be buried. | Keep result/class/probability and threshold comparison above fold; default to summary contributors, expose all factors and technical output through accessible disclosure. (Existing implementation already has disclosures; validate order and scroll length in user testing.) |
| Medium | History — `HistoryPage.tsx` | Filters and separate prediction/batch views, table scroll, selected detail panel, delete controls, PDF. | Powerful but dense; users must understand record vs batch run and separate snapshot/SHAP consent states. Horizontal table scrolling is internal and not detected by document-overflow tests. | Add clear result counts/active filter chips and make row details actions consistent; explicitly identify batch parent vs prediction child and warn before destructive delete. Verify keyboard table navigation. |
| Medium | Batch — `BatchAssessmentPage.tsx`, `lib/csv.ts` | File parser supports validation/rejections and real output downloads. | Correctness is feature-dense; field names/validation guidance competes with upload/result feedback. User likely needs repair-and-retry for rejected rows. | Prioritize file summary, valid/rejected counts, row-number error download and one clear next step. Ensure rejected export is actionable without exposing undocumented input details. |
| Medium | Overview/analytics — `OverviewPage.tsx`, `PredictionStatsCharts.tsx` | Shows live saved history plus held-out metrics separately, with date ranges and multiple charts. | Strong analytic coverage but first-time/no-history users may see multiple empty analytics cards before understanding the workspace. | Put a compact “no saved assessments yet” first-use state and one action above the analytics; preserve the offline/live separation. |
| Medium | Landing — `LandingPage.tsx` | Long public landing page includes feature grid, evaluation metrics, responsible-use and FAQ sections. | The page communicates project truth but mixes marketing-style hero with extensive caveats and technical metric content. “Try Interactive Demo” and “Launch Workspace” may not clarify which path suits which user. | Make two entry paths explicit (“Explore a synthetic example” / “Open workspace”) and move technical evidence into methodology; maintain transparent scope. |
| Low | System — `SystemPage.tsx` | Detailed API, model, SHAP, MongoDB and environment status. | Useful operator page; environment variable details can confuse ordinary analysts. | Separate “service readiness” from developer configuration; keep host/config detail in a compact advanced section. |
| Low | Public shell/mobile menu — `PublicShell.tsx` | Responsive menu toggles via state; Escape closes. | Menu keyboard focus trapping/restore is not apparent from source; no audit of focus behavior across navigation. | Add focus move/restore if browser keyboard test confirms gap; do not add a trap without testing expected mobile behavior. |
| Low | Browser/a11y QA | Route matrix only for this audit. | No console/network listener, full keyboard sweep, screen-reader check, axe/WCAG audit, touch target measurement, or browser zoom test was done in this pass. | Include these checks in implementation QA and report any failures separately. |

## E. Proposed design system (recommendation only)

The existing system is close; refine rather than replace it.

- **Fonts:** Keep bundled Inter Variable. Its metrics and current use suit financial tables and application forms; avoid adding a second family without a real differentiation need. Use tabular numerals (`font-variant-numeric: tabular-nums`) for probabilities, metrics and IDs.
- **Type scale:** Keep current base 16px; page title 28–32px; section 20px; card heading 18px; explanation/body 16–18px; form label 15px; metadata minimum 14px when meaningful. Avoid 12px user-facing explanatory text.
- **Color:** Canvas `#F4F6F5`; surface `#FFFFFF`; ink `#172A29`; readable secondary `#52645D`; muted metadata candidate `#52645D`; border `#E3EAE6`; navigation `#092F2D`; primary text/action `#138560`; primary soft `#E8F6F0`; warning `#67552F` on `#FBF5E9`; danger keep `#B44955` only after checking its exact text surfaces. Use `#18A978` primarily for fill/decorative marks, not small text on white.
- **Buttons:** One solid primary action per card/form; secondary outline for alternatives; destructive red with explicit target and confirmation; disabled states must not rely only on opacity.
- **Borders/surfaces:** Current 1px border and 9–10px radius are appropriate. Keep shadows subtle and consistent; avoid raising every card.
- **Spacing:** Preserve 4/8px rhythm; 16–24px card padding and 24–32px section spacing; reduce shell content padding at laptop breakpoints.
- **Tables/charts:** Numeric alignment and tabular figures; clear units, fixed column semantics and internal scroll labels. Use non-color direction labels and accessible text summaries. Avoid extra visual encoding that implies uncalibrated risk bands.

## F. Content and copy audit

Classification: **Keep** for material scope/safety/truth; **Rewrite** to reduce repetition or make operational copy user-centered; **Remove** only if an actual placeholder/developer-only label has no user value. No generic “testing environment” placeholder was confirmed in inspected UI.

| Current text | Location | Classification | Recommended text/action | Reason |
|---|---|---|---|---|
| “Academic research prototype · Not a lending or approval system” | `PublicShell.tsx` footer | Rewrite | “Research estimate only · Not a lending decision” | Preserve boundary in shorter language; explain full limitations on About/Methodology. |
| “Academic research prototype. Estimates are not lending decisions.” | `AppShell.tsx` sidebar | Rewrite | “Research estimate only. Not a lending decision.” | Repeated prominent disclosure in persistent nav. |
| “CrediScope · Academic research prototype” | App footer | Rewrite | “CrediScope · Research workspace” | Avoid repeating the same caveat in footer and sidebar; keep full limitation near result. |
| “API connected” / “API unavailable” | Workspace top bar | Rewrite | Put detailed API/MongoDB state on System Information; on assessment show only if an operation is blocked. | Status is true/valuable but developer-facing and persistent. Never claim health without the live check. |
| “Research use only” | Assessment heading badge | Keep | Keep compact; pair with fuller contextual limitation near output. | Prevents decision-system misinterpretation at point of use. |
| “Interactive model demo” / “Try the demo” | Public nav/demo | Keep | Consider “Explore a synthetic example” as CTA label. | Demo is a real capability; synthetic/persistence note should remain explicit. |
| “Academic research prototype” | Landing hero/FAQ/about/methodology/insights, repeated | Rewrite | Retain one short statement in landing/About and detailed scope/limitations in Methodology. | Truthful but currently repeated to the point of making copy feel defensive. |
| “Local research workspace” | App sidebar footer | Rewrite | “CrediScope workspace” | “Local” is deployment context, not useful task guidance to most analysts. Keep host binding in operator documentation. |
| “Predicted: Serious Delinquency” plus exact positive description | Result UI | Keep | Keep current class-conditional language and actual probability. | Clear and non-guaranteeing; ties result to model estimate. |
| “not a confirmed future event” / “does not guarantee…” | Result UI | Keep | Keep once in result details; avoid duplicating all other disclaimer paragraphs. | Correctly communicates uncertainty. |
| “MONGODB_URI is not configured on the backend” | System Information | Keep/Rewrite | “History storage is not configured” with technical detail in expandable admin section. | User-facing state should state impact, not variable name. |
| “Ping succeeded on latest health check” | System Information | Rewrite | “Database connection available (last checked …)” | Translate operator implementation detail; include timestamp/freshness if available. |
| “No data is sent until you run the assessment.” | New Assessment | Keep | Keep near submit action. | Concrete and useful privacy behavior. |

## G. Page-by-page improvement plan

1. **Landing:** clarify the two routes into product; shorten repeated scope disclaimers; keep real offline metrics and link methodology for detail.
2. **About:** describe actual capabilities and limits in a compact product overview; avoid repeating landing text verbatim.
3. **Methodology:** retain as authoritative detail; provide concise terms, source links and clear distinction between user inputs, pipeline columns and SHAP outputs.
4. **Demo:** make “synthetic, unsaved” clear at preset and result; explain score/threshold in one visual; keep no-persistence guarantee explicit.
5. **Overview:** first-time state should explain how saved history appears; put “New assessment” and “Batch assessment” actions before analytics; preserve offline vs live labels.
6. **New Assessment:** preserve required/optional validation and separate consent; expose “what happens next” briefly; ensure result summary, threshold and SHAP summary are visually ordered before detailed evidence.
7. **Batch Assessment:** guide select → validate → process → review; make failed row repair/export immediate; clarify that batch endpoint does not currently provide individual explanations.
8. **Prediction History:** show records vs batch runs clearly; active filters, result count and page state; provide compact details with snapshot/SHAP retention status; protect delete actions.
9. **Model Insights:** lead with sample size, prevalence and core metrics; keep all evaluation explicitly offline; preserve confusion matrix and explainability caveats.
10. **System Information:** reserve for technical health; show checked-at time and user impact; move raw env keys/host details under an advanced operator disclosure.
11. **Shared navigation:** keep public/workspace separation and Home affordance; test keyboard focus/escape and active route indication in both mobile and desktop layouts.

## H. Implementation roadmap (for a future implementation instruction)

### Phase 1: Essential visual and usability fixes
- Correct only measured normal-text contrast failures; validate status/button/chart pairs.
- Reduce repeated disclaimers while preserving result-level disclosure.
- Make Overview first-use actions and no-history state more task-oriented.

### Phase 2: Design system and consistency
- Establish semantic text/surface/status tokens and apply them to badges, tables, helper copy, disabled states and chart labels.
- Apply tabular numeric alignment and common result-summary layouts.
- Audit button hierarchy and card padding across public/workspace pages.

### Phase 3: Product experience and content
- Refine landing entry paths, assessment progress/result ordering, batch repair loop, history record-vs-run distinction, and system status language.
- Keep all capabilities/API claims tied to implemented behavior.

### Phase 4: Responsive and accessibility
- Test 1440/1024/768/390/360 with real task flows, table interaction and chart inspection.
- Add keyboard/focus review, screen reader sweep, text zoom, touch target measurements and automated accessibility scan.

### Phase 5: Final polish and QA
- Run existing backend/frontend suites and build only after implementation is separately authorized.
- Browser-test errors, loading, empty, success and unavailable-backend states; inspect network and console.
- Capture before/after UI evidence without exposing real history records; document unverified items.

## I. Before vs after direction

The intended evolution is from “research console with repeated caveats” to “focused analyst workspace with transparent evidence”: keep the real model, figures, threshold, privacy controls and limitations; move technical health out of the primary task path; make the main assessment and next action prominent; use fewer but clearer disclosures; keep detailed methodology and full SHAP available on demand. This should be a measured refinement of the existing design, not a brand-new visual system or an imitation of Stripe/Ramp/Plaid.

## J. Ten highest-impact recommendations

1. Darken muted text and use a compliant green for small text; fix measured AA failures first.
2. Reduce repeated “academic prototype/not lending” statements while retaining a concise result-level safety notice.
3. Move API health from persistent workspace chrome to System Information and operation-specific failure states.
4. Give first-time Overview users a clear route to their first assessment and explain what live history means.
5. Compress the 1024px workspace layout by collapsing the fixed sidebar at an intermediate breakpoint.
6. Keep assessment result summary/probability/threshold before SHAP details and secondary actions.
7. Make batch rejected-row correction and retry the dominant next step after validation.
8. Clarify prediction records vs batch runs and consented snapshot/SHAP availability in History.
9. Audit internal table scrolling, keyboard access, touch targets, 200% zoom and chart screen-reader summaries.
10. Translate System Information operational phrases into user impact; keep environment-variable terminology in advanced support content.

## Audit limitations

- Browser check covered rendered headings and document overflow for ten routes at five sizes (50 combinations). It did not inspect every card’s line wrapping, scroll regions, touch target dimensions, or all form states. No screenshots were created because the active history contains real records and this audit did not need them.
- Contrast ratios were computed for the listed declared colors; gradients, transparency/compositing, hover/disabled states and chart-specific colors were not all measured.
- No formal WCAG audit, axe scan, keyboard-only task, screen reader test, usability study, network waterfall audit or exhaustive console capture was performed in this pass.
- `/health` and landing route were directly checked. Individual/batch/history behavior is supported by source inspection and existing QA records; no prediction request or database write/delete was issued for this audit.
- External product references are used as general design principles (hierarchy, legibility, predictable controls), not as feature-by-feature benchmarks. No external browsing was needed for this source-grounded audit.
