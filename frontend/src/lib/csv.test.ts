import { describe, expect, it } from 'vitest'
import { buildResultsCsv, parseBatchCsv } from './csv'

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
    expect(csv.split('\r\n')[1]).toMatch(/^2,0\.4,.*Serious delinquency predicted/)
  })
})
