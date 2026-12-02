import type { BorrowerInput } from './api'
import { borrowerFields, emptyBorrowerValues, validateBorrowerValues, type BorrowerErrors, type BorrowerValues } from './validation'

const requiredCsvFields = ['credit_usage', 'debt_burden', 'active_credit_accounts', 'property_loans']
export const MAX_BATCH_ROWS = 500
export const MAX_CSV_BYTES = 2 * 1024 * 1024

export type CsvPredictionRow = {
  rowNumber: number
  values: BorrowerValues
  input: BorrowerInput | null
  errors: BorrowerErrors
}

export type ParsedBatchCsv = {
  rows: CsvPredictionRow[]
  errors: string[]
}

function parseCsvCells(text: string): string[][] {
  const rows: string[][] = []
  let row: string[] = []
  let cell = ''
  let quoted = false

  for (let index = 0; index < text.length; index += 1) {
    const character = text[index]
    if (quoted) {
      if (character === '"' && text[index + 1] === '"') {
        cell += '"'
        index += 1
      } else if (character === '"') quoted = false
      else cell += character
      continue
    }
    if (character === '"' && cell.length === 0) quoted = true
    else if (character === ',') {
      row.push(cell)
      cell = ''
    } else if (character === '\n' || character === '\r') {
      if (character === '\r' && text[index + 1] === '\n') index += 1
      row.push(cell)
      if (row.some((value) => value.trim() !== '')) rows.push(row)
      row = []
      cell = ''
    } else cell += character
  }
  if (quoted) throw new Error('CSV contains an unclosed quoted field.')
  row.push(cell)
  if (row.some((value) => value.trim() !== '')) rows.push(row)
  return rows
}

export function parseBatchCsv(text: string): ParsedBatchCsv {
  const errors: string[] = []
  let matrix: string[][]
  try {
    matrix = parseCsvCells(text.replace(/^\uFEFF/, ''))
  } catch (error) {
    return { rows: [], errors: [error instanceof Error ? error.message : 'CSV could not be parsed.'] }
  }
  if (matrix.length < 2) return { rows: [], errors: ['Add a header row and at least one data row.'] }

  const headers = matrix[0].map((header) => header.trim())
  const duplicates = headers.filter((header, index) => headers.indexOf(header) !== index)
  if (duplicates.length) errors.push(`Duplicate column name${duplicates.length > 1 ? 's' : ''}: ${[...new Set(duplicates)].join(', ')}.`)
  const missing = requiredCsvFields.filter((field) => !headers.includes(field))
  if (missing.length) errors.push(`Missing required column${missing.length > 1 ? 's' : ''}: ${missing.join(', ')}.`)
  const unknown = headers.filter((header) => !borrowerFields.includes(header as typeof borrowerFields[number]))
  if (unknown.length) errors.push(`Unknown column${unknown.length > 1 ? 's' : ''}: ${unknown.join(', ')}.`)

  const dataRows = matrix.slice(1)
  if (dataRows.length > MAX_BATCH_ROWS) errors.push(`A file can contain at most ${MAX_BATCH_ROWS} data rows.`)
  const rows = dataRows.map((cells, index): CsvPredictionRow => {
    const values = { ...emptyBorrowerValues }
    const rowErrors: BorrowerErrors = {}
    if (cells.length !== headers.length) {
      return {
        rowNumber: index + 2,
        values,
        input: null,
        errors: { credit_usage: `Expected ${headers.length} values but found ${cells.length}.` },
      }
    }
    headers.forEach((header, columnIndex) => {
      if (borrowerFields.includes(header as typeof borrowerFields[number])) {
        values[header as typeof borrowerFields[number]] = cells[columnIndex].trim()
      }
    })
    const validated = validateBorrowerValues(values)
    Object.assign(rowErrors, validated.errors)
    return { rowNumber: index + 2, values, input: validated.input, errors: rowErrors }
  })
  return { rows, errors }
}

export function buildResultsCsv(rows: Array<{ rowNumber: number; input: BorrowerInput; prediction: {
  prediction: number
  prediction_label: string
  estimated_probability: number
  decision_threshold: number
  prediction_period: string
  calibration_status: string
  model_version: string
  persisted: boolean
} }>): string {
  const headers = ['source_row', ...borrowerFields, 'prediction', 'prediction_label', 'estimated_probability',
    'decision_threshold', 'prediction_period', 'calibration_status', 'model_version', 'persisted']
  const escape = (value: unknown) => {
    const text = value === null || value === undefined ? '' : String(value)
    return /[",\r\n]/.test(text) ? `"${text.replaceAll('"', '""')}"` : text
  }
  return [headers.join(','), ...rows.map(({ rowNumber, input, prediction }) => [
    rowNumber,
    ...borrowerFields.map((field) => input[field]), prediction.prediction,
    prediction.prediction_label, prediction.estimated_probability,
    prediction.decision_threshold, prediction.prediction_period,
    prediction.calibration_status, prediction.model_version, prediction.persisted,
  ].map(escape).join(','))].join('\r\n')
}

export const csvTemplate = `${borrowerFields.join(',')}\r\n`
