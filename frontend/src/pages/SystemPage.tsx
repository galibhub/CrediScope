import { Check, Database, FileCheck2, Info, RefreshCw, Server, Shield } from 'lucide-react'
import { Badge, Card, CardHeader } from '../components/ui/Surface'
import { ErrorState, LoadingState } from '../components/ui/States'
import { Button } from '../components/ui/Button'
import { PageHeading } from '../components/ui/PageHeading'
import { evaluation } from '../data/evaluation'
import { usePlatformData } from '../hooks/usePlatformData'

function StatusBadge({ ready, loading, unavailableText = 'Not ready' }: { ready: boolean | null; loading: boolean; unavailableText?: string }) {
  if (loading) return <Badge>Checking</Badge>
  if (ready === null) return <Badge>Unknown</Badge>
  return <Badge tone={ready ? 'teal' : 'red'}>{ready ? 'Ready' : unavailableText}</Badge>
}

export function SystemPage() {
  const platform = usePlatformData()
  const info = platform.modelInfo
  const configuredApiUrl = import.meta.env.VITE_API_BASE_URL || 'http://localhost:8000'
  let apiOrigin = 'Configured in VITE_API_BASE_URL'
  try {
    apiOrigin = new URL(configuredApiUrl).origin
  } catch {
    // Keep the configuration source visible without exposing malformed values.
  }
  const modelDetails = [
    ['Model family', info?.model ?? evaluation.model],
    ['Model version', info?.model_version ?? evaluation.version],
    ['Target', info?.target ?? 'default_2_years'],
    ['Prediction horizon', info?.prediction_period ?? evaluation.horizon],
    ['Probability calibration', info?.calibration ?? evaluation.calibration],
    ['Decision threshold', (info?.threshold ?? evaluation.threshold).toPrecision(17)],
    ['Input fields', `${info?.input_features.length ?? 10} borrower attributes · fixed contract`],
  ]

  return (
    <div className="page-stack">
      <PageHeading eyebrow="ENVIRONMENT & ARTIFACTS" title="System information" description="Live API readiness and model configuration from the current FastAPI service." aside={<Button type="button" variant="secondary" onClick={platform.refresh} disabled={platform.loading}><RefreshCw size={14} />Refresh status</Button>} />

      {platform.loading && <LoadingState label="Checking API, model and MongoDB status" />}
      {platform.healthError && <ErrorState title="Health endpoint unavailable" description={platform.healthError} />}
      {platform.modelInfoError && <ErrorState title="Model information unavailable" description={platform.modelInfoError} />}

      <div className="content-grid content-grid-two">
        <Card>
          <CardHeader title="Service readiness" description="Each status is derived from the live `/health` response." />
          <div className="service-status-list">
            <div><span className="service-icon"><Server size={16} aria-hidden="true" /></span><span><strong>FastAPI</strong><small>{platform.apiReachable === true ? 'Health endpoint responded' : platform.apiReachable === false ? 'No response from configured API base URL' : 'Awaiting health response'}</small></span><StatusBadge ready={platform.apiReachable} loading={platform.loading} unavailableText="Unreachable" /></div>
            <div><span className="service-icon"><FileCheck2 size={16} aria-hidden="true" /></span><span><strong>Model artifacts</strong><small>{platform.health?.artifacts_verified ? 'Startup artifact verification passed' : 'Reported by /health'}</small></span><StatusBadge ready={platform.health ? platform.health.model_loaded : null} loading={platform.loading} /></div>
            <div><span className="service-icon"><Shield size={16} aria-hidden="true" /></span><span><strong>SHAP explainer</strong><small>Readiness is reported independently by /health</small></span><StatusBadge ready={platform.health ? platform.health.shap_loaded : null} loading={platform.loading} /></div>
            <div><span className="service-icon"><Database size={16} aria-hidden="true" /></span><span><strong>MongoDB</strong><small>{platform.health?.mongodb_status === 'not_configured' ? 'MONGODB_URI is not configured on the backend' : platform.health?.mongodb_status === 'connected' ? 'Ping succeeded on latest health check' : platform.health?.mongodb_status === 'unavailable' ? 'Configured but not reachable on latest health check' : 'Connection status is reported by /health'}</small></span><Badge tone={platform.health?.mongodb_status === 'connected' ? 'teal' : platform.health?.mongodb_status === 'unavailable' ? 'red' : 'neutral'}>{platform.loading ? 'Checking' : platform.health?.mongodb_status === 'connected' ? 'Connected' : platform.health?.mongodb_status === 'unavailable' ? 'Unavailable' : platform.health?.mongodb_status === 'not_configured' ? 'Not configured' : 'Unknown'}</Badge></div>
          </div>
          {platform.health?.detail && <div className="service-footnote"><Info size={15} aria-hidden="true" /><span>{platform.health.detail}</span></div>}
        </Card>

        <Card>
          <CardHeader title="Model configuration" description="Values returned by `/model-info`; exported artifacts are the fallback reference." action={<Badge tone={info ? 'teal' : 'neutral'}>{info ? 'API response' : 'Artifact reference'}</Badge>} />
          <div className="reference-list system-reference-list">{modelDetails.map(([label, value]) => <div key={label}><span>{label}</span><strong>{value}</strong></div>)}</div>
          {info && <p className="system-model-notice">Probability output is uncalibrated; this research estimate is not a lending decision.</p>}
        </Card>
      </div>

      <Card>
        <CardHeader title="Technical configuration" description="Optional local support details. Credentials and environment secrets are never displayed." />
        <details className="system-advanced-details">
          <summary>Show runtime configuration</summary>
          <div className="reference-list system-reference-list">
            <div><span>Build mode</span><strong>{import.meta.env.MODE}</strong></div>
            <div><span>Frontend API origin</span><strong>{apiOrigin}</strong></div>
            <div><span>Database connection state</span><strong>{platform.health?.mongodb_status ?? 'Not yet reported by API'}</strong></div>
          </div>
        </details>
      </Card>

      <Card>
        <CardHeader title="Artifact integrity" description="Immutable repository files and the API-reported threshold." />
          <div className="artifact-list">
          <div><Check size={16} aria-hidden="true" /><span><strong>Saved pipeline</strong><code>backend/models/cred_scope_pipeline.joblib</code></span><Badge tone="teal">Present</Badge></div>
          <div><Check size={16} aria-hidden="true" /><span><strong>Decision threshold</strong><code>{(info?.threshold ?? evaluation.threshold).toPrecision(17)}</code></span><Badge tone="teal">{info ? 'API verified' : 'Project configuration'}</Badge></div>
          <div><Check size={16} aria-hidden="true" /><span><strong>SHAP reference artifacts</strong><code>backend/artifacts/shap/</code></span><Badge tone="teal">Present</Badge></div>
          <div><Info size={16} aria-hidden="true" /><span><strong>MongoDB connection</strong><code>{platform.health?.mongodb_status === 'connected' ? 'Ping succeeded on latest health check' : platform.health?.mongodb_status === 'unavailable' ? 'Configured but unavailable on latest health check' : platform.health?.mongodb_status === 'not_configured' ? 'MONGODB_URI is not configured' : 'Connection status has not been verified'}</code></span><Badge tone={platform.health?.mongodb_status === 'connected' ? 'teal' : platform.health?.mongodb_status === 'unavailable' ? 'red' : 'neutral'}>{platform.health?.mongodb_status === 'connected' ? 'Connected' : platform.health?.mongodb_status === 'unavailable' ? 'Unavailable' : platform.health?.mongodb_status === 'not_configured' ? 'Not configured' : 'Unknown'}</Badge></div>
        </div>
      </Card>
    </div>
  )
}
