import { useEffect, useState } from 'react'
import { Activity, ArrowRight, Database, RefreshCw, ShieldAlert, ShieldCheck, TrendingUp } from 'lucide-react'
import { Link } from 'react-router-dom'
import { ConfusionMatrix } from '../components/data/ConfusionMatrix'
import { PerformanceChart } from '../components/data/PerformanceChart'
import { DailyTrendChart, OutcomeChart, ProbabilityChart, SourceChart } from '../components/data/PredictionStatsCharts'
import { MetricCard } from '../components/ui/MetricCard'
import { Badge, Card, CardHeader } from '../components/ui/Surface'
import { EmptyState, ErrorState, IntegrationPending, LoadingState } from '../components/ui/States'
import { PageHeading } from '../components/ui/PageHeading'
import { evaluation } from '../data/evaluation'
import { api, ApiError, type PredictionHistorySummary, type PredictionStatsRange } from '../lib/api'
import { usePredictionStats } from '../hooks/usePredictionStats'
import { Button } from '../components/ui/Button'
import { usePlatformData } from '../hooks/usePlatformData'
import { PREDICTION_HISTORY_CHANGED } from '../lib/historyEvents'
import { predictionPresentation } from '../lib/predictionPresentation'

const percent = (value: number) => `${(value * 100).toFixed(1)}%`

export function OverviewPage() {
  const platform = usePlatformData()
  const [range, setRange] = useState<PredictionStatsRange>('30d')
  const statsQuery = usePredictionStats(range)
  const [recentItems, setRecentItems] = useState<PredictionHistorySummary[]>([])
  const [historyState, setHistoryState] = useState<'loading' | 'ready' | 'unavailable' | 'error'>('loading')
  const [historyError, setHistoryError] = useState('')

  useEffect(() => {
    let active = true
    const loadRecent = () => {
      api.history({ page: 1, pageSize: 5 }).then((response) => {
        if (!active) return
        setRecentItems(response.items)
        setHistoryState('ready')
        setHistoryError('')
      }).catch((error: unknown) => {
        if (!active) return
        setHistoryState(error instanceof ApiError && error.status === 503 ? 'unavailable' : 'error')
        setHistoryError(error instanceof Error ? error.message : 'Prediction history could not be loaded.')
      })
    }
    loadRecent()
    window.addEventListener(PREDICTION_HISTORY_CHANGED, loadRecent)
    return () => {
      active = false
      window.removeEventListener(PREDICTION_HISTORY_CHANGED, loadRecent)
    }
  }, [])

  const matrix = platform.modelInfo?.confusion_matrix

  return (
    <div className="page-stack">
      <PageHeading eyebrow="CREDITSCOPE ANALYTICS" title="Prediction overview" description="Saved prediction activity and verified offline model evaluation." aside={<Badge tone="teal">Live saved history</Badge>} />

      <Card className="stats-overview-panel">
        <div className="stats-toolbar">
          <div className="stats-heading"><span className="stats-heading-icon"><Database size={16} /></span><div><strong>Saved prediction analytics</strong><span>Live statistics from persisted MongoDB history. Unsaved prediction requests are excluded.</span></div></div>
          <div className="stats-controls">
            <label className="sr-only" htmlFor="stats-range">Statistics date range</label>
            <select id="stats-range" value={range} onChange={(event) => setRange(event.target.value as PredictionStatsRange)}>
              <option value="7d">Last 7 days</option><option value="30d">Last 30 days</option><option value="all">All time</option>
            </select>
            <Button variant="secondary" onClick={() => void statsQuery.refresh()} disabled={statsQuery.loading} aria-label="Refresh prediction statistics"><RefreshCw size={14} /> Refresh</Button>
          </div>
        </div>
        {statsQuery.error && <ErrorState title="Prediction statistics unavailable" description={statsQuery.error} />}
        {(!statsQuery.stats || statsQuery.stats.date_range !== range) && !statsQuery.error && <LoadingState label="Loading saved prediction statistics" />}
        {statsQuery.stats?.date_range === range && <>
          {statsQuery.stats.total_predictions === 0 && <div className="first-use-panel"><div><strong>No saved assessments in the selected range</strong><p>Run an individual assessment or submit a CSV batch. History appears here only when saving is explicitly selected.</p></div><div><Link className="button button-primary" to="/workspace/assessments/new">New Assessment <ArrowRight size={15} /></Link><Link className="button button-secondary" to="/workspace/assessments/batch">Batch Assessment</Link></div></div>}
          <section aria-label="Saved prediction statistics" className="metric-grid stats-metric-grid">
            <MetricCard label="Total Predictions" value={statsQuery.stats.total_predictions.toLocaleString()} context="Saved records in selected period" icon={<Database size={16} />} />
            <MetricCard label="Serious Delinquency Predicted" value={statsQuery.stats.serious_delinquency_predicted.toLocaleString()} context="Predicted class 1 · saved records" icon={<ShieldAlert size={16} />} />
            <MetricCard label="Not Predicted" value={statsQuery.stats.not_predicted.toLocaleString()} context="Predicted class 0 · saved records" icon={<ShieldCheck size={16} />} />
            <MetricCard label="Positive Prediction Rate" value={percent(statsQuery.stats.positive_prediction_rate)} context="Class 1 among saved predictions" icon={<TrendingUp size={16} />} />
          </section>
          <div className="stats-updated">{statsQuery.stats.total_predictions === 0 ? 'No saved records in this period.' : `Updated ${statsQuery.updatedAt ? new Date(statsQuery.updatedAt).toLocaleTimeString() : 'just now'} · refreshes every 30 seconds while this page is open.`}</div>
          <section className="content-grid stats-chart-grid" aria-label="Saved prediction charts">
            <Card><CardHeader title="Prediction outcomes" description="Saved records by predicted class." /><OutcomeChart stats={statsQuery.stats} /></Card>
            <Card><CardHeader title="Daily prediction trend" description="Counts by UTC creation date." /><DailyTrendChart stats={statsQuery.stats} /></Card>
            <Card><CardHeader title="Prediction source" description="Single requests and batch records." /><SourceChart stats={statsQuery.stats} /></Card>
            <Card><CardHeader title="Probability distribution" description="Saved model-estimated probability by 10-point band." /><ProbabilityChart stats={statsQuery.stats} /></Card>
          </section>
        </>}
      </Card>

      <section className="content-grid overview-analytics-grid">
        <Card>
          <CardHeader title="Offline model performance" description="Verified held-out evaluation metrics; separate from live prediction activity." action={<Badge tone="teal">Offline evaluation · n={evaluation.sampleSize.toLocaleString()}</Badge>} />
          <PerformanceChart height={210} />
        </Card>
        <Card>
          <CardHeader title="Held-out confusion matrix" description="Actual vs predicted classes from the exported test evaluation." />
          <ConfusionMatrix values={matrix} />
          <div className="card-footnote">Target prevalence is {(evaluation.prevalence * 100).toFixed(2)}%. Review precision and recall together.</div>
        </Card>
      </section>

      <section className="content-grid overview-bottom-grid">
        <Card>
          <CardHeader title="Recent prediction activity" description="Latest real records from saved history." action={<Link className="text-link" to="/history">Open history <ArrowRight size={14} /></Link>} />
          {historyState === 'loading' && <LoadingState label="Loading saved prediction history" />}
          {historyState === 'unavailable' && <ErrorState title="Prediction history unavailable" description="MongoDB is not configured or cannot be reached. Predictions without persistence are still available." />}
          {historyState === 'error' && <ErrorState title="Could not load prediction history" description={historyError} />}
          {historyState === 'ready' && recentItems.length === 0 && <EmptyState icon={Activity} title="No saved predictions yet" description="This history is empty. It will show real records after a prediction is explicitly saved." />}
          {historyState === 'ready' && recentItems.length > 0 && (
            <div className="recent-list">{recentItems.map((item) => (
              <div className="recent-row" key={item.id}>
                <span className={`prediction-class-dot ${item.predicted_class === 1 ? 'prediction-positive' : ''}`} aria-hidden="true" />
                <div className="recent-record"><strong>{predictionPresentation(item.predicted_class).title}</strong><span>{new Date(item.created_at).toLocaleString()} · {item.source} · v{item.model_version}</span></div>
                <strong className="recent-score">{percent(item.estimated_probability)}</strong>
              </div>
            ))}</div>
          )}
        </Card>
        <Card>
          <CardHeader title="Model configuration" description="The saved model used for current assessments." action={<Link className="text-link" to="/workspace/system">System information <ArrowRight size={14} /></Link>} />
          <div className="reference-list overview-reference-list">
            <div><span>Model</span><strong>{platform.modelInfo?.model ?? evaluation.model} · v{platform.modelInfo?.model_version ?? evaluation.version}</strong></div>
            <div><span>Threshold</span><strong className="tabular">{(platform.modelInfo?.threshold ?? evaluation.threshold).toPrecision(17)}</strong></div>
            <div><span>Horizon</span><strong>{platform.modelInfo?.prediction_period ?? evaluation.horizon}</strong></div>
          </div>
          <div className="monitoring-footnote"><ShieldAlert size={14} aria-hidden="true" /> Live outcome monitoring is not available; offline test metrics are shown separately.</div>
        </Card>
      </section>

      {platform.modelInfoError && <IntegrationPending title="Showing verified offline artifact metrics" description="The live model-info request failed. Evaluation cards use the project's exported test metrics and are not live prediction performance." />}
    </div>
  )
}
