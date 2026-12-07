import type { BorrowerInput, ExplanationResponse, PredictionResponse, ShapFactor } from './api'

export const FEATURE_DICTIONARY = {
  credit_usage: 'Credit Utilization',
  total_late_count: 'Total Payment Delays',
  late_30_59_count: '30–59 Day Delays',
  late_60_89_count: '60–89 Day Delays',
  late_90_plus_count: '90+ Day Delays',
  any_late_payment: 'Previous Payment Delay Indicator',
  age: 'Borrower Age',
  debt_burden: 'Debt Burden Ratio',
  monthly_income: 'Monthly Income',
  active_credit_accounts: 'Active Credit Accounts',
  property_loans: 'Property Loans',
  dependents: 'Number of Dependents',
} as const

export type FeatureDescriptor = {
  key: string
  label: string
  valueLabel: string
  submittedValue: number | null
  source: 'input' | 'derived' | 'missing-indicator' | 'unknown'
  meaning: string
}

export type PlainLanguageFactor = { factor: ShapFactor; descriptor: FeatureDescriptor }
export type PlainLanguageSummary = { strongest: PlainLanguageFactor[]; increasing: PlainLanguageFactor[]; decreasing: PlainLanguageFactor[]; text: string }

const SAFE_FEATURE_MEANINGS: Record<string, string> = {
  credit_usage: 'Unsecured credit used relative to available credit.', age: 'Age in years.',
  late_30_59_count: 'Count of submitted payment delays from 30 to 59 days.',
  late_60_89_count: 'Count of submitted payment delays from 60 to 89 days.',
  late_90_plus_count: 'Count of submitted payment delays of 90 days or more.',
  debt_burden: 'Debt and financial obligations relative to income.', monthly_income: 'Monthly income amount.',
  active_credit_accounts: 'Count of open credit lines and loans.', property_loans: 'Count of real-estate loans or lines of credit.',
  dependents: 'Count of dependents.', total_late_count: 'Derived sum of the three submitted payment-delay counts; available only when all are provided.',
  any_late_payment: 'Derived indicator for whether any of the three submitted delay counts is above zero; available only when all are provided.',
}

const fieldKeys = new Set<string>([
  'credit_usage', 'age', 'late_30_59_count', 'debt_burden', 'monthly_income',
  'active_credit_accounts', 'late_90_plus_count', 'property_loans',
  'late_60_89_count', 'dependents',
])
const numberFormat = new Intl.NumberFormat(undefined, { maximumFractionDigits: 4 })

function stripTransformerPrefix(feature: string): string {
  return feature.replace(/^(?:other|payment)__/, '')
}

function humanizeUnknownFeature(feature: string): string {
  return feature
    .replace(/^(?:other|payment)__/, '')
    .replaceAll('__', ' ')
    .replaceAll('_', ' ')
    .replace(/\b\w/g, (letter) => letter.toUpperCase())
}

function displayValue(value: number | null): string {
  return value === null ? 'Not provided' : numberFormat.format(value)
}

export function describeShapFeature(factor: ShapFactor, input: BorrowerInput): FeatureDescriptor {
  const normalized = stripTransformerPrefix(factor.feature)
  const missingIndicator = normalized.match(/^missingindicator_(.+)$/)
  if (missingIndicator) {
    const sourceKey = missingIndicator[1]
    const field = fieldKeys.has(sourceKey) ? sourceKey as keyof BorrowerInput : null
    const value = field ? input[field] : null
    return {
      key: normalized,
      label: `${FEATURE_DICTIONARY[sourceKey as keyof typeof FEATURE_DICTIONARY] ?? humanizeUnknownFeature(sourceKey)} · Missingness Indicator`,
      valueLabel: displayValue(value),
      submittedValue: value,
      source: 'missing-indicator',
      meaning: `Indicates whether ${SAFE_FEATURE_MEANINGS[sourceKey] ?? humanizeUnknownFeature(sourceKey)} was missing in the submitted input.`,
    }
  }

  if (normalized === 'total_late_count') {
    const counts = [input.late_30_59_count, input.late_60_89_count, input.late_90_plus_count]
    const value = counts.every((count) => count !== null)
      ? counts.reduce<number>((sum, count) => sum + (count ?? 0), 0)
      : null
    return {
      key: normalized,
      label: FEATURE_DICTIONARY.total_late_count,
      valueLabel: value === null ? 'Not derived · one or more delay inputs were not provided' : `${numberFormat.format(value)} · derived from submitted delay counts`,
      submittedValue: value,
      source: 'derived',
      meaning: SAFE_FEATURE_MEANINGS.total_late_count,
    }
  }

  if (normalized === 'any_late_payment') {
    const counts = [input.late_30_59_count, input.late_60_89_count, input.late_90_plus_count]
    const complete = counts.every((count) => count !== null)
    const value = complete ? Number(counts.some((count) => (count ?? 0) > 0)) : null
    return {
      key: normalized,
      label: FEATURE_DICTIONARY.any_late_payment,
      valueLabel: value === null ? 'Not derived · one or more delay inputs were not provided' : value === 1 ? '1 · at least one submitted delay count is above zero' : '0 · all submitted delay counts are zero',
      submittedValue: value,
      source: 'derived',
      meaning: SAFE_FEATURE_MEANINGS.any_late_payment,
    }
  }

  if (fieldKeys.has(normalized)) {
    const key = normalized as keyof BorrowerInput
    const value = input[key] as number | null
    return {
      key: normalized,
      label: FEATURE_DICTIONARY[normalized as keyof typeof FEATURE_DICTIONARY] ?? humanizeUnknownFeature(normalized),
      valueLabel: displayValue(value),
      submittedValue: value,
      source: 'input',
      meaning: SAFE_FEATURE_MEANINGS[normalized] ?? 'Meaning not verified; interpret this factor cautiously.',
    }
  }

  return {
    key: normalized,
    label: humanizeUnknownFeature(normalized) || factor.feature_label,
    valueLabel: 'Submitted value unavailable',
    submittedValue: null,
    source: 'unknown',
    meaning: 'Meaning not verified; interpret this transformed factor cautiously.',
  }
}

export function comparePredictionToThreshold(prediction: PredictionResponse, input: BorrowerInput) {
  const score = prediction.estimated_probability
  const threshold = prediction.decision_threshold
  const relation = score > threshold ? 'above' : score < threshold ? 'below' : 'at'
  return {
    scorePercent: score * 100,
    thresholdPercent: threshold * 100,
    relation,
    distancePercentagePoints: Math.abs(score - threshold) * 100,
    crossedThreshold: score >= threshold,
    providedInputs: countProvidedInputs(input),
  }
}

export function rankTopShapFactors(factors: ShapFactor[], count = 5): ShapFactor[] {
  return [...factors]
    .sort((left, right) => Math.abs(right.shap_value) - Math.abs(left.shap_value))
    .slice(0, count)
}

export function splitShapFactors(factors: ShapFactor[]) {
  return {
    increasing: factors.filter((factor) => factor.direction === 'increases_default_score'),
    decreasing: factors.filter((factor) => factor.direction === 'decreases_default_score'),
  }
}

export function buildPlainLanguageSummary(factors: ShapFactor[], input: BorrowerInput, count = 3): PlainLanguageSummary {
  const described = rankTopShapFactors(factors, count).map((factor) => ({ factor, descriptor: describeShapFeature(factor, input) }))
  const increasing = described.filter(({ factor }) => factor.direction === 'increases_default_score')
  const decreasing = described.filter(({ factor }) => factor.direction === 'decreases_default_score')
  const names = described.map(({ descriptor }) => descriptor.label)
  return {
    strongest: described,
    increasing,
    decreasing,
    text: names.length
      ? `The strongest factors influencing this estimate were ${names.join(', ')}. These describe how the model used this assessment’s inputs; they do not establish causes.`
      : 'No individual SHAP contributions were returned for this assessment.',
  }
}

export function countProvidedInputs(input: BorrowerInput): number {
  return Object.values(input).filter((value) => value !== null).length
}

export function hasIndividualShapExplanation(explanation: Pick<ExplanationResponse, 'all_factors'> | null): boolean {
  return Boolean(explanation && explanation.all_factors.length > 0)
}
