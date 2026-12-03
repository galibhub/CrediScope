import {
  ArrowDown, ArrowRight, ArrowUpRight, BarChart3, Database, FileSpreadsheet,
  Gauge, LockKeyhole, Network, ShieldCheck, Sparkles,
} from 'lucide-react'
import { Link } from 'react-router-dom'
import { PublicSectionHeading } from '../components/public/PublicSectionHeading'
import { confusionMatrix, evaluation } from '../data/evaluation'

const features = [
  { icon: Gauge, title: 'Individual risk assessment', description: 'Submit the documented model features and inspect the actual score, saved threshold, and two-year horizon.', to: '/workspace/assessments/new', action: 'Open assessment' },
  { icon: Sparkles, title: 'Individual SHAP explanation', description: 'See the returned per-assessment factors that push the raw model score up or down, without implying causality.', to: '/demo', action: 'Try the demo' },
  { icon: FileSpreadsheet, title: 'Batch assessment', description: 'Validate a supported CSV and review actual row-level results from the saved model.', to: '/workspace/assessments/batch', action: 'Explore batch workflow' },
  { icon: Database, title: 'Prediction history', description: 'Review real saved records only. History, input snapshots, and SHAP retention have separate opt-in controls.', to: '/workspace/history', action: 'Open history' },
  { icon: BarChart3, title: 'Model insights', description: 'Explore the project’s held-out evaluation and global validation-sample feature importance.', to: '/workspace/insights', action: 'View model insights' },
]

const workflow = [
  { title: 'Input features', description: 'Provide the ten documented model inputs; optional values can remain unknown.' },
  { title: 'Saved XGBoost pipeline', description: 'The existing preprocessing and classifier handle the validated request.' },
  { title: 'Threshold-based class', description: 'The returned uncalibrated score is compared with the saved classification threshold.' },
  { title: 'Individual SHAP', description: 'A separate explanation reports feature contributions for that assessment.' },
]

const explanationPoints = [
  { title: 'Model score', text: 'An uncalibrated estimate from the saved model. It is not a guaranteed real-world probability.' },
  { title: 'Decision threshold', text: 'The unchanged threshold determines whether the model returns Class 0 or Class 1.' },
  { title: 'SHAP contributions', text: 'Positive and negative values describe how features affect the model’s raw output for one assessment; they are not causes or probability-point changes.' },
  { title: 'Class meaning', text: 'Class 1 is the model’s serious-delinquency flag within the two-year target horizon; it is not an approval or rejection.' },
]

const faq = [
  { question: 'What is CrediScope?', answer: 'CrediScope is an academic research and educational prototype for exploring a saved credit-risk model, its evaluation, and its individual explanations.' },
  { question: 'What does Class 1 mean?', answer: 'Class 1 is returned when the model score meets or exceeds the saved threshold for the serious-delinquency-within-two-years target. It is not a lending decision.' },
  { question: 'Why is the score called uncalibrated?', answer: 'The exported model’s probability output has not been calibrated. Do not interpret it as a guaranteed or directly calibrated real-world chance.' },
  { question: 'What is the decision threshold?', answer: 'It is the fixed model configuration value used to map the score to Class 0 or Class 1. CrediScope does not change it during a prediction.' },
  { question: 'What does SHAP explain?', answer: 'SHAP attributes parts of the model’s raw output to input features for one assessment. Correlated features can overlap, and the values are not causal explanations.' },
  { question: 'Is prediction history saved automatically?', answer: 'No. Saving prediction metadata, input snapshots, and individual SHAP explanations are separate optional choices and are off by default.' },
  { question: 'Can I assess a CSV?', answer: 'Yes. The workspace validates supported columns and submits valid rows to the existing batch API. Only actual returned predictions are shown.' },
  { question: 'Can CrediScope approve or reject a loan?', answer: 'No. This research prototype is not an approved credit, lending, underwriting, or loan decision system.' },
]

const formatPercent = (value: number) => `${(value * 100).toFixed(2)}%`

export function LandingPage() {
  return (
    <div className="public-page">
      <section className="public-hero">
        <div className="public-container public-hero-grid">
          <div className="public-hero-copy">
            <p className="public-eyebrow">Explainable credit-risk research</p>
            <h1>Understand Credit Risk Through <span>Explainable AI.</span></h1>
            <p className="public-hero-description">Explore machine-learning-based credit-risk assessment with transparent model scores, individual feature explanations and batch analysis.</p>
            <div className="public-hero-actions">
              <Link className="public-button public-button-primary" to="/workspace">Explore Workspace <ArrowRight size={17} /></Link>
              <Link className="public-button public-button-outline" to="/demo">Try Interactive Demo <ArrowUpRight size={17} /></Link>
            </div>
            <p className="public-hero-note"><ShieldCheck size={17} /> Academic prototype · no automatic lending decisions</p>
          </div>
          <div className="public-hero-visual">
            <div className="hero-visual-heading"><span><Network size={16} /> Explainable workflow</span><span className="hero-visual-tag">Illustrative</span></div>
            <div className="hero-workflow">
              <div className="hero-workflow-node"><span className="hero-node-icon"><Database size={17} /></span><strong>Validated inputs</strong><small>Documented model features</small></div>
              <ArrowDown className="hero-workflow-arrow" size={18} aria-hidden="true" />
              <div className="hero-workflow-node hero-workflow-model"><span className="hero-node-icon"><Gauge size={17} /></span><strong>Saved XGBoost pipeline</strong><small>Existing preprocessing + model</small></div>
              <div className="hero-output-grid">
                <div><span className="hero-output-icon"><BarChart3 size={16} /></span><strong>Score &amp; threshold</strong><small>Uncalibrated · fixed configuration</small></div>
                <div><span className="hero-output-icon"><Sparkles size={16} /></span><strong>Individual SHAP</strong><small>Feature contributions · not causes</small></div>
              </div>
            </div>
            <p className="hero-visual-caption">Workflow illustration · no customer or prediction data</p>
          </div>
        </div>
      </section>

      <section className="public-section" id="features">
        <div className="public-container">
          <PublicSectionHeading eyebrow="Platform capabilities" title="Research tools with clear boundaries" description="Explore the existing model, workflows, and evaluation data without confusing offline results with live activity." />
          <div className="public-feature-grid">
            {features.map(({ icon: Icon, title, description, to, action }) => (
              <article className="public-feature-card" key={title}>
                <span className="public-feature-icon"><Icon size={20} /></span>
                <h3>{title}</h3>
                <p>{description}</p>
                <Link to={to}>{action} <ArrowRight size={15} /></Link>
              </article>
            ))}
          </div>
        </div>
      </section>

      <section className="public-section public-section-soft" id="how-it-works">
        <div className="public-container">
          <PublicSectionHeading eyebrow="How it works" title="From model inputs to an explanation" description="Each stage follows the current API and exported model contract." centered />
          <ol className="public-workflow-grid">
            {workflow.map(({ title, description }, index) => (
              <li key={title}>
                <span className="workflow-step">{String(index + 1).padStart(2, '0')}</span>
                <h3>{title}</h3>
                <p>{description}</p>
              </li>
            ))}
          </ol>
        </div>
      </section>

      <section className="public-section">
        <div className="public-container public-explain-grid">
          <div>
            <PublicSectionHeading eyebrow="Explainable AI" title="Understand what the model returns" description="Results describe the behavior of this saved model for the submitted input—not certainty, causality, or a decision about a person." />
            <Link className="public-text-link" to="/methodology">Read the methodology <ArrowRight size={16} /></Link>
          </div>
          <div className="public-explanation-list">
            {explanationPoints.map(({ title, text }) => (
              <article key={title}><span aria-hidden="true" /><div><h3>{title}</h3><p>{text}</p></div></article>
            ))}
          </div>
        </div>
      </section>

      <section className="public-section public-section-soft">
        <div className="public-container">
          <PublicSectionHeading eyebrow="Final held-out test evaluation" title="Performance from the exported test set" description={`Verified offline metrics from ${evaluation.sampleSize.toLocaleString()} held-out records. These are not live operational performance.`} />
          <div className="public-metric-grid">
            {evaluation.publicMetrics.map((metric) => (
              <article className="public-metric-card" key={metric.label}>
                <span>{metric.label}</span><strong>{formatPercent(metric.value)}</strong>
              </article>
            ))}
          </div>
          <div className="public-evaluation-details">
            <div className="public-evaluation-note">
              <h3>Evaluation context</h3>
              <p>Dataset: {evaluation.dataset.name}. Target prevalence in the held-out sample: {formatPercent(evaluation.prevalence)}.</p>
              <p>Threshold: <code>{evaluation.threshold}</code>. Probability outputs remain uncalibrated.</p>
              <Link to="/methodology">Metrics and limitations <ArrowRight size={15} /></Link>
            </div>
            <div className="public-matrix-wrap">
              <h3>Held-out confusion matrix</h3>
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
              <p className="public-matrix-note">Test sample size: {evaluation.sampleSize.toLocaleString()} · prevalence: {formatPercent(evaluation.prevalence)}</p>
            </div>
          </div>
        </div>
      </section>

      <section className="public-section" id="privacy">
        <div className="public-container public-privacy-grid">
          <div>
            <PublicSectionHeading eyebrow="Privacy & responsible use" title="Consent is explicit. Research limits are visible." description="The full workspace requires separate choices for separate kinds of saved data. Each choice starts off." />
            <p className="public-responsible-statement"><LockKeyhole size={18} /> CrediScope is an academic research and educational prototype—not an approved loan approval, rejection, or underwriting system.</p>
          </div>
          <div className="public-consent-list">
            <article><span>01</span><div><h3>Prediction history</h3><p>Optional metadata about a prediction.</p></div></article>
            <article><span>02</span><div><h3>Input snapshot</h3><p>Separate optional consent to retain the ten submitted feature values.</p></div></article>
            <article><span>03</span><div><h3>Individual SHAP explanation</h3><p>Separate optional consent to retain that assessment’s explanation.</p></div></article>
            <p>Interactive demo inputs remain in client memory and are sent with all persistence options disabled.</p>
          </div>
        </div>
      </section>

      <section className="public-section public-section-soft">
        <div className="public-container">
          <PublicSectionHeading eyebrow="Frequently asked questions" title="Clear answers about the model" />
          <div className="public-faq-list">
            {faq.map(({ question, answer }) => (
              <details key={question}><summary>{question}</summary><p>{answer}</p></details>
            ))}
          </div>
        </div>
      </section>

      <section className="public-final-cta">
        <div className="public-container public-final-cta-inner">
          <div><p className="public-eyebrow">Explore responsibly</p><h2>See the model and its explanations for yourself.</h2><p>Try a synthetic profile or open the full research workspace.</p></div>
          <div className="public-hero-actions"><Link className="public-button public-button-primary" to="/demo">Try the demo <ArrowRight size={17} /></Link><Link className="public-button public-button-outline" to="/workspace">Launch Workspace <ArrowUpRight size={17} /></Link></div>
        </div>
      </section>
    </div>
  )
}
