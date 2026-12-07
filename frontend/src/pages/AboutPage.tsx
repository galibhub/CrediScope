import { ArrowRight, BookOpenCheck, ChartNoAxesCombined, ShieldCheck } from 'lucide-react'
import { Link } from 'react-router-dom'
import { ArchitectureDiagram } from '../components/public/ArchitectureDiagram'
import { PublicSectionHeading } from '../components/public/PublicSectionHeading'

const principles = [
  { icon: BookOpenCheck, title: 'Make model behavior inspectable', description: 'Present actual scores, thresholds, feature contributions, and evaluation context in plain language.' },
  { icon: ChartNoAxesCombined, title: 'Separate research evidence from activity', description: 'Held-out test metrics are labeled as offline evaluation; prediction history reflects only actual saved records.' },
  { icon: ShieldCheck, title: 'Keep user choice explicit', description: 'History, input snapshots, and individual SHAP retention use separate opt-in controls.' },
]

export function AboutPage() {
  return (
    <div className="public-page public-inner-page">
      <div className="public-container">
        <header className="public-page-intro">
          <p className="public-eyebrow">About CrediScope</p>
          <h1>A research workspace for understanding credit-risk models.</h1>
          <p>CrediScope brings the saved model, held-out evaluation evidence, assessment workflows, and individual explanations into one transparent workspace.</p>
        </header>

        <section className="public-content-section">
          <PublicSectionHeading eyebrow="Project overview" title="Built to explore—not to decide" description="The platform demonstrates how model inputs, an uncalibrated score, a fixed threshold, and per-assessment SHAP can be examined together." />
          <div className="public-principle-grid">
            {principles.map(({ icon: Icon, title, description }) => (
              <article className="public-feature-card" key={title}>
                <span className="public-feature-icon"><Icon size={20} /></span><h3>{title}</h3><p>{description}</p>
              </article>
            ))}
          </div>
        </section>

        <section className="public-content-section">
          <PublicSectionHeading eyebrow="Platform capabilities" title="One product, two connected experiences" />
          <div className="public-capability-grid">
            <article><h3>Interactive public demo</h3><p>Choose an explicitly synthetic profile, edit its inputs, and request a real prediction and individual SHAP explanation. Demo calls disable history and snapshot persistence.</p><Link to="/demo">Try the demo <ArrowRight size={15} /></Link></article>
            <article><h3>Full research workspace</h3><p>Use individual and CSV batch assessment, inspect saved history where available, and review model evaluation. Service health is available in System Information.</p><Link to="/workspace">Open Workspace <ArrowRight size={15} /></Link></article>
          </div>
        </section>

        <section className="public-content-section">
          <PublicSectionHeading eyebrow="System architecture" title="The existing local model pipeline, connected end to end" description="The frontend calls the current FastAPI contract. Model artifacts remain local and unchanged." />
          <ArchitectureDiagram />
        </section>

        <section className="public-content-section public-responsible-card" id="responsible-use">
          <PublicSectionHeading eyebrow="Responsible use" title="Not a lending or approval system" description="CrediScope is for academic research and education. It does not provide loan approvals, rejections, underwriting decisions, or guaranteed outcomes." />
          <ul>
            <li>Model probabilities are uncalibrated scores and can be wrong.</li>
            <li>SHAP describes model contribution on a raw log-odds scale; it does not establish causality.</li>
            <li>Correlated input features can overlap in their explanations.</li>
            <li>Borrower inputs are not retained unless the corresponding optional workspace consent is enabled. Demo requests are always non-persistent.</li>
          </ul>
          <Link className="public-text-link" to="/methodology">Review the data and model methodology <ArrowRight size={16} /></Link>
        </section>
      </div>
    </div>
  )
}
