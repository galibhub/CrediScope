import { confusionMatrix, evaluation } from '../../data/evaluation'
import { DataTable } from '../ui/DataTable'

export type ConfusionMatrixValues = { tn: number; fp: number; fn: number; tp: number }

export function ConfusionMatrix({ values }: { values?: ConfusionMatrixValues }) {
  const rows = values ? [
    { actual: 'No serious delinquency', predictedNo: values.tn, predictedYes: values.fp },
    { actual: 'Serious delinquency', predictedNo: values.fn, predictedYes: values.tp },
  ] : confusionMatrix
  return (
    <DataTable
      caption="Held-out test confusion matrix. Rows are actual class and columns are predicted class."
      rows={rows}
      rowKey={(row) => row.actual}
      columns={[
        { key: 'actual', heading: 'Actual class', render: (row) => row.actual, rowHeader: true },
        { key: 'predictedNo', heading: 'Predicted no', render: (row) => row.predictedNo.toLocaleString(), align: 'right' },
        { key: 'predictedYes', heading: 'Predicted delinquency', render: (row) => row.predictedYes.toLocaleString(), align: 'right' },
      ]}
      footer={<tr><th scope="row">Sample size</th><td colSpan={2} className="numeric">{evaluation.sampleSize.toLocaleString()}</td></tr>}
    />
  )
}
