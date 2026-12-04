import { ArrowDownRight, ArrowUpRight, Download, TriangleAlert } from 'lucide-react'
import { Link } from 'react-router-dom'
import { Badge, Card, CardHeader } from '../ui/Surface'
import { Button } from '../ui/Button'
import { EmptyState, ErrorState, LoadingState } from '../ui/States'
import type { BorrowerInput, ExplanationResponse, PredictionResponse, ShapFactor } from '../../lib/api'
import { buildPlainLanguageSummary, comparePredictionToThreshold, describeShapFeature, hasIndividualShapExplanation, rankTopShapFactors, splitShapFactors } from '../../lib/explanation'
import { predictionPresentation } from '../../lib/predictionPresentation'

const percent = (value: number) => `${(value * 100).toFixed(2)}%`
const raw = (value: number) => `${value > 0 ? '+' : ''}${value.toFixed(6)}`

function FactorRows({ factors, input, direction }: {
  factors: ShapFactor[]
  input: BorrowerInput
  direction: 'increasing' | 'decreasing'
}) {
  if (factors.length === 0) {
    return <p className="explanation-no-factors">No {direction === 'increasing' ? 'upward' : 'downward'} SHAP contributions were returned for this assessment.</p>
  }
  const renderFactors = (items: ShapFactor[]) => <ul className="individual-factor-list">
    {items.map((factor) => {
      const descriptor = describeShapFeature(factor, input)
      const sentence = direction === 'increasing'
        ? 'The model used this input in a way that moved its raw score toward serious delinquency.'
        : 'The model used this input in a way that moved its raw score away from serious delinquency.'
      return <li key={factor.feature}>
        <div className="individual-factor-heading"><strong>{descriptor.label}</strong><Badge tone={direction === 'increasing' ? 'amber' : 'teal'}>{direction === 'increasing' ? <><ArrowUpRight size={12} />Score increased</> : <><ArrowDownRight size={12} />Score decreased</>}</Badge></div>
        <p>{sentence} {descriptor.meaning}</p>
        <span className="individual-factor-value">{descriptor.source === 'derived' ? 'Derived input: ' : 'Value provided: '}{descriptor.valueLabel}</span>
      </li>
    })}
  </ul>
  const visible = rankTopShapFactors(factors, 3)
  const extra = factors.filter((factor) => !visible.includes(factor))
  return <>{renderFactors(visible)}{extra.length > 0 && <details className="factor-more-details"><summary>View all {factors.length} contributing factors</summary>{renderFactors(extra)}</details>}</>
}

function ContributionChart({ factors, input }: { factors: ShapFactor[]; input: BorrowerInput }) {
  const ranked = rankTopShapFactors(factors, 5)
  const max = Math.max(...ranked.map((factor) => Math.abs(factor.shap_value)), 0)
  if (!ranked.length || max === 0) {
    return <EmptyState title="No material SHAP contributions" description="The response contains no non-zero individual contributions to chart." />
  }
  return <>
    <div className="contribution-legend"><span><i className="legend-increase" />Increases raw score</span><span><i className="legend-decrease" />Decreases raw score</span></div>
    <ol className="contribution-chart">
      {ranked.map((factor, index) => {
        const descriptor = describeShapFeature(factor, input)
        const relative = Math.abs(factor.shap_value) / max
        const direction = factor.direction === 'increases_default_score' ? 'increase'
          : factor.direction === 'decreases_default_score' ? 'decrease' : 'neutral'
        const style = direction === 'increase'
          ? { left: '50%', width: `${relative * 50}%` }
          : direction === 'decrease'
            ? { right: '50%', width: `${relative * 50}%` }
            : { left: '50%', width: '0%' }
        return <li key={factor.feature}>
          <span className="contribution-rank">{index + 1}</span>
          <strong>{descriptor.label}</strong>
          <div className="contribution-track" aria-label={`${descriptor.label}, ${direction === 'increase' ? 'increases' : direction === 'decrease' ? 'decreases' : 'does not materially change'} raw model score; relative magnitude ${Math.round(relative * 100)} percent of the largest shown contribution`}>
            <span className={`contribution-bar contribution-bar-${direction}`} style={style} />
          </div>
          <span className="contribution-direction-label">{direction === 'increase' ? 'Up' : direction === 'decrease' ? 'Down' : 'Neutral'}</span>
        </li>
      })}
    </ol>
    <div className="contribution-axis"><span>Decreases score</span><span>0</span><span>Increases score</span></div>
    <p className="chart-note">Ranked by absolute SHAP magnitude for this individual result. Longer bars indicate greater relative contribution; they are not probability percentage changes.</p>
  </>
}

export function IndividualPredictionExplanation({ prediction, input, explanation, loading, error, onRetry, onDownloadReport, reportPending = false }: {
  prediction: PredictionResponse
  input: BorrowerInput
  explanation: ExplanationResponse | null
  loading: boolean
  error: string | null
  onRetry: () => void
  onDownloadReport?: () => void
  reportPending?: boolean
}) {
  const comparison = comparePredictionToThreshold(prediction, input)
  const groups = explanation ? splitShapFactors(explanation.all_factors) : null
  const summary = explanation ? buildPlainLanguageSummary(explanation.all_factors, input) : null
  const available = hasIndividualShapExplanation(explanation)
  const scoreClass = prediction.prediction === 1 ? 'Class 1' : 'Class 0'
  const presentation = predictionPresentation(prediction.prediction)
  const thresholdCopy = comparison.relation === 'at'
    ? 'at the decision threshold'
    : `${comparison.relation} the decision threshold`

  return <>
    <Card className="prediction-result" aria-live="polite">
      <CardHeader title={presentation.title} description={presentation.description} action={<div className="prediction-result-actions">{onDownloadReport && <Button type="button" variant="secondary" disabled={reportPending} onClick={onDownloadReport}><Download size={14} />{reportPending ? 'Preparing PDF…' : 'Download PDF'}</Button>}<Badge tone={prediction.prediction === 1 ? 'amber' : 'teal'}>{scoreClass}</Badge></div>} />
      <div className="result-metric-grid">
        <div><span>Estimated model score <em>(uncalibrated)</em></span><strong>{percent(prediction.estimated_probability)}</strong></div>
        <div><span>Saved decision threshold</span><strong>{percent(prediction.decision_threshold)}</strong><small className="result-exact-value">Exact saved value: {prediction.decision_threshold.toPrecision(17)}</small></div>
        <div><span>Prediction horizon</span><strong>{prediction.prediction_period}</strong></div>
        <div><span>Model version</span><strong>{prediction.model_version}</strong></div>
      </div>
      <section className="prediction-interpretation" aria-label="Plain-language prediction interpretation">
        <h3>What the model predicted</h3>
        <p>The model produced an uncalibrated score of <strong>{percent(prediction.estimated_probability)}</strong>, {thresholdCopy} of <strong>{percent(prediction.decision_threshold)}</strong> by <strong>{comparison.distancePercentagePoints.toFixed(2)} percentage points</strong>. It classified this assessment as <strong>{scoreClass}</strong> because class 1 is selected when the score meets or exceeds the saved threshold.</p>
        <p>{prediction.prediction === 1
          ? `Class 1 means the model flagged this score against its serious-delinquency target (horizon: ${prediction.prediction_period}).`
          : `Class 0 means the score fell below the threshold, so the model did not flag this assessment against its serious-delinquency target (horizon: ${prediction.prediction_period}). It does not establish that delinquency will not occur.`}</p>
        <span className="input-coverage-note">Based on {comparison.providedInputs} of 10 input values provided; {10 - comparison.providedInputs} were not provided.</span>
      </section>
      <div className="threshold-comparison" role="img" aria-label={`Model score ${percent(prediction.estimated_probability)}; decision threshold ${percent(prediction.decision_threshold)}; score is ${comparison.distancePercentagePoints.toFixed(2)} percentage points ${comparison.relation}`}>
        <div className="threshold-bar"><span className={`threshold-score ${prediction.prediction === 1 ? 'threshold-score-positive' : ''}`} style={{ width: `${Math.max(0, Math.min(100, comparison.scorePercent))}%` }} /><span className="threshold-marker" style={{ left: `${Math.max(0, Math.min(100, comparison.thresholdPercent))}%` }} /></div>
        <div className="threshold-labels"><span>Model score <strong>{percent(prediction.estimated_probability)}</strong></span><span>Decision threshold <strong>{percent(prediction.decision_threshold)}</strong></span></div>
      </div>
      {prediction.persisted && <p className="save-result-notice save-result-success" role="status">Prediction saved to history. {prediction.input_snapshot_saved ? 'The ten input values were also stored with your separate consent.' : 'No borrower input snapshot was saved.'} {prediction.shap_explanation_saved ? 'The individual SHAP explanation was also stored with your separate consent.' : 'The individual SHAP explanation was not saved.'} The immediate explanation uses the submitted assessment in memory.</p>}
      {prediction.persistence_warning && <p className="save-result-notice save-result-warning" role="status">{prediction.persistence_warning}</p>}
      <div className="research-limitation"><TriangleAlert size={16} aria-hidden="true" /><p><strong>Research limitation.</strong> This uncalibrated model score is not a guaranteed real-world outcome, a causal finding, or a lending/approval decision. It describes model behavior for the submitted assessment only.</p></div>
    </Card>

    <Card className="shap-card" aria-live="polite">
      <CardHeader title="Why did the model make this prediction?" description="An individual explanation computed from the same submitted inputs as this result." action={<Badge tone="neutral">Simple view</Badge>} />
      <div className="shap-explainer-note">The factors below describe how the model used the supplied information. They do not prove why an event happened and are not probability changes or causes.</div>
      {loading && <LoadingState label="Generating individual SHAP explanation from the submitted assessment" />}
      {error && <ErrorState title="Individual explanation unavailable" description={error} />}
      {!loading && !error && explanation && !available && <EmptyState title="No individual SHAP factors returned" description="The API returned no individual feature contributions. CrediScope will not infer or substitute an explanation." />}
      {available && explanation && groups && <>
        <p className="shap-plain-summary">{summary?.text}</p>
        <div className="individual-factor-grid">
          <section className="individual-factor-panel">
            <h3><ArrowUpRight size={16} />Factors increasing the score</h3>
            <FactorRows factors={groups.increasing} input={input} direction="increasing" />
          </section>
          <section className="individual-factor-panel">
            <h3><ArrowDownRight size={16} />Factors decreasing the score</h3>
            <FactorRows factors={groups.decreasing} input={input} direction="decreasing" />
          </section>
        </div>
        <section className="individual-top-factors">
          <h3>Most influential features for this assessment</h3>
          <p>Top five features ranked by the magnitude of their individual SHAP contributions.</p>
          <ContributionChart factors={explanation.all_factors} input={input} />
        </section>
        <p className="correlated-feature-warning">{explanation.correlation_note}</p>
        <details className="technical-shap-details">
          <summary>Technical SHAP details · raw log-odds values</summary>
          <p>These values explain class 1 (serious delinquency) on the model’s raw output scale. Do not read them as probability percentage points or causal effects.</p>
          <div className="technical-reference-grid"><div><span>Base value</span><strong>{raw(explanation.base_value)}</strong></div><div><span>Raw model output</span><strong>{raw(explanation.raw_model_output)}</strong></div><div><span>Base plus SHAP sum</span><strong>{raw(explanation.shap_sum_plus_base)}</strong></div><div><span>Additivity difference</span><strong>{raw(explanation.shap_sum_plus_base - explanation.raw_model_output)}</strong></div><div><span>Output scale</span><strong>{explanation.explanation_scale}</strong></div></div>
          {explanation.all_factors.length > 0 && <div className="table-scroll"><table className="data-table technical-shap-table"><caption className="sr-only">Actual individual SHAP log-odds contributions for this assessment</caption><thead><tr><th scope="col">Transformed feature</th><th scope="col">Input / derived value</th><th scope="col">Direction</th><th scope="col">Raw SHAP value</th></tr></thead><tbody>{rankTopShapFactors(explanation.all_factors, explanation.all_factors.length).map((factor) => {
            const descriptor = describeShapFeature(factor, input)
            return <tr key={factor.feature}><th scope="row">{descriptor.label}</th><td>{descriptor.valueLabel}</td><td>{factor.direction === 'increases_default_score' ? 'Increases raw score' : factor.direction === 'decreases_default_score' ? 'Decreases raw score' : 'No material change'}</td><td className="numeric">{raw(factor.shap_value)}</td></tr>
          })}</tbody></table></div>}
        </details>
        <div className="global-vs-individual-note"><strong>Individual vs global explanation</strong><span>This view explains one submitted assessment using its returned SHAP values. <Link to="/insights">Global SHAP insights</Link> summarize feature importance across the evaluation sample and do not explain this individual.</span></div>
      </>}
      <details className="how-to-read-result"><summary>How to read this result</summary><ul><li>The score is the model’s estimate, not a guarantee; its probability output is uncalibrated.</li><li>The predicted class comes from comparing the score with the configured threshold.</li><li>SHAP contributions describe model behavior, not causes. Different inputs can produce a different estimate.</li><li>This research estimate is not a lending decision.</li></ul></details>
      {!loading && !error && !explanation && <div className="explanation-unavailable" role="status">An individual SHAP explanation has not been returned for this assessment.</div>}
      {error && <Button type="button" variant="secondary" onClick={onRetry}>Retry individual explanation</Button>}
    </Card>
  </>
}
