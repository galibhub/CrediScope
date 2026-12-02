import type { BorrowerInput } from './api'

export const borrowerFields = [
  'credit_usage', 'age', 'late_30_59_count', 'debt_burden', 'monthly_income',
  'active_credit_accounts', 'late_90_plus_count', 'property_loans',
  'late_60_89_count', 'dependents',
] as const

export type BorrowerField = typeof borrowerFields[number]
export type BorrowerValues = Record<BorrowerField, string>
export type BorrowerErrors = Partial<Record<BorrowerField, string>>

export const emptyBorrowerValues: BorrowerValues = {
  credit_usage: '', age: '', late_30_59_count: '', debt_burden: '', monthly_income: '',
  active_credit_accounts: '', late_90_plus_count: '', property_loans: '',
  late_60_89_count: '', dependents: '',
}

const requiredFields = new Set<BorrowerField>([
  'credit_usage', 'debt_burden', 'active_credit_accounts', 'property_loans',
])
const integerFields = new Set<BorrowerField>([
  'age', 'late_30_59_count', 'late_60_89_count', 'late_90_plus_count',
  'active_credit_accounts', 'property_loans', 'dependents',
])
const delayFields = new Set<BorrowerField>([
  'late_30_59_count', 'late_60_89_count', 'late_90_plus_count',
])

export function validateBorrowerValues(values: BorrowerValues): {
  input: BorrowerInput | null
  errors: BorrowerErrors
} {
  const errors: BorrowerErrors = {}
  const parsed: Partial<BorrowerInput> = {}

  for (const field of borrowerFields) {
    const raw = values[field].trim()
    if (!raw) {
      if (requiredFields.has(field)) errors[field] = 'This field is required.'
      else Object.assign(parsed, { [field]: null })
      continue
    }
    const value = Number(raw)
    if (!Number.isFinite(value)) {
      errors[field] = 'Enter a finite number.'
      continue
    }
    if (value < 0) {
      errors[field] = 'Enter a value of 0 or greater.'
      continue
    }
    if (integerFields.has(field) && !Number.isInteger(value)) {
      errors[field] = 'Enter a whole number.'
      continue
    }
    if (field === 'age' && (value < 18 || value > 120)) {
      errors[field] = 'Age must be between 18 and 120.'
      continue
    }
    if (delayFields.has(field) && (value === 96 || value === 98)) {
      errors[field] = 'Codes 96 and 98 are not valid counts. Leave the value blank if unknown.'
      continue
    }
    Object.assign(parsed, { [field]: value })
  }

  if (Object.keys(errors).length > 0) return { input: null, errors }
  return { input: parsed as BorrowerInput, errors }
}
