import { Link } from 'react-router-dom'
import { ArrowRight } from 'lucide-react'
import { ArchitectureDiagram } from '../components/public/ArchitectureDiagram'
import { PublicSectionHeading } from '../components/public/PublicSectionHeading'
import { borrowerFeatureDefinitions } from '../data/borrowerFeatures'
import { confusionMatrix, evaluation } from '../data/evaluation'

const formatPercent = (value: number) => `${(value * 100).toFixed(2)}%`

export function MethodologyPage() {
  return (
    <div className="public-page public-inner-page">
      <div className="public-container">
        <header className="public-page-intro">
          <p className="public-eyebrow">Model methodology</p>
          <h1>Trace the data, model, threshold, and explanation.</h1>
          <p>Details below describe the current exported artifacts and API contract. The model and its preprocessing are not changed by the website.</p>
        </header>

        <section className="public-content-section">
          <PublicSectionHeading eyebrow="Dataset & target" title="Serious delinquency within two years" description={`The saved project uses the ${evaluation.dataset.name} dataset and targets the documented default_2_years outcome.`} />
          <div className="public-fact-grid">
            <article><span>Original records</span><strong>{evaluation.dataset.originalRecords.toLocaleString()}</strong></article>
            <article><span>Training records</span><strong>{evaluation.dataset.trainingRecords.toLocaleString()}</strong></article>
            <article><span>Validation records</span><strong>{evaluation.dataset.validationRecords.toLocaleString()}</strong></article>
            <article><span>Held-out test records</span><strong>{evaluation.dataset.testRecords.toLocaleString()}</strong></article>
          </div>
          <p className="public-prose">The test split contains {formatPercent(evaluation.prevalence)} positive cases ({Math.round(evaluation.prevalence * evaluation.sampleSize).toLocaleString()} of {evaluation.sampleSize.toLocaleString()}). This imbalance makes accuracy alone a weak summary; PR-AUC, precision, and recall provide additional context.</p>
          <p className="public-prose">The source documented by the project is the <a href="https://www.kaggle.com/c/GiveMeSomeCredit/data" target="_blank" rel="noreferrer">Give Me Some Credit Kaggle competition</a>. The exported split is group-aware: {evaluation.dataset.trainingRecords.toLocaleString()} training, {evaluation.dataset.validationRecords.toLocaleString()} validation, and {evaluation.dataset.testRecords.toLocaleString()} held-out test records.</p>
        </section>

        <section className="public-content-section">
          <PublicSectionHeading eyebrow="Input features" title="Ten documented fields" description="The API accepts these feature values. Optional values can be left unknown; identity information is not requested." />
          <div className="table-scroll public-feature-table-wrap">
            <table className="public-feature-table">
              <caption>Existing API inputs and their documented meanings</caption>
              <thead><tr><th scope="col">API field</th><th scope="col">Meaning</th><th scope="col">Requirement</th></tr></thead>
              <tbody>{borrowerFeatureDefinitions.map((feature) => (
                <tr key={feature.id}><th scope="row"><code>{feature.id}</code></th><td>{feature.meaning}</td><td>{feature.required ? 'Required' : 'Optional'}</td></tr>
              ))}</tbody>
            </table>
          </div>
          <p className="public-prose">The saved preprocessing pipeline handles missing-value imputation. The frontend does not clip ratios or manually impute inputs. Delay-code values 96 and 98 are rejected; leave a delay count blank if it is unknown.</p>
        </section>

        <section className="public-content-section public-model-summary">
          <PublicSectionHeading eyebrow="Model & classification" title="The existing XGBoost binary classifier" description="The saved pipeline applies the exported preprocessing and model artifacts to the ten validated inputs." />
          <div className="public-model-facts">
            <article><span>Model</span><strong>{evaluation.model} · v{evaluation.version}</strong></article>
            <article><span>Target horizon</span><strong>{evaluation.horizon}</strong></article>
            <article><span>Saved threshold</span><strong><code>{evaluation.threshold}</code></strong></article>
            <article><span>Probability calibration</span><strong>{evaluation.calibration}</strong></article>
          </div>
          <p className="public-prose">The returned score is uncalibrated. Class 1 is selected when the score meets or exceeds the saved threshold; this class label is a model output against the serious-delinquency target, not a loan decision. The threshold was selected by validation-set F1 maximization and remains fixed during inference.</p>
          <p className="public-prose">The API accepts 10 documented fields; the saved pipeline uses 14 ordered columns, and the SHAP artifact names 15 transformed features, including missingness indicators. These counts describe different stages of the exported pipeline.</p>
        </section>

        <section className="public-content-section public-section-soft public-evaluation-section">
          <PublicSectionHeading eyebrow="Final held-out test evaluation" title="Metrics are sourced from the project artifacts" description={`Final test snapshot · n=${evaluation.sampleSize.toLocaleString()} · prevalence ${formatPercent(evaluation.prevalence)} · not live monitoring.`} />
          <div className="public-metric-grid">
            {evaluation.publicMetrics.map((metric) => (
              <article className="public-metric-card" key={metric.label}><span>{metric.label}</span><strong>{formatPercent(metric.value)}</strong></article>
            ))}
          </div>
          <div className="public-matrix-wrap">
            <h3>Confusion matrix</h3>
            <div className="table-scroll">
              <table className="public-matrix">
                <caption>Final held-out test set. Rows are actual class; columns are predicted class.</caption>
                <thead><tr><th scope="col">Actual</th><th scope="col">Predicted Class 0</th><th scope="col">Predicted Class 1</th></tr></thead>
                <tbody>
                  <tr><th scope="row">No serious delinquency</th><td>{confusionMatrix[0].predictedNo.toLocaleString()}</td><td>{confusionMatrix[0].predictedYes.toLocaleString()}</td></tr>
                  <tr><th scope="row">Serious delinquency</th><td>{confusionMatrix[1].predictedNo.toLocaleString()}</td><td>{confusionMatrix[1].predictedYes.toLocaleString()}</td></tr>
                </tbody>
              </table>
            </div>
          </div>
        </section>

        <section className="public-content-section">
          <PublicSectionHeading eyebrow="Individual & global explainability" title="SHAP contributions describe model behavior" description="The same API returns per-assessment factors for the specific inputs. Global feature importance summarizes a separate validation sample." />
          <div className="public-capability-grid">
            <article><h3>Individual explanation</h3><p>The demo calls <code>/explain</code> with the same in-memory input used for <code>/predict</code>. Positive SHAP contributions push raw model output upward; negative contributions push it downward.</p></article>
            <article><h3>Scale and limitations</h3><p>SHAP values are on the raw log-odds scale—not probability percentage points or causes. The saved background contains 100 training examples; global validation explanations use 500 validation records.</p></article>
          </div>
          <p className="public-prose">Late-payment features are correlated and overlapping; their SHAP values should not be treated as independent causal effects. The saved waterfall image is a validation-set illustration, not a live prediction.</p>
        </section>

        <section className="public-content-section">
          <PublicSectionHeading eyebrow="Architecture" title="A local API and optional, consent-based history" />
          <ArchitectureDiagram />
          <Link className="public-text-link" to="/about">About the project <ArrowRight size={16} /></Link>
        </section>

        <section className="public-content-section public-responsible-card">
          <PublicSectionHeading eyebrow="Limitations" title="A research prototype, not a production credit system" description="The model is an estimate based on historical data, is uncalibrated, and may not generalize to other populations or time periods." />
          <p>Do not use CrediScope for a real lending, approval, rejection, or underwriting decision. It does not establish an individual’s creditworthiness or guarantee a future outcome.</p>
          <Link className="public-text-link" to="/demo">Explore the synthetic demo <ArrowRight size={16} /></Link>
        </section>
      </div>
    </div>
  )
}
