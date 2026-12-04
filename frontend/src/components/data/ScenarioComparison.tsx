import { useState, type FormEvent } from 'react'
import { ArrowDownRight, ArrowRight, ArrowUpRight, GitCompareArrows } from 'lucide-react'
import { borrowerFeatureDefinitions } from '../../data/borrowerFeatures'
import { api, type BorrowerInput, type ExplanationResponse, type PredictionResponse, type ShapFactor } from '../../lib/api'
import { validateBorrowerValues, type BorrowerErrors, type BorrowerValues } from '../../lib/validation'
import { buildPlainLanguageSummary } from '../../lib/explanation'
import { predictionPresentation } from '../../lib/predictionPresentation'
import { Field } from '../ui/Field'
import { Button } from '../ui/Button'
import { Badge, Card, CardHeader } from '../ui/Surface'
import { ErrorState, LoadingState } from '../ui/States'

const asValues = (input: BorrowerInput): BorrowerValues => Object.fromEntries(
  borrowerFeatureDefinitions.map(({ id }) => [id, input[id] === null ? '' : String(input[id])]),
) as BorrowerValues

const percent = (value: number) => `${(value * 100).toFixed(2)}%`
const signedPercentagePoints = (value: number) => `${value > 0 ? '+' : ''}${(value * 100).toFixed(2)} pp`
const matchesPrediction = (prediction: PredictionResponse, explanation: ExplanationResponse) =>
  prediction.prediction === explanation.prediction
  && prediction.estimated_probability === explanation.estimated_probability
  && prediction.decision_threshold === explanation.decision_threshold
  && prediction.prediction_period === explanation.prediction_period

function FactorList({ factors, input }: { factors: ShapFactor[]; input: BorrowerInput }) {
  if (factors.length === 0) return <p className="scenario-muted">No individual SHAP factors were returned.</p>
  return <ul className="scenario-factor-list">{buildPlainLanguageSummary(factors, input).strongest.map(({ factor, descriptor }) => (
    <li key={factor.feature}><span>{descriptor.label}<small>{descriptor.valueLabel}</small></span><Badge tone={factor.shap_value > 0 ? 'amber' : 'teal'}>{factor.shap_value > 0 ? <><ArrowUpRight size={12} />Pushes higher</> : factor.shap_value < 0 ? <><ArrowDownRight size={12} />Pushes lower</> : 'Neutral'}</Badge></li>
  ))}</ul>
}

export function ScenarioComparison({ baselineInput, baselinePrediction, baselineExplanation }: {
  baselineInput: BorrowerInput
  baselinePrediction: PredictionResponse
  baselineExplanation: ExplanationResponse | null
}) {
  const [open, setOpen] = useState(false)
  const [values, setValues] = useState<BorrowerValues>(() => asValues(baselineInput))
  const [errors, setErrors] = useState<BorrowerErrors>({})
  const [result, setResult] = useState<{ input: BorrowerInput; prediction: PredictionResponse; explanation: ExplanationResponse | null } | null>(null)
  const [pending, setPending] = useState(false)
  const [error, setError] = useState('')
  const [explanationError, setExplanationError] = useState('')

  const run = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault()
    const validated = validateBorrowerValues(values)
    setErrors(validated.errors)
    setError('')
    setExplanationError('')
    if (!validated.input) return
    setPending(true)
    setResult(null)
    try {
      const prediction = await api.predict(validated.input, {
        persist: false,
        saveInputSnapshot: false,
        saveShapExplanation: false,
      })
      setResult({ input: validated.input, prediction, explanation: null })
      try {
        const explanation = await api.explain(validated.input)
        if (matchesPrediction(prediction, explanation)) setResult({ input: validated.input, prediction, explanation })
        else setExplanationError('The explanation response did not match the hypothetical prediction; it is not shown.')
      } catch (requestError) {
        setExplanationError(requestError instanceof Error ? requestError.message : 'The hypothetical SHAP explanation could not be loaded.')
      }
    } catch (requestError) {
      setError(requestError instanceof Error ? requestError.message : 'The hypothetical prediction could not be completed.')
    } finally {
      setPending(false)
    }
  }

  const changedFeatures = result ? borrowerFeatureDefinitions.filter(({ id }) => baselineInput[id] !== result.input[id]) : []
  const delta = result ? result.prediction.estimated_probability - baselinePrediction.estimated_probability : 0
  const baseExplanation = baselineExplanation
    && baselineExplanation.prediction === baselinePrediction.prediction
    && baselineExplanation.estimated_probability === baselinePrediction.estimated_probability
    ? baselineExplanation
    : null

  return <Card className="scenario-comparison-card">
    <CardHeader title="What-if scenario comparison" description="Compare a hypothetical input with this assessment using the same saved model." action={<Button type="button" variant="secondary" aria-expanded={open} onClick={() => setOpen((current) => !current)}><GitCompareArrows size={15} />{open ? 'Close comparison' : 'Compare scenario'}</Button>} />
    {!open && <p className="scenario-intro">The current assessment is the baseline. Change any inputs and compare a second unsaved response. Scenario comparisons are exploratory and do not show causes or real-world outcomes.</p>}
    {open && <>
      <p className="scenario-intro">Fields start with the baseline values. Only the second scenario is sent to the API, and history, input snapshot, and SHAP saving are explicitly disabled.</p>
      <form onSubmit={(event) => void run(event)} noValidate>
        <div className="field-grid scenario-field-grid">{borrowerFeatureDefinitions.map((feature) => (
          <Field key={feature.id} id={`scenario-${feature.id}`} label={feature.label} type="number" min={feature.min} max={feature.max} step={feature.step} required={feature.required} hint={feature.hint} suffix={feature.suffix} value={values[feature.id]} error={errors[feature.id]} onChange={(event) => {
            setValues((current) => ({ ...current, [feature.id]: event.target.value }))
            setErrors((current) => ({ ...current, [feature.id]: undefined }))
            setResult(null)
          }} />
        ))}</div>
        <div className="scenario-actions"><span>Only changed values affect the hypothetical request.</span><Button type="submit" disabled={pending}>{pending ? 'Comparing…' : 'Run unsaved comparison'} <ArrowRight size={15} /></Button></div>
      </form>
      {pending && <LoadingState label="Running the second scenario through the saved model and SHAP explainer" />}
      {error && <ErrorState title="Scenario comparison failed" description={error} />}
      {explanationError && <ErrorState title="Scenario explanation unavailable" description={explanationError} />}
      {result && <div className="scenario-results" aria-live="polite">
        <div className="scenario-delta"><span>Score difference</span><strong>{signedPercentagePoints(delta)}</strong><small>Hypothetical score minus baseline score; not a causal effect.</small></div>
        <div className="scenario-result-grid">
          <section><div className="scenario-result-heading"><h3>Baseline</h3><Badge tone={baselinePrediction.prediction === 1 ? 'amber' : 'teal'}>Class {baselinePrediction.prediction}</Badge></div><strong className="scenario-score">{percent(baselinePrediction.estimated_probability)}</strong><strong>{predictionPresentation(baselinePrediction.prediction).title}</strong><p>{predictionPresentation(baselinePrediction.prediction).description}</p><h4>Why this score?</h4>{baseExplanation ? <FactorList factors={baseExplanation.all_factors} input={baselineInput} /> : <p className="scenario-muted">Baseline individual SHAP is unavailable or did not match its prediction.</p>}</section>
          <section><div className="scenario-result-heading"><h3>Hypothetical scenario</h3><Badge tone={result.prediction.prediction === 1 ? 'amber' : 'teal'}>Class {result.prediction.prediction}</Badge></div><strong className="scenario-score">{percent(result.prediction.estimated_probability)}</strong><strong>{predictionPresentation(result.prediction.prediction).title}</strong><p>{predictionPresentation(result.prediction.prediction).description}</p><h4>Why this score?</h4>{result.explanation ? <><FactorList factors={result.explanation.all_factors} input={result.input} /><p className="scenario-correlation-note">{result.explanation.correlation_note}</p></> : <p className="scenario-muted">The second prediction completed, but its matching individual explanation is unavailable.</p>}</section>
        </div>
        <section className="scenario-changed"><h3>Inputs changed from baseline</h3>{changedFeatures.length ? <ul>{changedFeatures.map(({ id, label }) => <li key={id}><span>{label}</span><strong>{baselineInput[id] ?? 'Unknown'} → {result.input[id] ?? 'Unknown'}</strong></li>)}</ul> : <p>No input values changed; both requests used the same inputs.</p>}</section>
        <p className="scenario-disclaimer">Both results use the actual XGBoost model and fixed threshold ({baselinePrediction.decision_threshold.toPrecision(8)}). Scores are uncalibrated; comparisons are hypothetical and must not be interpreted as causal or lending outcomes.</p>
      </div>}
    </>}
  </Card>
}
