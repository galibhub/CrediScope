import { Activity, AlertTriangle, FileChartColumnIncreasing, Gauge, Info, ShieldCheck } from 'lucide-react'
import { ImportanceChart } from '../components/data/ImportanceChart'
import { ConfusionMatrix } from '../components/data/ConfusionMatrix'
import { Badge, Card, CardHeader } from '../components/ui/Surface'
import { MetricCard } from '../components/ui/MetricCard'
import { DataTable } from '../components/ui/DataTable'
import { evaluation } from '../data/evaluation'
import { PageHeading } from '../components/ui/PageHeading'

const percent = (value: number) => `${(value * 100).toFixed(2)}%`
const metricValue = (label: string, value: number) =>
  ['Brier score', 'Log loss', 'MCC'].includes(label) ? value.toFixed(4) : percent(value)

export function InsightsPage() {
  const rocAuc = evaluation.secondary.find((metric) => metric.label === 'ROC-AUC')!
  const prAuc = evaluation.metrics.find((metric) => metric.label.startsWith('PR-AUC'))!
  const recall = evaluation.metrics.find((metric) => metric.label === 'Recall')!
  const f1 = evaluation.metrics.find((metric) => metric.label === 'F1 score')!
  const priorityMetrics = [
    { ...rocAuc, icon: <Gauge size={16} /> },
    { ...prAuc, label: 'PR-AUC', icon: <FileChartColumnIncreasing size={16} /> },
    { ...recall, icon: <Activity size={16} /> },
    { ...f1, icon: <ShieldCheck size={16} /> },
  ]
  const allMetrics = [...evaluation.metrics, ...evaluation.secondary]
  const metricRows = allMetrics.map((metric) => ({ label: metric.label, value: metricValue(metric.label, metric.value) }))

  return (
    <div className="page-stack">
      <PageHeading eyebrow="MODEL REFERENCE" title="Evaluation & explainability" description="Exported test metrics and validation-set feature importance for the saved model." aside={<Badge tone="teal">Verified project artifacts</Badge>} />
      <div className="evaluation-banner">
        <div className="evaluation-banner-icon"><FileChartColumnIncreasing size={19} aria-hidden="true" /></div>
        <div className="evaluation-banner-copy"><strong>Offline held-out test evaluation</strong><span>n={evaluation.sampleSize.toLocaleString()} · prevalence 6.51% · not live operational performance</span></div>
        <span className="evaluation-banner-tag">Historical</span>
      </div>

      <section className="metric-grid" aria-label="Priority held-out evaluation metrics">
        {priorityMetrics.map((metric) => <MetricCard key={metric.label} label={metric.label} value={percent(metric.value)} context="Held-out test set" icon={metric.icon} />)}
      </section>

      <section className="content-grid insights-analytics-grid">
        <Card>
          <CardHeader title="Global feature importance" description="Mean absolute SHAP values from 500 validation records." action={<span className="chart-scale-tag">Raw model-output scale</span>} />
          <ImportanceChart height={420} />
        </Card>
        <Card>
          <CardHeader title="Held-out test confusion matrix" description={`Actual class by predicted class · n=${evaluation.sampleSize.toLocaleString()}.`} />
          <ConfusionMatrix />
          <div className="card-footnote">The target prevalence is 6.51%. Read precision and recall together.</div>
        </Card>
      </section>

      <div className="content-grid insights-summary-grid">
        <Card>
          <CardHeader title="Evaluation metrics" description={`All exported values use the same ${evaluation.sampleSize.toLocaleString()}-record test set.`} />
          <DataTable
            caption="All saved held-out test metrics and values."
            rows={metricRows}
            rowKey={(row) => row.label}
            columns={[
              { key: 'label', heading: 'Metric', render: (row) => row.label, rowHeader: true },
              { key: 'value', heading: 'Test value', render: (row) => row.value, align: 'right' },
            ]}
          />
          <div className="metric-context-note"><Info size={15} aria-hidden="true" /><span>Accuracy is secondary because test target prevalence is 6.51%. Brier score, log loss, and MCC are shown as decimals.</span></div>
        </Card>
        <Card>
          <CardHeader title="Model reference" description="Fixed settings and interpretation notes." />
          <div className="reference-list">
            <div><span>Model</span><strong>{evaluation.model} · v{evaluation.version}</strong></div>
            <div><span>Threshold</span><strong className="tabular">{evaluation.threshold.toPrecision(17)}</strong></div>
            <div><span>Prediction horizon</span><strong>{evaluation.horizon}</strong></div>
            <div><span>Probability output</span><strong><Badge tone="amber">{evaluation.calibration}</Badge></strong></div>
          </div>
          <div className="interpretation-notes">
            <div><span className="limit-icon"><AlertTriangle size={16} /></span><p><strong>Uncalibrated probability</strong><br />The score is not calibrated and does not guarantee an outcome.</p></div>
            <div><span className="limit-icon"><Info size={16} /></span><p><strong>SHAP is not causal</strong><br />Values describe raw log-odds model behavior, not causes.</p></div>
            <div><span className="limit-icon"><Info size={16} /></span><p><strong>Correlated payment features</strong><br />Late-count features overlap and are not independent effects.</p></div>
          </div>
        </Card>
      </div>
      <p className="academic-note">Academic research prototype · Estimates serious delinquency within two years · Not a lending approval or rejection system.</p>
    </div>
  )
}
