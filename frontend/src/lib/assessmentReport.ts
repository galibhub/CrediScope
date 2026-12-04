import { borrowerFeatureDefinitions } from '../data/borrowerFeatures'
import { buildPlainLanguageSummary } from './explanation'
import { predictionPresentation } from './predictionPresentation'
import type { BorrowerInput, ExplanationResponse, PredictionResponse, ShapFactor } from './api'

export type AssessmentReportData = {
  input: BorrowerInput | null
  prediction: Pick<PredictionResponse, 'prediction' | 'prediction_label' | 'estimated_probability' | 'decision_threshold' | 'prediction_period' | 'calibration_status' | 'model_version'>
  explanation: ExplanationResponse | null
  reference: string
  resultReceivedAt: Date
}

const matchesPrediction = (prediction: AssessmentReportData['prediction'], explanation: ExplanationResponse | null) =>
  explanation !== null
  && explanation.prediction === prediction.prediction
  && explanation.estimated_probability === prediction.estimated_probability
  && explanation.decision_threshold === prediction.decision_threshold
  && explanation.prediction_period === prediction.prediction_period

const formatPercent = (value: number) => `${(value * 100).toFixed(2)}%`
const signed = (value: number) => `${value > 0 ? '+' : ''}${value.toFixed(6)}`

export async function buildAssessmentPdf(report: AssessmentReportData) {
  const { jsPDF } = await import('jspdf')
  const doc = new jsPDF({ unit: 'mm', format: 'a4', compress: true })
  const pageWidth = doc.internal.pageSize.getWidth()
  const margin = 18
  const contentWidth = pageWidth - margin * 2
  const pageBottom = 275
  let y = 20

  const pageHeader = () => {
    doc.setFillColor(9, 47, 45)
    doc.roundedRect(margin, 12, 9, 9, 2, 2, 'F')
    doc.setFillColor(82, 213, 162)
    doc.rect(margin + 2.2, 14.2, 2, 2, 'F')
    doc.rect(margin + 5, 14.2, 2, 2, 'F')
    doc.rect(margin + 2.2, 17, 2, 2, 'F')
    doc.rect(margin + 5, 17, 2, 2, 'F')
    doc.setFont('helvetica', 'bold')
    doc.setFontSize(12)
    doc.setTextColor(9, 47, 45)
    doc.text('CrediScope', margin + 13, 18)
    doc.setFont('helvetica', 'normal')
    doc.setFontSize(8)
    doc.setTextColor(93, 115, 105)
    doc.text('ACADEMIC RESEARCH REPORT', pageWidth - margin, 18, { align: 'right' })
    doc.setDrawColor(222, 233, 226)
    doc.line(margin, 24, pageWidth - margin, 24)
    y = 33
  }

  const nextPageIfNeeded = (needed: number) => {
    if (y + needed > pageBottom) {
      doc.addPage()
      pageHeader()
    }
  }

  const write = (text: string, options: { size?: number; bold?: boolean; color?: [number, number, number]; gap?: number } = {}) => {
    const size = options.size ?? 9
    const lineHeight = size * 0.44
    doc.setFont('helvetica', options.bold ? 'bold' : 'normal')
    doc.setFontSize(size)
    doc.setTextColor(...(options.color ?? [53, 73, 63]))
    const lines = doc.splitTextToSize(text, contentWidth) as string[]
    nextPageIfNeeded(lines.length * lineHeight + 2)
    doc.text(lines, margin, y)
    y += lines.length * lineHeight + (options.gap ?? 2)
  }

  const section = (title: string) => {
    nextPageIfNeeded(12)
    y += 3
    doc.setFont('helvetica', 'bold')
    doc.setFontSize(11)
    doc.setTextColor(9, 83, 62)
    doc.text(title, margin, y)
    y += 6
  }

  pageHeader()
  doc.setFont('helvetica', 'bold')
  doc.setFontSize(20)
  doc.setTextColor(23, 42, 41)
  doc.text('Individual Assessment Report', margin, y)
  y += 8
  write('Research estimate only · not a lending decision.', { size: 9, color: [103, 85, 47], gap: 4 })

  section('Assessment reference')
  write(`Reference: ${report.reference}`)
  write(`Result received: ${report.resultReceivedAt.toLocaleString()}`)

  section('Model result')
  write(`Estimated delinquency score: ${formatPercent(report.prediction.estimated_probability)} (${report.prediction.calibration_status.toLowerCase()})`, { size: 11, bold: true })
  write(predictionPresentation(report.prediction.prediction).title, { size: 11, bold: true })
  write(predictionPresentation(report.prediction.prediction).description)
  write(`Applied decision threshold: ${formatPercent(report.prediction.decision_threshold)} · exact value ${report.prediction.decision_threshold.toPrecision(17)}`)
  write(`Target horizon: ${report.prediction.prediction_period}`)
  write(`Model: XGBoost · version ${report.prediction.model_version}`)

  section('Assessment inputs')
  if (report.input) {
    for (const feature of borrowerFeatureDefinitions) {
      const value = report.input[feature.id]
      write(`${feature.label}: ${value === null ? 'Unknown / not provided' : String(value)}`, { size: 8.5, gap: 1.2 })
    }
  } else {
    write('Input values were not retained with this history record. No values have been reconstructed.')
  }

  section('Individual SHAP contributions')
  const explanation = matchesPrediction(report.prediction, report.explanation) ? report.explanation : null
  if (!explanation || explanation.all_factors.length === 0) {
    write('A matching individual SHAP explanation is not available for this report. No global explanation has been substituted.')
  } else {
    write(`Scale: ${explanation.explanation_scale}. Contributions describe this model response; they are not probability-point changes or causal effects.`)
    if (report.input) write(buildPlainLanguageSummary(explanation.all_factors, report.input).text)
    const sortedFactors: ShapFactor[] = [...explanation.all_factors].sort((left, right) => Math.abs(right.shap_value) - Math.abs(left.shap_value))
    write('Factors increasing raw model output:', { bold: true, size: 9, gap: 1 })
    const positive = sortedFactors.filter((factor) => factor.direction === 'increases_default_score')
    if (!positive.length) write('None returned.', { size: 8, gap: 1 })
    for (const factor of positive) write(`${factor.feature_label}: ${signed(factor.shap_value)}`, { size: 8, gap: 1 })
    y += 2
    write('Factors decreasing raw model output:', { bold: true, size: 9, gap: 1 })
    const negative = sortedFactors.filter((factor) => factor.direction === 'decreases_default_score')
    if (!negative.length) write('None returned.', { size: 8, gap: 1 })
    for (const factor of negative) write(`${factor.feature_label}: ${signed(factor.shap_value)}`, { size: 8, gap: 1 })
    if (explanation.correlation_note) {
      y += 2
      write(explanation.correlation_note, { size: 8, color: [92, 103, 95] })
    }
  }

  section('Important limitations')
  write('This score is uncalibrated, reflects model behavior on supplied inputs, and is not a guaranteed real-world outcome or lending decision.')
  write('SHAP values describe contributions to raw model output, not causes. Correlated features can have overlapping contributions. Offline evaluation metrics do not describe this individual result.')
  write(`Report generated from the actual API response at ${new Date().toLocaleString()}.` , { size: 7.5, color: [111, 127, 117], gap: 0 })

  const pageCount = doc.getNumberOfPages()
  for (let page = 1; page <= pageCount; page += 1) {
    doc.setPage(page)
    doc.setDrawColor(222, 233, 226)
    doc.line(margin, 284, pageWidth - margin, 284)
    doc.setFont('helvetica', 'normal')
    doc.setFontSize(7.5)
    doc.setTextColor(111, 127, 117)
    doc.text('CrediScope · Research estimate only · Not a lending decision', margin, 289)
    doc.text(`${page} / ${pageCount}`, pageWidth - margin, 289, { align: 'right' })
  }
  return doc
}

export async function downloadAssessmentPdf(report: AssessmentReportData) {
  const doc = await buildAssessmentPdf(report)
  const safeReference = report.reference.replace(/[^a-zA-Z0-9-]/g, '').slice(0, 48) || 'assessment'
  doc.save(`crediscope-assessment-${safeReference}.pdf`)
}
