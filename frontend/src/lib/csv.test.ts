import { describe, expect, it } from 'vitest'
import { buildRejectedRowsCsv, buildResultsCsv, csvSample, MAX_BATCH_ROWS, parseBatchCsv } from './csv'

describe('batch CSV contract', () => {
  it('parses quoted cells, optional columns and row-level validation errors', () => {
    const result = parseBatchCsv('credit_usage,debt_burden,active_credit_accounts,property_loans,monthly_income\r\n0.4,0.2,5,1,"5000"\r\n-1,0.2,5,1,')
    expect(result.errors).toEqual([])
    expect(result.rows[0].input?.monthly_income).toBe(5000)
    expect(result.rows[1].input).toBeNull()
    expect(result.rows[1].rowNumber).toBe(3)
  })

  it('preserves the source row number in downloadable real results', () => {
    const parsed = parseBatchCsv('credit_usage,debt_burden,active_credit_accounts,property_loans\n0.4,0.2,5,1')
    const input = parsed.rows[0].input!
    const csv = buildResultsCsv([{
      rowNumber: parsed.rows[0].rowNumber,
      input,
      prediction: {
        prediction: 1,
        prediction_label: 'Serious delinquency predicted',
        estimated_probability: 0.23,
        decision_threshold: 0.16866935789585114,
        prediction_period: 'Within 2 Years',
        calibration_status: 'Uncalibrated',
        model_version: '1.0.0',
        persisted: false,
      },
    }])
    expect(csv.split('\r\n')[0]).toMatch(/^source_row,credit_usage,/)
    expect(csv.split('\r\n')[1]).toMatch(/^2,0\.4,.*Predicted: Serious Delinquency/)
  })

  it('exports every successful batch result in source order', () => {
    const parsed = parseBatchCsv('credit_usage,debt_burden,active_credit_accounts,property_loans\n0.4,0.2,5,1\n0.8,0.6,3,2')
    const result = (index: number) => ({
      rowNumber: parsed.rows[index].rowNumber,
      input: parsed.rows[index].input!,
      prediction: {
        prediction: 0 as const,
        prediction_label: 'Serious Delinquency Not Predicted',
        estimated_probability: 0.03,
        decision_threshold: 0.16866935789585114,
        prediction_period: 'Within 2 Years',
        calibration_status: 'Uncalibrated',
        model_version: '1.0.0',
        persisted: false,
      },
    })

    const lines = buildResultsCsv([result(0), result(1)]).split('\r\n')
    expect(lines).toHaveLength(3)
    expect(lines[1]).toMatch(/^2,0\.4,/)
    expect(lines[2]).toMatch(/^3,0\.8,/)
  })

  it('reports empty input and malformed headers without inventing rows', () => {
    expect(parseBatchCsv('').errors).toContain('Add a header row and at least one data row.')
    const invalidHeaders = parseBatchCsv('credit_usage,debt_burden,active_credit_accounts,property_loans,email\n0.4,0.2,5,1,test@example.test')
    expect(invalidHeaders.errors).toContain('Unknown column: email.')
    expect(invalidHeaders.rows).toHaveLength(1)
  })

  it('exports rejected rows with original cells and explicit validation reasons', () => {
    const parsed = parseBatchCsv('credit_usage,debt_burden,active_credit_accounts,property_loans,monthly_income\n0.4,0.2,5,1,"5000"\n-1,0.2,5,1,4500')
    const rejectedCsv = buildRejectedRowsCsv(parsed)
    expect(rejectedCsv).toContain('source_row,credit_usage,debt_burden,active_credit_accounts,property_loans,monthly_income,rejection_reasons')
    expect(rejectedCsv).toContain('3,-1,0.2,5,1,4500')
    expect(rejectedCsv).toContain('credit_usage:')
    expect(rejectedCsv).not.toContain('2,0.4')
  })

  it('keeps duplicate inputs as separate rows and enforces the configured row cap', () => {
    const header = 'credit_usage,debt_burden,active_credit_accounts,property_loans'
    const sample = '0.4,0.2,5,1'
    const duplicates = parseBatchCsv(`${header}\n${sample}\n${sample}`)
    expect(duplicates.errors).toEqual([])
    expect(duplicates.rows).toHaveLength(2)
    expect(duplicates.rows[0].input).toEqual(duplicates.rows[1].input)

    const tooMany = parseBatchCsv(`${header}\n${Array(MAX_BATCH_ROWS + 1).fill(sample).join('\n')}`)
    expect(tooMany.errors).toContain(`A file can contain at most ${MAX_BATCH_ROWS} data rows.`)
  })

  it('provides a clearly synthetic sample row that validates against the input contract', () => {
    const sample = parseBatchCsv(csvSample)
    expect(sample.errors).toEqual([])
    expect(sample.rows).toHaveLength(1)
    expect(sample.rows[0].input).not.toBeNull()
  })
})
