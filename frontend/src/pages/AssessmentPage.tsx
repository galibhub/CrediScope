import { useRef, useState, type FormEvent } from 'react'
import { ArrowRight, CircleHelp, ShieldCheck } from 'lucide-react'
import { Link } from 'react-router-dom'
import { Field } from '../components/ui/Field'
import { Button } from '../components/ui/Button'
import { Badge, Card, CardHeader } from '../components/ui/Surface'
import { ErrorState, IntegrationPending, LoadingState } from '../components/ui/States'
import { PageHeading } from '../components/ui/PageHeading'
import { api, type ExplanationResponse, type PredictionResponse } from '../lib/api'
import { notifyPredictionHistoryChanged } from '../lib/historyEvents'
import { emptyBorrowerValues, validateBorrowerValues, type BorrowerErrors, type BorrowerField, type BorrowerValues } from '../lib/validation'
import { IndividualPredictionExplanation } from '../components/data/IndividualPredictionExplanation'
import { ScenarioComparison } from '../components/data/ScenarioComparison'
import { downloadAssessmentPdf } from '../lib/assessmentReport'

const groups: Array<{ title: string; description: string; fields: Array<{
  id: BorrowerField; label: string; required?: boolean; hint?: string; suffix?: string; min?: number; max?: number; step?: string
}> }> = [
  {
    title: 'Credit utilization & debt',
    description: 'Ratios are passed through as supplied; values above 1 are accepted.',
    fields: [
      { id: 'credit_usage', label: 'Credit utilization', required: true, hint: 'Unsecured credit used relative to available credit.', suffix: 'ratio', min: 0, step: 'any' },
      { id: 'debt_burden', label: 'Debt burden', required: true, hint: 'Debt and financial obligations relative to income.', suffix: 'ratio', min: 0, step: 'any' },
      { id: 'monthly_income', label: 'Monthly income', hint: 'Leave blank if unknown. The saved pipeline handles missing values.', suffix: 'per month', min: 0, step: 'any' },
      { id: 'property_loans', label: 'Property loans or lines', required: true, hint: 'Number of real-estate loans or lines of credit.', min: 0, step: '1' },
    ],
  },
  {
    title: 'Payment history',
    description: 'Enter observed delay counts. Leave any unknown count blank.',
    fields: [
      { id: 'late_30_59_count', label: '30–59 day delays', hint: 'Codes 96 and 98 are invalid.', min: 0, step: '1' },
      { id: 'late_60_89_count', label: '60–89 day delays', hint: 'Codes 96 and 98 are invalid.', min: 0, step: '1' },
      { id: 'late_90_plus_count', label: '90+ day delays', hint: 'Codes 96 and 98 are invalid.', min: 0, step: '1' },
    ],
  },
  {
    title: 'Borrower profile',
    description: 'No identity information is requested or sent.',
    fields: [
      { id: 'age', label: 'Age', hint: 'Optional · accepted range is 18 to 120.', suffix: 'years', min: 18, max: 120, step: '1' },
      { id: 'active_credit_accounts', label: 'Active credit accounts', required: true, hint: 'Open credit lines and loans.', min: 0, step: '1' },
      { id: 'dependents', label: 'Number of dependents', hint: 'Optional · leave blank if unknown.', min: 0, step: '1' },
    ],
  },
]

const sectionId = (title: string) => `assessment-${title.toLowerCase().replace(/[^a-z0-9]+/g, '-')}`

export function AssessmentPage() {
  const [values, setValues] = useState<BorrowerValues>({ ...emptyBorrowerValues })
  const [errors, setErrors] = useState<BorrowerErrors>({})
  const [saveHistory, setSaveHistory] = useState(false)
  const [saveSnapshot, setSaveSnapshot] = useState(false)
  const [saveShap, setSaveShap] = useState(false)
  const [prediction, setPrediction] = useState<PredictionResponse | null>(null)
  const [resultReceivedAt, setResultReceivedAt] = useState<Date | null>(null)
  const [reportPending, setReportPending] = useState(false)
  const [reportError, setReportError] = useState('')
  const [submittedInput, setSubmittedInput] = useState<ReturnType<typeof validateBorrowerValues>['input']>(null)
  const [explanation, setExplanation] = useState<ExplanationResponse | null>(null)
  const [explanationError, setExplanationError] = useState<string | null>(null)
  const [pending, setPending] = useState<'predict' | 'explain' | null>(null)
  const [error, setError] = useState<string | null>(null)
  const requestSequence = useRef(0)

  const update = (field: BorrowerField, value: string) => {
    requestSequence.current += 1
    setValues((current) => ({ ...current, [field]: value }))
    setErrors((current) => ({ ...current, [field]: undefined }))
    setPrediction(null)
    setResultReceivedAt(null)
    setReportError('')
    setSubmittedInput(null)
    setExplanation(null)
    setExplanationError(null)
    setError(null)
    setPending(null)
  }

  const runAssessment = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault()
    const validated = validateBorrowerValues(values)
    setErrors(validated.errors)
    setError(null)
    setExplanation(null)
    setExplanationError(null)
    if (!validated.input) return
    const sequence = ++requestSequence.current
    setPrediction(null)
    setResultReceivedAt(null)
    setReportError('')
    setSubmittedInput(null)
    setPending('predict')
    try {
      const result = await api.predict(validated.input, {
        persist: saveHistory,
        saveInputSnapshot: saveHistory && saveSnapshot,
        saveShapExplanation: saveHistory && saveShap,
      })
      if (sequence !== requestSequence.current) return
      setPrediction(result)
      setResultReceivedAt(new Date())
      setSubmittedInput(validated.input)
      if (result.persisted) notifyPredictionHistoryChanged()
      setPending('explain')
      try {
        const individualExplanation = await api.explain(validated.input)
        if (sequence === requestSequence.current) setExplanation(individualExplanation)
      } catch (explanationRequestError) {
        if (sequence === requestSequence.current) {
          setExplanationError(explanationRequestError instanceof Error ? explanationRequestError.message : 'Individual SHAP explanation could not be loaded.')
        }
      }
    } catch (requestError) {
      if (sequence === requestSequence.current) setError(requestError instanceof Error ? requestError.message : 'Prediction could not be completed.')
    } finally {
      if (sequence === requestSequence.current) setPending(null)
    }
  }

  const requestExplanation = async () => {
    if (!submittedInput) return
    const sequence = requestSequence.current
    setError(null)
    setExplanationError(null)
    setPending('explain')
    try {
      const individualExplanation = await api.explain(submittedInput)
      if (sequence === requestSequence.current) setExplanation(individualExplanation)
    } catch (requestError) {
      if (sequence === requestSequence.current) setExplanationError(requestError instanceof Error ? requestError.message : 'SHAP explanation could not be loaded.')
    } finally {
      if (sequence === requestSequence.current) setPending(null)
    }
  }

  const hasErrors = Object.values(errors).some(Boolean)
  const exportReport = async () => {
    if (!prediction || !submittedInput || !resultReceivedAt) return
    setReportPending(true)
    setReportError('')
    try {
      await downloadAssessmentPdf({
        input: submittedInput,
        prediction,
        explanation,
        reference: prediction.prediction_id ?? `unsaved-${resultReceivedAt.toISOString()}`,
        resultReceivedAt,
      })
    } catch (downloadError) {
      setReportError(downloadError instanceof Error ? downloadError.message : 'The assessment report could not be generated.')
    } finally {
      setReportPending(false)
    }
  }
  const requiredFields = groups.flatMap((group) => group.fields.filter((field) => field.required))
  const liveValidation = validateBorrowerValues(values)
  const requiredComplete = requiredFields.filter((field) => values[field.id].trim() !== '' && !liveValidation.errors[field.id]).length

  return (
    <div className="page-stack">
      <PageHeading eyebrow="INDIVIDUAL WORKFLOW" title="New credit assessment" description="Enter the ten model inputs. Optional values can be left unknown." aside={<Badge>Research use only</Badge>} />
      <div className="assessment-layout">
        <form className="form-column" onSubmit={runAssessment} noValidate>
          <Card className="assessment-progress-card">
            <div className="assessment-progress-top"><div><strong>Assessment inputs</strong><span>{requiredComplete} of {requiredFields.length} required fields completed</span></div><span className="assessment-progress-count">{Math.round(requiredComplete / requiredFields.length * 100)}%</span></div>
            <div className="assessment-progress-track" role="progressbar" aria-label="Required fields completed" aria-valuemin={0} aria-valuemax={requiredFields.length} aria-valuenow={requiredComplete}><span style={{ width: `${requiredComplete / requiredFields.length * 100}%` }} /></div>
            <nav className="assessment-section-nav" aria-label="Assessment form sections">{groups.map((group, index) => <a key={group.title} href={`#${sectionId(group.title)}`}><span>{String(index + 1).padStart(2, '0')}</span>{group.title}</a>)}</nav>
          </Card>
          {groups.map((group) => (
            <Card key={group.title} id={sectionId(group.title)} className="assessment-group-card">
              <CardHeader title={group.title} description={group.description} />
              <div className="field-grid">
                {group.fields.map((field) => (
                  <Field
                    key={field.id}
                    id={field.id}
                    label={field.label}
                    type="number"
                    min={field.min}
                    max={field.max}
                    step={field.step}
                    required={field.required}
                    hint={field.hint}
                    suffix={field.suffix}
                    error={errors[field.id]}
                    value={values[field.id]}
                    onChange={(event) => update(field.id, event.target.value)}
                  />
                ))}
              </div>
            </Card>
          ))}

          <Card className="consent-card">
            <CardHeader title="Prediction history & privacy" description="Saving history and saving borrower inputs require separate consent." />
            <label className="consent-option">
              <input type="checkbox" checked={saveHistory} onChange={(event) => {
                setSaveHistory(event.target.checked)
                if (!event.target.checked) {
                  setSaveSnapshot(false)
                  setSaveShap(false)
                }
              }} />
              <span><strong>Save this prediction to history</strong><small>Stores prediction metadata only. If MongoDB is unavailable, the prediction can still complete but will not be saved.</small></span>
            </label>
            <label className={`consent-option consent-option-nested ${!saveHistory ? 'consent-disabled' : ''}`}>
              <input type="checkbox" checked={saveSnapshot} disabled={!saveHistory} onChange={(event) => setSaveSnapshot(event.target.checked)} />
              <span><strong>Also save the ten input values</strong><small>Optional snapshot consent for reproducibility. No names or identity fields are included.</small></span>
            </label>
            <label className={`consent-option consent-option-nested ${!saveHistory ? 'consent-disabled' : ''}`}>
              <input type="checkbox" checked={saveShap} disabled={!saveHistory} onChange={(event) => setSaveShap(event.target.checked)} />
              <span><strong>Save this assessment’s individual SHAP explanation</strong><small>Stores feature contributions and model explanation metadata for later history review; transformed input values are excluded.</small></span>
            </label>
          </Card>

          {hasErrors && <ErrorState title="Review the highlighted fields" description="Enter valid values for the required fields and correct any invalid values before running the assessment." />}
          {error && <ErrorState title={pending === 'explain' ? 'Explanation unavailable' : 'Prediction request failed'} description={error} />}
          <div className="form-actions">
            <span><CircleHelp size={15} aria-hidden="true" />No data is sent until you run the assessment.</span>
            <Button type="submit" disabled={pending !== null}>{pending === 'predict' ? 'Running assessment…' : 'Run assessment'} <ArrowRight size={15} /></Button>
          </div>
          {pending === 'predict' && <LoadingState label="Calculating with the saved model" />}
        </form>

        <aside className="assessment-side">
          <Card className="privacy-card">
            <div className="privacy-icon"><ShieldCheck size={18} aria-hidden="true" /></div>
            <h3>Privacy by default</h3>
            <p>Inputs are sent to the local API only when you run an assessment. History, input snapshots, and individual SHAP retention each require separate opt-in consent.</p>
            <div className="privacy-rule"><span />No identity fields</div>
            <div className="privacy-rule"><span />History, snapshots, and SHAP off by default</div>
          </Card>
          <div className="inline-note"><strong>Academic estimate</strong><p>Results estimate serious delinquency within two years. Probability output is uncalibrated and is not a lending decision.</p><Link to="/insights">Review model limitations <ArrowRight size={13} /></Link></div>
        </aside>
      </div>

      {reportError && <ErrorState title="PDF report unavailable" description={reportError} />}
      {prediction && submittedInput && <IndividualPredictionExplanation
        prediction={prediction}
        input={submittedInput}
        explanation={explanation}
        loading={pending === 'explain' && explanation === null && explanationError === null}
        error={explanationError}
        onRetry={() => void requestExplanation()}
        onDownloadReport={() => void exportReport()}
        reportPending={reportPending}
      />}
      {prediction && submittedInput && <ScenarioComparison baselineInput={submittedInput} baselinePrediction={prediction} baselineExplanation={explanation} />}

      <IntegrationPending title="Prediction uses the live FastAPI model" description="No Atlas URI is required for predictions that are not saved. History saving depends on MongoDB availability and is reported explicitly." />
    </div>
  )
}
