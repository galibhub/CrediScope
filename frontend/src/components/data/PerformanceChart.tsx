import { Bar, BarChart, CartesianGrid, ResponsiveContainer, Tooltip, XAxis, YAxis } from 'recharts'
import { evaluation } from '../../data/evaluation'

const requireMetric = (label: string) => {
  const metric = [...evaluation.metrics, ...evaluation.secondary].find((item) => item.label === label || (label === 'PR-AUC' && item.label.startsWith('PR-AUC')))
  if (!metric) throw new Error(`The exported ${label} metric is unavailable.`)
  return metric.value
}

const performanceMetrics = [
  { metric: 'ROC-AUC', value: requireMetric('ROC-AUC') },
  { metric: 'PR-AUC', value: requireMetric('PR-AUC') },
  { metric: 'Precision', value: requireMetric('Precision') },
  { metric: 'Recall', value: requireMetric('Recall') },
  { metric: 'F1 score', value: requireMetric('F1 score') },
]

const percent = (value: number) => `${(value * 100).toFixed(0)}%`

export function PerformanceChart({ height = 210 }: { height?: number }) {
  return (
    <>
      <div className="chart-wrap performance-chart" role="img" aria-label="Bar chart of exported held-out test ROC-AUC, PR-AUC, precision, recall, and F1 metrics">
        <ResponsiveContainer width="100%" height={height}>
          <BarChart data={performanceMetrics} layout="vertical" margin={{ top: 4, right: 20, bottom: 4, left: 0 }}>
            <CartesianGrid horizontal={false} stroke="#e8eeeb" />
            <XAxis
              type="number"
              domain={[0, 1]}
              ticks={[0, 0.25, 0.5, 0.75, 1]}
              tickFormatter={percent}
              tickLine={false}
              axisLine={false}
              tick={{ fill: '#596b63', fontSize: 13 }}
            />
            <YAxis
              type="category"
              dataKey="metric"
              width={92}
              tickLine={false}
              axisLine={false}
              tick={{ fill: '#405752', fontSize: 13, fontWeight: 500 }}
            />
            <Tooltip
              formatter={(value) => [`${(Number(value) * 100).toFixed(2)}%`, 'Held-out test']}
              cursor={{ fill: '#f3f8f5' }}
            />
            <Bar dataKey="value" fill="#20a477" radius={[0, 5, 5, 0]} barSize={19} />
          </BarChart>
        </ResponsiveContainer>
      </div>
      <p className="chart-note">Exported offline test-set metrics · n={evaluation.sampleSize.toLocaleString()} · probability scores are uncalibrated.</p>
      <ul className="sr-only">{performanceMetrics.map((item) => <li key={item.metric}>{item.metric}: {(item.value * 100).toFixed(2)} percent</li>)}</ul>
    </>
  )
}
