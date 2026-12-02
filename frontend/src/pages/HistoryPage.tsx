import { useCallback, useEffect, useState } from 'react'
import { Clock3, Eye, RefreshCw, ShieldCheck, Trash2 } from 'lucide-react'
import { EmptyState, ErrorState, IntegrationPending, LoadingState } from '../components/ui/States'
import { Badge, Card, CardHeader } from '../components/ui/Surface'
import { Button } from '../components/ui/Button'
import { PageHeading } from '../components/ui/PageHeading'
import { api, ApiError, type PredictionHistoryItem } from '../lib/api'
import { notifyPredictionHistoryChanged } from '../lib/historyEvents'

const formatProbability = (value: number) => `${(value * 100).toFixed(2)}%`

export function HistoryPage() {
  const [page, setPage] = useState(1)
  const [predictedClass, setPredictedClass] = useState<'' | '0' | '1'>('')
  const [source, setSource] = useState<'' | 'single' | 'batch'>('')
  const [items, setItems] = useState<PredictionHistoryItem[]>([])
  const [total, setTotal] = useState(0)
  const [totalPages, setTotalPages] = useState(0)
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState<{ title: string; message: string; unavailable: boolean } | null>(null)
  const [refreshIndex, setRefreshIndex] = useState(0)
  const [selected, setSelected] = useState<PredictionHistoryItem | null>(null)
  const [detailLoading, setDetailLoading] = useState(false)
  const [detailError, setDetailError] = useState('')
  const [deletingId, setDeletingId] = useState<string | null>(null)
  const [notice, setNotice] = useState('')

  useEffect(() => {
    let active = true
    api.history({
      page,
      pageSize: 20,
      predictedClass: predictedClass === '' ? undefined : Number(predictedClass) as 0 | 1,
      source: source || undefined,
    }).then((response) => {
      if (!active) return
      setItems(response.items)
      setTotal(response.total)
      setTotalPages(response.total_pages)
      setError(null)
    }).catch((requestError: unknown) => {
      if (!active) return
      const unavailable = requestError instanceof ApiError && requestError.status === 503
      setError({
        title: unavailable ? 'MongoDB history unavailable' : 'Could not load prediction history',
        message: requestError instanceof Error ? requestError.message : 'Prediction history could not be loaded.',
        unavailable,
      })
      setItems([])
      setTotal(0)
      setTotalPages(0)
    }).finally(() => { if (active) setLoading(false) })
    return () => { active = false }
  }, [page, predictedClass, source, refreshIndex])

  const retrieve = useCallback(async (id: string) => {
    setSelected(null)
    setDetailError('')
    setDetailLoading(true)
    try {
      setSelected(await api.getPrediction(id))
    } catch (requestError) {
      setDetailError(requestError instanceof Error ? requestError.message : 'The record could not be retrieved.')
    } finally {
      setDetailLoading(false)
    }
  }, [])

  const remove = async (item: PredictionHistoryItem) => {
    const confirmed = window.confirm(`Delete this prediction record from history?${item.save_input_snapshot ? ' Its opted-in input snapshot will also be deleted.' : ''}`)
    if (!confirmed) return
    setDeletingId(item.id)
    setNotice('')
    setError(null)
    try {
      await api.deletePrediction(item.id)
      notifyPredictionHistoryChanged()
      setNotice('Prediction record deleted.')
      if (selected?.id === item.id) setSelected(null)
      setLoading(true)
      setError(null)
      setRefreshIndex((value) => value + 1)
    } catch (requestError) {
      const unavailable = requestError instanceof ApiError && requestError.status === 503
      setError({ title: unavailable ? 'MongoDB history unavailable' : 'Delete failed', message: requestError instanceof Error ? requestError.message : 'The record could not be deleted.', unavailable })
    } finally {
      setDeletingId(null)
    }
  }

  const changeFilter = (update: () => void) => {
    setLoading(true)
    setError(null)
    update()
    setPage(1)
    setNotice('')
  }
  const changePage = (nextPage: number) => {
    setLoading(true)
    setError(null)
    setPage(nextPage)
  }

  return (
    <div className="page-stack">
        <PageHeading eyebrow="SAVED RECORDS" title="Prediction history" description="Review and manage real prediction records saved in MongoDB." aside={<Button type="button" variant="secondary" onClick={() => { setLoading(true); setError(null); setRefreshIndex((value) => value + 1) }} disabled={loading}><RefreshCw size={14} />Refresh</Button>} />

      <Card>
        <CardHeader title="Saved predictions" description={`${total.toLocaleString()} record${total === 1 ? '' : 's'} match these filters.`} action={<Badge>{total.toLocaleString()} records</Badge>} />
        <div className="history-filters">
          <div className="field"><label htmlFor="filter-class">Predicted class</label><select id="filter-class" value={predictedClass} onChange={(event) => changeFilter(() => setPredictedClass(event.target.value as '' | '0' | '1'))}><option value="">All classes</option><option value="0">No serious delinquency predicted</option><option value="1">Serious delinquency predicted</option></select></div>
          <div className="field"><label htmlFor="filter-source">Prediction source</label><select id="filter-source" value={source} onChange={(event) => changeFilter(() => setSource(event.target.value as '' | 'single' | 'batch'))}><option value="">All sources</option><option value="single">Single assessment</option><option value="batch">Batch assessment</option></select></div>
          <div className="history-filter-note"><ShieldCheck size={15} />Only records returned by the API are shown.</div>
        </div>
        {notice && <div className="success-notice" role="status">{notice}</div>}
        {error && <ErrorState title={error.title} description={error.unavailable ? 'MongoDB is not configured or cannot be reached. Predictions that are not saved remain available.' : error.message} />}
        {loading && <LoadingState label="Loading saved records" />}
        {!loading && !error && items.length === 0 && (
          <EmptyState icon={Clock3} title={total === 0 ? 'No saved predictions yet' : 'No records match these filters'} description={total === 0 ? 'Saved history starts empty. A prediction appears here only after a user opts in to saving it.' : 'Try a different class or source filter.'} />
        )}
        {!loading && !error && items.length > 0 && (
          <div className="table-scroll history-table-scroll">
            <table className="data-table history-table">
              <caption className="sr-only">Actual saved prediction history records. Personal identifiers are not collected.</caption>
              <thead><tr><th scope="col">Created</th><th scope="col">Result</th><th scope="col">Estimated probability</th><th scope="col">Threshold</th><th scope="col">Model</th><th scope="col">Source</th><th scope="col">Input snapshot</th><th scope="col"><span className="sr-only">Actions</span></th></tr></thead>
              <tbody>{items.map((item) => (
                <tr key={item.id}>
                  <td>{new Date(item.created_at).toLocaleString()}</td>
                  <td><Badge tone={item.predicted_class === 1 ? 'amber' : 'teal'}>{item.prediction_label}</Badge></td>
                  <td className="numeric">{formatProbability(item.estimated_probability)}</td>
                  <td className="numeric">{item.decision_threshold.toPrecision(6)}</td>
                  <td>{item.model_name} · {item.model_version}</td>
                  <td>{item.source}</td>
                  <td>{item.save_input_snapshot ? <Badge tone="amber">Opted in</Badge> : <span className="validation-neutral">Not saved</span>}</td>
                  <td><div className="table-actions"><Button variant="ghost" type="button" aria-label={`View record ${item.id}`} onClick={() => void retrieve(item.id)}><Eye size={15} /></Button><Button variant="ghost" type="button" aria-label={`Delete record ${item.id}`} disabled={deletingId === item.id} onClick={() => void remove(item)}><Trash2 size={15} /></Button></div></td>
                </tr>
              ))}</tbody>
            </table>
          </div>
        )}
        {!loading && !error && totalPages > 0 && <div className="pagination-row"><span>Page {page} of {totalPages} · {total.toLocaleString()} records</span><div><Button variant="secondary" type="button" disabled={page <= 1} onClick={() => changePage(page - 1)}>Previous</Button><Button variant="secondary" type="button" disabled={page >= totalPages} onClick={() => changePage(page + 1)}>Next</Button></div></div>}
      </Card>

      {detailLoading && <LoadingState label="Retrieving prediction record" />}
      {detailError && <ErrorState title="Record details unavailable" description={detailError} />}
      {selected && (
        <Card className="record-detail" aria-live="polite">
          <CardHeader title="Prediction record details" description={`Record ${selected.id}`} action={<Badge>{new Date(selected.created_at).toLocaleString()}</Badge>} />
          <div className="detail-grid"><div><span>Result</span><strong>{selected.prediction_label}</strong></div><div><span>Estimated probability</span><strong>{formatProbability(selected.estimated_probability)} · uncalibrated</strong></div><div><span>Threshold</span><strong>{selected.decision_threshold.toPrecision(17)}</strong></div><div><span>Horizon</span><strong>{selected.prediction_period}</strong></div><div><span>Source</span><strong>{selected.source}</strong></div><div><span>Model</span><strong>{selected.model_name} · {selected.model_version}</strong></div></div>
          {selected.input_snapshot && <div className="snapshot-block"><h3>Input snapshot saved with consent</h3><dl>{Object.entries(selected.input_snapshot).map(([key, value]) => <div key={key}><dt>{key}</dt><dd>{value ?? 'Unknown'}</dd></div>)}</dl></div>}
          <p className="table-help">{selected.save_input_snapshot ? 'This record includes the ten inputs that were explicitly opted in.' : 'This record contains prediction metadata only; borrower inputs were not saved.'}</p>
          <div className="historical-explanation-unavailable" role="status"><strong>Individual explanation unavailable</strong><span>Historical SHAP contributions were not saved with this record. {selected.input_snapshot ? 'Saved inputs do not contain the original SHAP response, so this explanation is not reconstructed.' : 'Inputs and SHAP values are absent, so the original individual explanation cannot be reconstructed.'}</span></div>
        </Card>
      )}
      <IntegrationPending title="Snapshot storage remains opt-in" description="Only records returned by the API appear here. Deleting a saved record also removes its opted-in input snapshot." />
    </div>
  )
}
