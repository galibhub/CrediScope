import { useRef, useState, type FormEvent } from 'react'
import { ArrowRight, ShieldCheck, Sparkles } from 'lucide-react'
import { Link } from 'react-router-dom'
import { IndividualPredictionExplanation } from '../components/data/IndividualPredictionExplanation'
import { Button } from '../components/ui/Button'
import { Field } from '../components/ui/Field'
import { Card, CardHeader } from '../components/ui/Surface'
import { ErrorState, LoadingState } from '../components/ui/States'
import { borrowerFeatureDefinitions } from '../data/borrowerFeatures'
import { api, type BorrowerInput, type ExplanationResponse, type PredictionResponse } from '../lib/api'
import { emptyBorrowerValues, validateBorrowerValues, type BorrowerErrors, type BorrowerField, type BorrowerValues } from '../lib/validation'

const profiles: Array<{ id: string; label: string; description: string; values: BorrowerValues }> = [
  {
    id: 'lower',
    label: 'Lower-risk example',
    description: 'A synthetic profile with lower observed delay counts.',
    values: {
      credit_usage: '0.2', age: '45', late_30_59_count: '0', debt_burden: '0.22', monthly_income: '7200',
      active_credit_accounts: '6', late_90_plus_count: '0', property_loans: '1', late_60_89_count: '0', dependents: '1',
    },
  },
  {
    id: 'moderate',
    label: 'Moderate-risk example',
    description: 'A synthetic profile with mixed feature values.',
    values: {
      credit_usage: '0.68', age: '37', late_30_59_count: '2', debt_burden: '0.48', monthly_income: '4200',
      active_credit_accounts: '4', late_90_plus_count: '0', property_loans: '2', late_60_89_count: '1', dependents: '2',
    },
  },
  {
    id: 'higher',
    label: 'Higher-risk example',
    description: 'A synthetic profile with higher utilization and observed delays.',
    values: {
      credit_usage: '1.2', age: '29', late_30_59_count: '4', debt_burden: '0.7', monthly_income: '2400',
      active_credit_accounts: '2', late_90_plus_count: '2', property_loans: '0', late_60_89_count: '3', dependents: '3',
    },
  },
]

const fieldGroups: Array<{ title: string; ids: BorrowerField[] }> = [
  { title: 'Credit utilization & debt', ids: ['credit_usage', 'debt_burden', 'monthly_income'] },
  { title: 'Payment history', ids: ['late_30_59_count', 'late_60_89_count', 'late_90_plus_count'] },
  { title: 'Borrower profile', ids: ['age', 'active_credit_accounts', 'property_loans', 'dependents'] },
]

const fieldsById = new Map(borrowerFeatureDefinitions.map((field) => [field.id, field]))

export function DemoPage() {
  const [values, setValues] = useState<BorrowerValues>({ ...emptyBorrowerValues })
  const [errors, setErrors] = useState<BorrowerErrors>({})
  const [activeProfile, setActiveProfile] = useState<string | null>(null)
  const [prediction, setPrediction] = useState<PredictionResponse | null>(null)
  const [submittedInput, setSubmittedInput] = useState<BorrowerInput | null>(null)
  const [explanation, setExplanation] = useState<ExplanationResponse | null>(null)
  const [pending, setPending] = useState<'prediction' | 'explanation' | null>(null)
  const [error, setError] = useState<string | null>(null)
  const [explanationError, setExplanationError] = useState<string | null>(null)
  const requestSequence = useRef(0)

  const clearResult = () => {
    requestSequence.current += 1
    setPrediction(null)
    setSubmittedInput(null)
    setExplanation(null)
    setExplanationError(null)
    setError(null)
    setPending(null)
  }

  const updateField = (field: BorrowerField, value: string) => {
    clearResult()
    setActiveProfile(null)
    setValues((current) => ({ ...current, [field]: value }))
    setErrors((current) => ({ ...current, [field]: undefined }))
  }

  const chooseProfile = (profile: typeof profiles[number]) => {
    clearResult()
    setErrors({})
    setActiveProfile(profile.id)
    setValues({ ...profile.values })
  }

  const requestExplanation = async (input: BorrowerInput, sequence: number) => {
    setExplanationError(null)
    setPending('explanation')
    try {
      const result = await api.explain(input)
      if (sequence === requestSequence.current) setExplanation(result)
    } catch (requestError) {
      if (sequence === requestSequence.current) {
        setExplanationError(requestError instanceof Error ? requestError.message : 'The individual SHAP explanation could not be loaded.')
      }
    } finally {
      if (sequence === requestSequence.current) setPending(null)
    }
  }

  const runAnalysis = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault()
    clearResult()
    const validated = validateBorrowerValues(values)
    setErrors(validated.errors)
    if (!validated.input) return

    const sequence = ++requestSequence.current
    const input = validated.input
    setPending('prediction')
    try {
      const result = await api.predict(input, {
        persist: false,
        saveInputSnapshot: false,
        saveShapExplanation: false,
      })
      if (sequence !== requestSequence.current) return
      if (result.persisted || result.input_snapshot_saved || result.shap_explanation_saved) {
        setError('The API reported saved demo data unexpectedly. Do not run another demo until the API privacy configuration is checked.')
        setPending(null)
        return
      }
      setPrediction(result)
      setSubmittedInput(input)
      await requestExplanation(input, sequence)
    } catch (requestError) {
      if (sequence === requestSequence.current) {
        setError(requestError instanceof Error ? requestError.message : 'The demo prediction could not be completed.')
        setPending(null)
      }
    }
  }

  const retryExplanation = () => {
    if (submittedInput) void requestExplanation(submittedInput, requestSequence.current)
  }

  return (
    <div className="public-page public-inner-page">
      <div className="public-container">
        <header className="public-page-intro">
          <p className="public-eyebrow">Interactive model demo</p>
          <h1>Try a synthetic profile with the actual saved model.</h1>
          <p>Select one of the clearly synthetic examples or edit the feature values. A successful request uses the existing FastAPI prediction and individual explanation endpoints.</p>
        </header>

        <div className="demo-privacy-note" role="note"><ShieldCheck size={19} /><p><strong>Demo assessments use synthetic inputs and are not saved to prediction history.</strong> Inputs stay in this page’s memory. Every prediction request explicitly disables history, input snapshot, and SHAP persistence.</p></div>

        <div className="demo-layout">
          <aside className="demo-presets">
            <Card>
              <CardHeader title="Synthetic borrower profiles" description="Choose a preset to fill the editable fields. It does not run an assessment." />
              <div className="demo-profile-list">
                {profiles.map((profile) => (
                  <button
                    className={`demo-profile-button${activeProfile === profile.id ? ' is-active' : ''}`}
                    type="button"
                    key={profile.id}
                    aria-pressed={activeProfile === profile.id}
                    onClick={() => chooseProfile(profile)}
                  >
                    <span><Sparkles size={17} /></span><strong>{profile.label}</strong><small>{profile.description}</small>
                  </button>
                ))}
              </div>
              <p className="demo-synthetic-label">All preset values are synthetic examples, not customer records.</p>
            </Card>
            <Card className="demo-model-note">
              <h3>What this demo returns</h3>
              <p>The real model score, unchanged saved threshold, two-year horizon, and individual SHAP contributions for the submitted values.</p>
              <Link to="/methodology">Model and data details <ArrowRight size={15} /></Link>
            </Card>
          </aside>

          <form className="demo-form" onSubmit={(event) => void runAnalysis(event)} noValidate>
            <Card>
              <CardHeader title="Edit model inputs" description="Four fields are required. Leave optional values blank when unknown." />
              {fieldGroups.map((group) => (
                <section className="demo-field-group" key={group.title}>
                  <h3>{group.title}</h3>
                  <div className="field-grid">
                    {group.ids.map((id) => {
                      const field = fieldsById.get(id)
                      if (!field) return null
                      return <Field
                        key={field.id}
                        id={`demo-${field.id}`}
                        name={field.id}
                        label={field.label}
                        type="number"
                        min={field.min}
                        max={field.max}
                        step={field.step}
                        required={field.required}
                        hint={field.hint ?? field.meaning}
                        suffix={field.suffix}
                        error={errors[field.id]}
                        value={values[field.id]}
                        onChange={(event) => updateField(field.id, event.target.value)}
                      />
                    })}
                  </div>
                </section>
              ))}
              {Object.values(errors).some(Boolean) && <ErrorState title="Review the highlighted fields" description="Provide valid required values and correct any invalid values before running the demo." />}
              {error && <ErrorState title="Demo prediction unavailable" description={error} />}
              <div className="demo-form-actions">
                <span>Only /predict and /explain are called. No history endpoint is used.</span>
                <Button type="submit" disabled={pending !== null}>{pending === 'prediction' ? 'Running analysis…' : 'Run Analysis'} <ArrowRight size={16} /></Button>
              </div>
              {pending === 'prediction' && <LoadingState label="Requesting a prediction from the saved model" />}
            </Card>
          </form>
        </div>

        {prediction && submittedInput && <div className="demo-result">
          <IndividualPredictionExplanation
            prediction={prediction}
            input={submittedInput}
            explanation={explanation}
            loading={pending === 'explanation' && explanation === null && explanationError === null}
            error={explanationError}
            onRetry={retryExplanation}
          />
        </div>}
      </div>
    </div>
  )
}
