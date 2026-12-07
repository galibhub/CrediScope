import { useCallback, useEffect, useState, type FormEvent } from 'react'
import { Clock3, Download, Eye, RefreshCw, Search, ShieldCheck, Trash2 } from 'lucide-react'
import { Link } from 'react-router-dom'
import { EmptyState, ErrorState, IntegrationPending, LoadingState } from '../components/ui/States'
import { Badge, Card, CardHeader } from '../components/ui/Surface'
import { Button } from '../components/ui/Button'
import { PageHeading } from '../components/ui/PageHeading'
import {
  api,
  ApiError,
  type BatchRunDetail,
  type BatchRunSummary,
  type PredictionHistoryItem,
  type PredictionHistorySummary,
} from '../lib/api'
import { notifyPredictionHistoryChanged } from '../lib/historyEvents'
import { buildPlainLanguageSummary } from '../lib/explanation'
import { predictionPresentation } from '../lib/predictionPresentation'
import { downloadAssessmentPdf } from '../lib/assessmentReport'

type View = 'all' | 'individual' | 'batch'
const formatProbability = (value: number) => `${(value * 100).toFixed(2)}%`
const toStartOfDay = (value: string) => value ? `${value}T00:00:00.000Z` : undefined
const toEndOfDay = (value: string) => value ? `${value}T23:59:59.999Z` : undefined

function HistoricalShap({ record }: { record: PredictionHistoryItem }) {
  const explanation = record.individual_shap
  if (!record.save_shap_explanation || !explanation) {
    const message = record.input_snapshot
      ? 'An input snapshot was saved, but the original individual SHAP response was not. Historical explanations are not recalculated from saved inputs.'
      : 'Neither an input snapshot nor an individual SHAP explanation was saved, so the original explanation is unavailable.'
    return <div className="historical-explanation-unavailable" role="status"><strong>Individual explanation unavailable</strong><span>{message}</span></div>
  }

  const factors = explanation.all_factors ?? []
  const increasing = factors.filter((factor) => factor.direction === 'increases_default_score')
  const decreasing = factors.filter((factor) => factor.direction === 'decreases_default_score')
  const topFive = [...factors]
    .sort((left, right) => Math.abs(right.shap_value) - Math.abs(left.shap_value))
    .slice(0, 5)
  const signedValue = (value: number) => `${value > 0 ? '+' : ''}${value.toFixed(6)}`
  const plain = record.input_snapshot ? buildPlainLanguageSummary(factors, record.input_snapshot) : null

  if (!factors.length) {
    return <div className="historical-explanation-unavailable" role="status"><strong>No historical SHAP factors available</strong><span>The saved explanation contains no individual feature contributions. No global explanation is substituted.</span></div>
  }

  return <section className="historical-shap">
    <h3>Why did the model make this prediction?</h3>
    <p>{plain?.text ?? 'The original input snapshot was not retained, so feature values cannot be safely restated here.'} Saved SHAP values are on the raw model-output (log-odds) scale, not probability changes or causes.</p>
    <div className="historical-shap-groups">
      <section><h4>Factors increasing the score</h4>{increasing.length
      ? <ul>{increasing.slice(0, 3).map((factor) => <li key={factor.feature}><span>{factor.feature_label}</span><strong>Pushes score higher</strong></li>)}</ul>
        : <p>No score-increasing contributions were saved.</p>}</section>
      <section><h4>Factors decreasing the score</h4>{decreasing.length
      ? <ul>{decreasing.slice(0, 3).map((factor) => <li key={factor.feature}><span>{factor.feature_label}</span><strong>Pushes score lower</strong></li>)}</ul>
        : <p>No score-decreasing contributions were saved.</p>}</section>
    </div>
    <h4>Top five contributing features</h4>
    <ol className="historical-shap-top">{topFive.map((factor) => <li key={factor.feature}>
      <span>{factor.feature_label}</span>
      <Badge tone={factor.shap_value > 0 ? 'amber' : 'teal'}>{factor.shap_value > 0 ? 'Increases score' : factor.shap_value < 0 ? 'Decreases score' : 'No material change'}</Badge>
      <strong>{signedValue(factor.shap_value)} · raw log-odds</strong>
    </li>)}</ol>
    <p className="table-help">{explanation.correlation_note}</p>
  </section>
}

export function HistoryPage() {
  const [view, setView] = useState<View>('all')
  const [page, setPage] = useState(1)
  const [predictedClass, setPredictedClass] = useState<'' | '0' | '1'>('')
  const [items, setItems] = useState<PredictionHistorySummary[]>([])
  const [batches, setBatches] = useState<BatchRunSummary[]>([])
  const [batchDetail, setBatchDetail] = useState<BatchRunDetail | null>(null)
  const [expandedBatchId, setExpandedBatchId] = useState<string | null>(null)
  const [total, setTotal] = useState(0)
  const [totalPages, setTotalPages] = useState(0)
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState<{ title: string; message: string; unavailable: boolean } | null>(null)
  const [refreshIndex, setRefreshIndex] = useState(0)
  const [searchText, setSearchText] = useState('')
  const [search, setSearch] = useState('')
  const [dateFrom, setDateFrom] = useState('')
  const [dateTo, setDateTo] = useState('')
  const [appliedDateFrom, setAppliedDateFrom] = useState('')
  const [appliedDateTo, setAppliedDateTo] = useState('')
  const [selected, setSelected] = useState<PredictionHistoryItem | null>(null)
  const [detailLoading, setDetailLoading] = useState(false)
  const [detailError, setDetailError] = useState('')
  const [batchDetailLoading, setBatchDetailLoading] = useState(false)
  const [batchDetailError, setBatchDetailError] = useState('')
  const [deletingId, setDeletingId] = useState<string | null>(null)
  const [notice, setNotice] = useState('')
  const [reportPending, setReportPending] = useState(false)
  const [reportError, setReportError] = useState('')

  useEffect(() => {
    let active = true
    const createdFrom = toStartOfDay(appliedDateFrom)
    const createdTo = toEndOfDay(appliedDateTo)
    const load = view === 'batch'
      ? api.batchHistory({ page, pageSize: 20, search, createdFrom, createdTo })
      : api.history({
        page,
        pageSize: 20,
        predictedClass: predictedClass === '' ? undefined : Number(predictedClass) as 0 | 1,
        source: view === 'individual' ? 'single' : undefined,
        search,
        createdFrom,
        createdTo,
      })

    load.then((response) => {
      if (!active) return
      setTotal(response.total)
      setTotalPages(response.total_pages)
      if (view === 'batch') {
        setBatches(response.items as BatchRunSummary[])
        setItems([])
      } else {
        setItems(response.items as PredictionHistorySummary[])
        setBatches([])
      }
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
      setBatches([])
      setTotal(0)
      setTotalPages(0)
    }).finally(() => { if (active) setLoading(false) })
    return () => { active = false }
  }, [view, page, predictedClass, search, appliedDateFrom, appliedDateTo, refreshIndex])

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

  const openBatch = async (batchId: string) => {
    if (expandedBatchId === batchId) {
      setExpandedBatchId(null)
      setBatchDetail(null)
      return
    }
    setExpandedBatchId(batchId)
    setBatchDetail(null)
    setBatchDetailError('')
    setBatchDetailLoading(true)
    try {
      setBatchDetail(await api.getBatch(batchId))
    } catch (requestError) {
      setBatchDetailError(requestError instanceof Error ? requestError.message : 'Batch details could not be retrieved.')
    } finally {
      setBatchDetailLoading(false)
    }
  }

  const refresh = () => {
    setLoading(true)
    setError(null)
    setBatchDetail(null)
    setExpandedBatchId(null)
    setRefreshIndex((value) => value + 1)
  }

  const remove = async (item: PredictionHistorySummary) => {
    const confirmed = window.confirm(`Delete prediction record ${item.id} from history?${item.save_input_snapshot ? ' Its opted-in input snapshot will also be deleted.' : ''}${item.save_shap_explanation ? ' Its opted-in SHAP explanation will also be deleted.' : ''}`)
    if (!confirmed) return
    setDeletingId(item.id)
    setNotice('')
    setError(null)
    try {
      await api.deletePrediction(item.id)
      notifyPredictionHistoryChanged()
      setNotice('Prediction record deleted.')
      if (selected?.id === item.id) setSelected(null)
      refresh()
    } catch (requestError) {
      const unavailable = requestError instanceof ApiError && requestError.status === 503
      setError({ title: unavailable ? 'MongoDB history unavailable' : 'Delete failed', message: requestError instanceof Error ? requestError.message : 'The record could not be deleted.', unavailable })
    } finally {
      setDeletingId(null)
    }
  }

  const removeBatch = async (batch: BatchRunSummary) => {
    const confirmed = window.confirm(`Delete batch ${batch.batch_id} and all ${batch.valid_predictions} saved individual prediction records?`)
    if (!confirmed) return
    setDeletingId(batch.batch_id)
    setNotice('')
    setError(null)
    try {
      const result = await api.deleteBatch(batch.batch_id)
      notifyPredictionHistoryChanged()
      setNotice(`Batch and ${result.deleted_predictions} individual prediction record${result.deleted_predictions === 1 ? '' : 's'} deleted.`)
      if (expandedBatchId === batch.batch_id) {
        setExpandedBatchId(null)
        setBatchDetail(null)
      }
      refresh()
    } catch (requestError) {
      const unavailable = requestError instanceof ApiError && requestError.status === 503
      setError({ title: unavailable ? 'MongoDB history unavailable' : 'Delete failed', message: requestError instanceof Error ? requestError.message : 'The batch could not be deleted.', unavailable })
    } finally {
      setDeletingId(null)
    }
  }

  const changeView = (nextView: View) => {
    setView(nextView)
    setPage(1)
    setLoading(true)
    setError(null)
    setNotice('')
  }
  const applyFilters = (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault()
    setSearch(searchText.trim())
    setAppliedDateFrom(dateFrom)
    setAppliedDateTo(dateTo)
    setPage(1)
    setLoading(true)
    setError(null)
  }
  const changePage = (nextPage: number) => {
    setPage(nextPage)
    setLoading(true)
    setError(null)
  }
  const formatRowName = (item: PredictionHistorySummary) =>
    item.original_row_number !== null ? `CSV row ${item.original_row_number}` : `Prediction ${item.id}`

  const exportSelectedReport = async () => {
    if (!selected) return
    setReportPending(true)
    setReportError('')
    try {
      await downloadAssessmentPdf({
        input: selected.input_snapshot,
        prediction: {
          prediction: selected.predicted_class,
          prediction_label: selected.prediction_label,
          estimated_probability: selected.estimated_probability,
          decision_threshold: selected.decision_threshold,
          prediction_period: selected.prediction_period,
          calibration_status: selected.calibration_status,
          model_version: selected.model_version,
        },
        explanation: selected.individual_shap,
        reference: selected.id,
        resultReceivedAt: new Date(selected.created_at),
      })
    } catch (downloadError) {
      setReportError(downloadError instanceof Error ? downloadError.message : 'The assessment report could not be generated.')
    } finally {
      setReportPending(false)
    }
  }
  const activeFilters = [
    search ? `Search: ${search}` : null,
    predictedClass === '1' ? 'Predicted: Serious Delinquency' : predictedClass === '0' ? 'Predicted: No Serious Delinquency' : null,
    appliedDateFrom ? `From ${appliedDateFrom}` : null,
    appliedDateTo ? `To ${appliedDateTo}` : null,
  ].filter((value): value is string => value !== null)

  return (
    <div className="page-stack">
      <PageHeading eyebrow="SAVED RECORDS" title="Prediction history" description="Review real individual predictions and grouped batch assessments saved in MongoDB." aside={<Button type="button" variant="secondary" onClick={refresh} disabled={loading}><RefreshCw size={14} />Refresh</Button>} />

      <Card>
        <div className="history-view-tabs" role="group" aria-label="Prediction history views">
          {([
            ['all', 'All predictions'],
            ['individual', 'Individual assessments'],
            ['batch', 'Batch assessments'],
          ] as const).map(([value, label]) => <Button key={value} type="button" variant={view === value ? 'primary' : 'secondary'} aria-pressed={view === value} onClick={() => changeView(value)}>{label}</Button>)}
        </div>
        <form className="history-filters history-filters-expanded" onSubmit={applyFilters}>
          <div className="field"><label htmlFor="history-search">Search record or batch ID</label><input id="history-search" type="search" value={searchText} onChange={(event) => setSearchText(event.target.value)} placeholder="Enter an ID or part of an ID" /></div>
          {view !== 'batch' && <div className="field"><label htmlFor="filter-class">Predicted class</label><select id="filter-class" value={predictedClass} onChange={(event) => { setPredictedClass(event.target.value as '' | '0' | '1'); setPage(1); setLoading(true) }}><option value="">All predictions</option><option value="0">Predicted: No Serious Delinquency</option><option value="1">Predicted: Serious Delinquency</option></select></div>}
          <div className="field"><label htmlFor="filter-date-from">From date</label><input id="filter-date-from" type="date" value={dateFrom} onChange={(event) => setDateFrom(event.target.value)} /></div>
          <div className="field"><label htmlFor="filter-date-to">To date</label><input id="filter-date-to" type="date" value={dateTo} onChange={(event) => setDateTo(event.target.value)} /></div>
          <Button type="submit"><Search size={14} />Apply filters</Button>
          <div className="history-filter-note"><ShieldCheck size={15} />Only actual API records are shown.</div>
        </form>
        {activeFilters.length > 0 && <div className="history-active-filters" aria-label="Active filters">{activeFilters.map((filter) => <Badge key={filter}>{filter}</Badge>)}</div>}

        <CardHeader title={view === 'batch' ? 'Batch assessment runs' : view === 'individual' ? 'Individual assessments' : 'All individual predictions'} description={`${total.toLocaleString()} ${view === 'batch' ? 'batch' : 'prediction'} record${total === 1 ? '' : 's'} match these filters.`} action={<Badge>{total.toLocaleString()} records</Badge>} />
        {notice && <div className="success-notice" role="status">{notice}</div>}
        {error && <ErrorState title={error.title} description={error.unavailable ? 'MongoDB is not configured or cannot be reached. Predictions that are not saved remain available.' : error.message} />}
        {loading && <LoadingState label="Loading saved records" />}
        {!loading && !error && total === 0 && (
          <EmptyState
            icon={Clock3}
            title={search || predictedClass !== '' || appliedDateFrom || appliedDateTo
              ? 'No records match these filters'
              : view === 'batch' ? 'No batch assessments yet' : 'No saved predictions yet'}
            description={search || predictedClass !== '' || appliedDateFrom || appliedDateTo
              ? 'Try a different search, class, or date range.'
              : 'Saved history starts empty. A record appears here only after a user opts in to saving it.'}
          />
        )}

        {!loading && !error && view !== 'batch' && items.length > 0 && <>
          <div className="table-scroll history-table-scroll" role="region" aria-label="Prediction history table. Scroll horizontally to view all columns." tabIndex={0}>
            <table className="data-table history-table">
              <caption className="sr-only">Actual saved individual prediction history, including records from batch assessments.</caption>
              <thead><tr><th scope="col">Created</th><th scope="col">Result</th><th scope="col">Estimated probability</th><th scope="col">Threshold</th><th scope="col">Model</th><th scope="col">Source / CSV row</th><th scope="col">Saved data</th><th scope="col"><span className="sr-only">Actions</span></th></tr></thead>
              <tbody>{items.map((item) => (
                <tr key={item.id}>
                  <td>{new Date(item.created_at).toLocaleString()}</td>
                  <td><Badge tone={item.predicted_class === 1 ? 'amber' : 'teal'}>{predictionPresentation(item.predicted_class).title}</Badge></td>
                  <td className="numeric">{formatProbability(item.estimated_probability)}</td>
                  <td className="numeric">{item.decision_threshold.toPrecision(6)}</td>
                  <td>{item.model_name} · {item.model_version}</td>
                  <td>{item.source === 'batch' ? `Batch · ${formatRowName(item)}` : 'Individual assessment'}</td>
                  <td><span className="history-consent-flags">{item.save_input_snapshot && <Badge tone="amber">Inputs</Badge>}{item.save_shap_explanation && <Badge tone="teal">SHAP</Badge>}{!item.save_input_snapshot && !item.save_shap_explanation && <span className="validation-neutral">Metadata only</span>}</span></td>
                  <td><div className="table-actions"><Button variant="ghost" type="button" aria-label={`View record ${item.id}`} onClick={() => void retrieve(item.id)}><Eye size={15} /></Button><Button variant="ghost" type="button" aria-label={`Delete record ${item.id}`} disabled={deletingId === item.id} onClick={() => void remove(item)}><Trash2 size={15} /></Button></div></td>
                </tr>
              ))}</tbody>
            </table>
          </div>
        </>}

        {!loading && !error && view === 'batch' && batches.length > 0 && <>
          <div className="table-scroll history-table-scroll" role="region" aria-label="Batch history table. Scroll horizontally to view all columns." tabIndex={0}>
            <table className="data-table history-table batch-history-table">
              <caption className="sr-only">Saved batch execution summaries and individual result counts.</caption>
              <thead><tr><th scope="col">Created</th><th scope="col">Batch ID</th><th scope="col">Rows submitted</th><th scope="col">Valid / invalid</th><th scope="col">Class 0 / class 1</th><th scope="col">Model</th><th scope="col"><span className="sr-only">Actions</span></th></tr></thead>
              <tbody>{batches.map((batch) => <tr key={batch.batch_id}>
                <td>{new Date(batch.created_at).toLocaleString()}</td>
                <td><code>{batch.batch_id}</code></td>
                <td className="numeric">{batch.total_rows_submitted}</td>
                <td className="numeric">{batch.valid_predictions} / {batch.invalid_rows}</td>
                <td className="numeric">{batch.class_0_count} / {batch.class_1_count}</td>
                <td>{batch.model_name} · {batch.model_version}</td>
                <td><div className="table-actions"><Button variant="ghost" type="button" aria-label={`View batch ${batch.batch_id}`} aria-expanded={expandedBatchId === batch.batch_id} onClick={() => void openBatch(batch.batch_id)}><Eye size={15} /></Button><Button variant="ghost" type="button" aria-label={`Delete batch ${batch.batch_id}`} disabled={deletingId === batch.batch_id} onClick={() => void removeBatch(batch)}><Trash2 size={15} /></Button></div></td>
              </tr>)}</tbody>
            </table>
          </div>
          {batchDetailLoading && <LoadingState label="Loading individual batch predictions" />}
          {batchDetailError && <ErrorState title="Batch details unavailable" description={batchDetailError} />}
          {batchDetail && expandedBatchId === batchDetail.batch_id && <section className="batch-children">
            <h3>Individual predictions in this batch</h3>
            <p>{batchDetail.valid_predictions} saved result{batchDetail.valid_predictions === 1 ? '' : 's'} · {batchDetail.invalid_rows} invalid CSV row{batchDetail.invalid_rows === 1 ? '' : 's'} excluded from prediction.</p>
            {batchDetail.predictions.length === 0 ? <EmptyState title="No individual records remain" description="This batch summary remains after its individual prediction records were deleted." /> : <div className="table-scroll" role="region" aria-label="Predictions in this batch table. Scroll horizontally to view all columns." tabIndex={0}>
              <table className="data-table">
                <caption className="sr-only">Individual saved predictions associated with this batch.</caption>
                <thead><tr><th scope="col">CSV row</th><th scope="col">Result</th><th scope="col">Estimated probability</th><th scope="col">Threshold</th><th scope="col">Saved data</th><th scope="col">Details</th></tr></thead>
                <tbody>{batchDetail.predictions.map((item) => <tr key={item.id}>
                  <th scope="row">{item.original_row_number ?? 'Not recorded'}</th>
                  <td><Badge tone={item.predicted_class === 1 ? 'amber' : 'teal'}>{predictionPresentation(item.predicted_class).title}</Badge></td>
                  <td className="numeric">{formatProbability(item.estimated_probability)}</td>
                  <td className="numeric">{item.decision_threshold.toPrecision(6)}</td>
                  <td>{item.save_input_snapshot ? 'Input snapshot' : 'Metadata'}{item.save_shap_explanation ? ' + SHAP' : ''}</td>
                  <td><Button type="button" variant="secondary" onClick={() => void retrieve(item.id)} aria-label={`View assessment ${item.id} from CSV row ${item.original_row_number ?? 'unknown'}`}>Open details <Eye size={14} /></Button></td>
                </tr>)}</tbody>
              </table>
            </div>}
          </section>}
        </>}

        {!loading && !error && totalPages > 0 && <div className="pagination-row"><span>Page {page} of {totalPages} · {total.toLocaleString()} records</span><div><Button variant="secondary" type="button" disabled={page <= 1} onClick={() => changePage(page - 1)}>Previous</Button><Button variant="secondary" type="button" disabled={page >= totalPages} onClick={() => changePage(page + 1)}>Next</Button></div></div>}
      </Card>

      {detailLoading && <LoadingState label="Retrieving prediction record" />}
      {detailError && <ErrorState title="Record details unavailable" description={detailError} />}
      {selected && (
        <Card className="record-detail" aria-live="polite">
          <CardHeader title="Prediction record details" description={`Record ${selected.id}${selected.batch_id ? ` · Batch ${selected.batch_id} · CSV row ${selected.original_row_number ?? 'not recorded'}` : ''}`} action={<div className="prediction-result-actions"><Button type="button" variant="secondary" disabled={reportPending} onClick={() => void exportSelectedReport()}><Download size={14} />{reportPending ? 'Preparing PDF…' : 'Download PDF'}</Button><Badge>{new Date(selected.created_at).toLocaleString()}</Badge></div>} />
          {reportError && <ErrorState title="PDF report unavailable" description={reportError} />}
          <div className="detail-grid">
          <div><span>Prediction</span><strong>{predictionPresentation(selected.predicted_class).title}</strong><p>{predictionPresentation(selected.predicted_class).description}</p></div>
            <div><span>Model score (uncalibrated)</span><strong>{formatProbability(selected.estimated_probability)}</strong></div>
            <div><span>Classification threshold</span><strong>{selected.decision_threshold.toPrecision(17)}</strong></div>
            <div><span>Assessment date and time</span><strong>{new Date(selected.created_at).toLocaleString()}</strong></div>
            <div><span>Prediction horizon</span><strong>{selected.prediction_period}</strong></div>
            <div><span>Model</span><strong>{selected.model_name} · {selected.model_version}</strong></div>
          </div>
          <section className="historical-interpretation">
            <h3>Interpretation</h3>
            <p>The model selected this class because the score {selected.estimated_probability >= selected.decision_threshold ? 'met or exceeded' : 'was below'} the configured threshold. Probability output is uncalibrated and does not guarantee a future outcome.</p>
          </section>
          {selected.input_snapshot && <div className="snapshot-block"><h3>Input snapshot saved with consent</h3><dl>{Object.entries(selected.input_snapshot).map(([key, value]) => <div key={key}><dt>{key}</dt><dd>{value ?? 'Unknown'}</dd></div>)}</dl></div>}
          <p className="table-help">{selected.save_input_snapshot ? 'This record includes the ten inputs that were explicitly opted in.' : 'This record contains prediction metadata only; borrower inputs were not saved.'}</p>
          <HistoricalShap record={selected} />
          <p className="global-vs-individual-note"><strong>Individual vs global explanation</strong><span>This detail uses only SHAP values saved for this prediction. <Link to="/insights">Global SHAP insights</Link> summarize an evaluation sample and are not a substitute for this historical explanation.</span></p>
          <div className="detail-actions"><Button type="button" variant="secondary" disabled={deletingId === selected.id} onClick={() => void remove(selected)}><Trash2 size={14} />Delete prediction record</Button></div>
        </Card>
      )}
      <IntegrationPending title="Each consent is optional" description="History metadata, input snapshots, and individual SHAP explanations are saved only with their respective explicit consent. Historical SHAP is never recomputed from a saved input snapshot." />
    </div>
  )
}
