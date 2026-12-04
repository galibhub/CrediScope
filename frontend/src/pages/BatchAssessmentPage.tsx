import { useRef, useState } from 'react'
import { AlertCircle, CheckCircle2, Columns3, Download, FileSpreadsheet, Info, Upload } from 'lucide-react'
import { Card, CardHeader, Badge } from '../components/ui/Surface'
import { EmptyState, ErrorState, IntegrationPending, LoadingState } from '../components/ui/States'
import { Button } from '../components/ui/Button'
import { PageHeading } from '../components/ui/PageHeading'
import { api, type PredictionResponse } from '../lib/api'
import { notifyPredictionHistoryChanged } from '../lib/historyEvents'
import { buildRejectedRowsCsv, buildResultsCsv, csvSample, csvTemplate, MAX_BATCH_ROWS, MAX_CSV_BYTES, parseBatchCsv, type CsvPredictionRow, type ParsedBatchCsv } from '../lib/csv'
import { predictionPresentation } from '../lib/predictionPresentation'

const columns = [
  'credit_usage', 'age', 'late_30_59_count', 'debt_burden', 'monthly_income',
  'active_credit_accounts', 'late_90_plus_count', 'property_loans',
  'late_60_89_count', 'dependents',
]
const requiredColumns = new Set(['credit_usage', 'debt_burden', 'active_credit_accounts', 'property_loans'])

type CompletedRow = { row: CsvPredictionRow; prediction: PredictionResponse }

function downloadText(filename: string, content: string) {
  const url = URL.createObjectURL(new Blob([content], { type: 'text/csv;charset=utf-8' }))
  const anchor = document.createElement('a')
  anchor.href = url
  anchor.download = filename
  document.body.append(anchor)
  anchor.click()
  anchor.remove()
  URL.revokeObjectURL(url)
}

export function BatchAssessmentPage() {
  const fileRef = useRef<HTMLInputElement>(null)
  const [parsed, setParsed] = useState<ParsedBatchCsv | null>(null)
  const [fileName, setFileName] = useState('')
  const [uploadError, setUploadError] = useState('')
  const [completed, setCompleted] = useState<CompletedRow[]>([])
  const [pending, setPending] = useState(false)
  const [requestError, setRequestError] = useState('')
  const [saveHistory, setSaveHistory] = useState(false)
  const [saveSnapshots, setSaveSnapshots] = useState(false)
  const [saveShap, setSaveShap] = useState(false)
  const [success, setSuccess] = useState('')

  const validRows = parsed?.rows.filter((row) => row.input && Object.keys(row.errors).length === 0) ?? []
  const invalidRows = parsed?.rows.filter((row) => !row.input || Object.keys(row.errors).length > 0) ?? []
  const rejectedCount = parsed?.errors.length ? parsed.rows.length : invalidRows.length
  const savedDataLabels = [
    completed.some(({ prediction }) => prediction.input_snapshot_saved) ? 'input snapshots' : null,
    completed.some(({ prediction }) => prediction.shap_explanation_saved) ? 'individual SHAP explanations' : null,
  ].filter((label): label is string => label !== null)

  const readFile = async (file?: File) => {
    setParsed(null)
    setCompleted([])
    setSuccess('')
    setRequestError('')
    setUploadError('')
    setFileName('')
    if (!file) return
    if (!file.name.toLowerCase().endsWith('.csv')) {
      setUploadError('Choose a .csv file.')
      return
    }
    if (file.size > MAX_CSV_BYTES) {
      setUploadError('CSV files must be 2 MB or smaller.')
      return
    }
    if (file.size === 0) {
      setUploadError('The selected CSV file is empty.')
      return
    }
    try {
      const result = parseBatchCsv(await file.text())
      setParsed(result)
      setFileName(file.name)
    } catch {
      setUploadError('The selected CSV file could not be read.')
    }
  }

  const runBatch = async () => {
    if (!parsed || parsed.errors.length || validRows.length === 0) return
    setPending(true)
    setRequestError('')
    setSuccess('')
    setCompleted([])
    try {
      const response = await api.predictBatch(validRows.map((row) => row.input!), {
        persist: saveHistory,
        saveInputSnapshot: saveHistory && saveSnapshots,
        saveShapExplanation: saveHistory && saveShap,
        originalRowNumbers: validRows.map((row) => row.rowNumber),
        submittedRows: parsed.rows.length,
        invalidRows: invalidRows.length,
      })
      if (response.results.length !== validRows.length) throw new Error('The API result count did not match the submitted valid rows.')
      const nextCompleted = validRows.map((row, index) => ({ row, prediction: response.results[index] }))
      setCompleted(nextCompleted)
      if (response.results.some((result) => result.persisted)) notifyPredictionHistoryChanged()
      setSuccess(`${response.total_customers} prediction${response.total_customers === 1 ? '' : 's'} completed from ${fileName}.`)
    } catch (error) {
      setRequestError(error instanceof Error ? error.message : 'Batch prediction could not be completed.')
    } finally {
      setPending(false)
    }
  }

  const downloadResults = () => {
    if (!completed.length) return
    downloadText('crediscope-batch-results.csv', buildResultsCsv(completed.map(({ row, prediction }) => ({
      rowNumber: row.rowNumber,
      input: row.input!,
      prediction,
    }))))
  }

  const downloadTemplate = () => downloadText('crediscope-batch-template.csv', csvTemplate)
  const downloadSample = () => downloadText('crediscope-synthetic-sample.csv', csvSample)
  const resultByRow = new Map(completed.map((item) => [item.row.rowNumber, item.prediction]))
  const batchStage = completed.length > 0 ? 3 : parsed ? 2 : 1

  return (
    <div className="page-stack">
      <PageHeading eyebrow="FILE WORKFLOW" title="Batch assessment" description="Upload a CSV to validate and assess up to 500 records with the saved model." aside={<Badge tone="teal">Batch service</Badge>} />

      <ol className="batch-workflow-steps" aria-label="Batch assessment progress">
        {[['Select file', 'Choose a CSV'], ['Validate rows', 'Review input quality'], ['Review results', 'Download actual output']].map(([label, detail], index) => <li key={label} className={batchStage >= index + 1 ? 'batch-step-active' : ''} aria-current={batchStage === index + 1 ? 'step' : undefined}><span>{batchStage > index + 1 ? '✓' : `0${index + 1}`}</span><div><strong>{label}</strong><small>{detail}</small></div></li>)}
      </ol>

      <Card className="batch-upload-panel">
        <div className="batch-upload-heading">
          <div className="upload-icon"><FileSpreadsheet size={22} aria-hidden="true" /></div>
          <div><h3>Choose a CSV file</h3><p>CSV only · up to 2 MB · at most {MAX_BATCH_ROWS} data rows</p></div>
          <Button variant="secondary" type="button" onClick={() => fileRef.current?.click()}><Upload size={15} />Browse files</Button>
          <input ref={fileRef} className="sr-only" type="file" accept=".csv,text/csv" aria-label="Choose CSV file" onChange={(event) => void readFile(event.target.files?.[0])} />
        </div>
        <div className="batch-upload-lower">
          <span>Use exact API field names. Optional inputs may be blank.</span>
          <div className="batch-template-actions"><button type="button" className="text-button" onClick={downloadTemplate}><Download size={14} />Header-only template</button><button type="button" className="text-button" onClick={downloadSample}><Download size={14} />Synthetic sample CSV</button></div>
        </div>
        {fileName && <div className="selected-file"><FileSpreadsheet size={15} /><span>{fileName}</span><Badge>{parsed?.rows.length ?? 0} data rows</Badge></div>}
        {uploadError && <div className="inline-error" role="alert"><AlertCircle size={15} />{uploadError}</div>}
        {parsed?.errors.map((message) => <div className="inline-error" role="alert" key={message}><AlertCircle size={15} />{message}</div>)}
      </Card>

      <div className="content-grid content-grid-two">
        <Card>
          <CardHeader title="Accepted columns" description="Four columns are required. Optional columns may be omitted or left blank." action={<Columns3 size={17} className="muted-icon" />} />
          <div className="column-list">{columns.map((column, index) => <div key={column}><span className="column-index">{String(index + 1).padStart(2, '0')}</span><code>{column}</code>{requiredColumns.has(column) ? <span className="column-required">Required</span> : <span className="column-optional">Optional</span>}</div>)}</div>
        </Card>
        <Card>
          <CardHeader title="Validation rules" description="The backend remains authoritative for the input contract." />
          <div className="guidance-list">
            <div><span className="guidance-number">01</span><p>Ratios must be finite and non-negative; values above 1 are allowed.</p></div>
            <div><span className="guidance-number">02</span><p>Age must be 18–120; count fields must be whole numbers.</p></div>
            <div><span className="guidance-number">03</span><p>Delay codes 96 and 98 are invalid. Leave unknown counts blank.</p></div>
            <div><span className="guidance-number">04</span><p>Invalid rows are shown and excluded; valid rows can still be assessed.</p></div>
          </div>
          <div className="notice-row"><Info size={15} aria-hidden="true" /><span>History, input snapshots, and individual SHAP retention each default off and require separate consent.</span></div>
        </Card>
      </div>

      {parsed && (
        <Card className="batch-options-card">
          <CardHeader title="Prediction and history options" description="History is opt-in and is independent from running predictions." />
          <div className="batch-options-row">
            <label className="consent-option"><input type="checkbox" checked={saveHistory} onChange={(event) => { setSaveHistory(event.target.checked); if (!event.target.checked) { setSaveSnapshots(false); setSaveShap(false) } }} /><span><strong>Save these predictions to history</strong><small>Metadata only by default. If MongoDB is not available, results still return without a history save.</small></span></label>
            <label className={`consent-option ${!saveHistory ? 'consent-disabled' : ''}`}><input type="checkbox" disabled={!saveHistory} checked={saveSnapshots} onChange={(event) => setSaveSnapshots(event.target.checked)} /><span><strong>Also save borrower input snapshots</strong><small>Explicitly saves validated input values for reproducibility.</small></span></label>
            <label className={`consent-option ${!saveHistory ? 'consent-disabled' : ''}`}><input type="checkbox" disabled={!saveHistory} checked={saveShap} onChange={(event) => setSaveShap(event.target.checked)} /><span><strong>Save individual SHAP explanations</strong><small>Stores feature contributions and model explanation metadata for later history review; transformed input values are excluded.</small></span></label>
          </div>
          <div className="batch-submit-row">
            <div className="batch-validation-counts">
              {parsed.errors.length === 0 && <span className="validation-good"><CheckCircle2 size={14} />{validRows.length} valid</span>}
              {invalidRows.length > 0 && <span className="validation-bad"><AlertCircle size={14} />{invalidRows.length} invalid</span>}
              {parsed.errors.length > 0 && <span className="validation-bad"><AlertCircle size={14} />Fix CSV headers to continue</span>}
            </div>
            <Button type="button" disabled={pending || parsed.errors.length > 0 || validRows.length === 0} onClick={() => void runBatch()}>
              {pending ? 'Running batch…' : `Run ${validRows.length || 0} valid assessment${validRows.length === 1 ? '' : 's'}`}
            </Button>
          </div>
          {pending && <LoadingState label={`Submitting ${validRows.length} valid rows to the saved model`} />}
          {requestError && <ErrorState title="Batch request failed" description={requestError} />}
          {success && <><div className="success-notice" role="status"><CheckCircle2 size={16} />{success}</div><div className="batch-result-summary"><strong>Batch results</strong><span>{completed.length} successful · {rejectedCount} rejected · {parsed.rows.length} input rows</span></div></>}
          {saveHistory && completed.length > 0 && completed.some(({ prediction }) => !prediction.persisted) && <div className="inline-error" role="status"><AlertCircle size={15} />Batch predictions completed, but one or more records were not saved. Check API/MongoDB availability; no save is claimed.</div>}
          {saveHistory && completed.length > 0 && completed.every(({ prediction }) => prediction.persisted) && <div className="success-notice" role="status"><CheckCircle2 size={15} />All results were saved to history. {savedDataLabels.length ? `Also saved with separate consent: ${savedDataLabels.join(' and ')}.` : 'Only prediction metadata was saved.'}</div>}
        </Card>
      )}

      {parsed && parsed.rows.length > 0 && (
        <Card>
          <CardHeader title="Row results" description="Invalid inputs are reported by CSV row. Valid records show actual API output after assessment." action={<div className="batch-export-actions">{rejectedCount > 0 && <Button variant="secondary" type="button" onClick={() => downloadText('crediscope-rejected-rows.csv', buildRejectedRowsCsv(parsed))}><Download size={14} />Rejected rows CSV ({rejectedCount})</Button>}{completed.length > 0 && <Button variant="secondary" type="button" onClick={downloadResults}><Download size={14} />Download results CSV</Button>}</div>} />
          <div className="table-scroll batch-table-scroll" role="region" aria-label="Batch assessment results table. Scroll horizontally to view all columns." tabIndex={0}>
            <table className="data-table batch-table">
              <caption className="sr-only">CSV input validation and actual batch prediction results by source row.</caption>
              <thead><tr><th scope="col">CSV row</th><th scope="col">Credit utilization</th><th scope="col">Debt burden</th><th scope="col">Status</th><th scope="col">Prediction</th><th scope="col">Estimated probability</th></tr></thead>
              <tbody>{parsed.rows.map((row) => {
                const result = resultByRow.get(row.rowNumber)
                const rowErrors = Object.entries(row.errors).map(([field, message]) => `${field}: ${message}`)
                const rejectionReasons = [...parsed.errors, ...rowErrors]
                return <tr key={row.rowNumber}>
                  <th scope="row">{row.rowNumber}</th>
                  <td>{row.values.credit_usage || '—'}</td>
                  <td>{row.values.debt_burden || '—'}</td>
                  <td>{rejectionReasons.length ? <span className="validation-bad" title={rejectionReasons.join(' ')}><AlertCircle size={13} />Rejected · {rejectionReasons.join(' ')}</span> : result ? <span className="validation-good"><CheckCircle2 size={13} />Completed</span> : <span className="validation-neutral">Validated</span>}</td>
                  <td>{result ? <><strong>{predictionPresentation(result.prediction).title}</strong><small className="batch-prediction-description">{predictionPresentation(result.prediction).description}</small><span className="sr-only">Estimated probability {(result.estimated_probability * 100).toFixed(2)}%</span></> : '—'}</td>
                  <td>{result ? `${(result.estimated_probability * 100).toFixed(2)}%` : '—'}</td>
                </tr>
              })}</tbody>
            </table>
          </div>
          {invalidRows.length > 0 && <div className="batch-repair-next-step"><strong>Next: repair and retry rejected rows</strong><p>Download the rejected-row report for row numbers and reasons, correct the source CSV, then upload it again. Rejected rows were not sent to the model.</p></div>}
        </Card>
      )}

      {!parsed && !uploadError && <Card><EmptyState icon={FileSpreadsheet} title="No CSV selected" description="Choose a file to validate column names and row values. No example rows or predictions are generated." /></Card>}
      <IntegrationPending title="History remains optional" description="Prediction requests run without MongoDB. If you enable history while MongoDB is unavailable, results return with an explicit not-saved status." />
    </div>
  )
}
