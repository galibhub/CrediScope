import type { BorrowerField } from '../lib/validation'

export type BorrowerFeatureDefinition = {
  id: BorrowerField
  label: string
  meaning: string
  required: boolean
  min?: number
  max?: number
  step: string
  suffix?: string
  hint?: string
}

export const borrowerFeatureDefinitions: BorrowerFeatureDefinition[] = [
  { id: 'credit_usage', label: 'Credit utilization', meaning: 'Unsecured credit used relative to available credit.', required: true, min: 0, step: 'any', suffix: 'ratio' },
  { id: 'age', label: 'Age', meaning: 'Age in years.', required: false, min: 18, max: 120, step: '1', suffix: 'years', hint: 'Accepted range is 18 to 120.' },
  { id: 'late_30_59_count', label: '30–59 day delays', meaning: 'Number of payment delays from 30 to 59 days.', required: false, min: 0, step: '1', hint: 'Leave blank if unknown; special codes 96 and 98 are invalid.' },
  { id: 'debt_burden', label: 'Debt burden', meaning: 'Debt and financial obligations relative to income.', required: true, min: 0, step: 'any', suffix: 'ratio' },
  { id: 'monthly_income', label: 'Monthly income', meaning: 'Monthly income amount; unknown values may be left blank.', required: false, min: 0, step: 'any', suffix: 'per month' },
  { id: 'active_credit_accounts', label: 'Active credit accounts', meaning: 'Number of open credit lines and loans.', required: true, min: 0, step: '1' },
  { id: 'late_90_plus_count', label: '90+ day delays', meaning: 'Number of payment delays of 90 days or more.', required: false, min: 0, step: '1', hint: 'Leave blank if unknown; special codes 96 and 98 are invalid.' },
  { id: 'property_loans', label: 'Property loans or lines', meaning: 'Number of real-estate loans or lines of credit.', required: true, min: 0, step: '1' },
  { id: 'late_60_89_count', label: '60–89 day delays', meaning: 'Number of payment delays from 60 to 89 days.', required: false, min: 0, step: '1', hint: 'Leave blank if unknown; special codes 96 and 98 are invalid.' },
  { id: 'dependents', label: 'Number of dependents', meaning: 'Number of dependents; unknown values may be left blank.', required: false, min: 0, step: '1' },
]
