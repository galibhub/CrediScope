import { describe, expect, it } from 'vitest'
import { emptyBorrowerValues, validateBorrowerValues } from './validation'

describe('borrower input validation', () => {
  it('accepts the four required fields and represents unknown optional fields as null', () => {
    const result = validateBorrowerValues({
      ...emptyBorrowerValues,
      credit_usage: '1.4', debt_burden: '0.25', active_credit_accounts: '5', property_loans: '0',
    })
    expect(result.errors).toEqual({})
    expect(result.input).toEqual({
      credit_usage: 1.4, age: null, late_30_59_count: null, debt_burden: 0.25,
      monthly_income: null, active_credit_accounts: 5, late_90_plus_count: null,
      property_loans: 0, late_60_89_count: null, dependents: null,
    })
  })

  it('rejects missing required fields, negative/non-finite numbers, fractions for counts, invalid age and delay codes', () => {
    const result = validateBorrowerValues({
      ...emptyBorrowerValues,
      credit_usage: '-1', age: '17', late_30_59_count: '96', debt_burden: 'Infinity',
      active_credit_accounts: '2.5', property_loans: '', late_90_plus_count: '98',
    })
    expect(result.input).toBeNull()
    expect(result.errors.credit_usage).toMatch(/0 or greater/)
    expect(result.errors.age).toMatch(/18 and 120/)
    expect(result.errors.late_30_59_count).toMatch(/96 and 98/)
    expect(result.errors.debt_burden).toMatch(/finite/)
    expect(result.errors.active_credit_accounts).toMatch(/whole number/)
    expect(result.errors.property_loans).toMatch(/required/)
    expect(result.errors.late_90_plus_count).toMatch(/96 and 98/)
  })
})
