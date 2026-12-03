import { Bar, BarChart, CartesianGrid, ResponsiveContainer, Tooltip, XAxis, YAxis } from 'recharts'
import { globalImportance } from '../../data/evaluation'

export function ImportanceChart({ height = 320 }: { height?: number }) {
  return (
    <>
      <div className="chart-wrap" role="img" aria-label="Horizontal bar chart of mean absolute SHAP values from 500 held-out validation examples">
        <ResponsiveContainer width="100%" height={height}>
          <BarChart data={globalImportance} layout="vertical" margin={{ top: 4, right: 20, bottom: 4, left: 8 }}>
            <CartesianGrid horizontal={false} stroke="#e8eeeb" />
            <XAxis type="number" tickLine={false} axisLine={false} tick={{ fill: '#596b63', fontSize: 13 }} />
            <YAxis type="category" dataKey="feature" width={154} interval={0} tickLine={false} axisLine={false} tick={{ fill: '#405752', fontSize: 13 }} />
            <Tooltip formatter={(value) => [Number(value).toFixed(3), 'Mean |SHAP|']} cursor={{ fill: '#f3f8f5' }} />
            <Bar dataKey="value" fill="#20a477" radius={[0, 4, 4, 0]} barSize={13} />
          </BarChart>
        </ResponsiveContainer>
      </div>
      <p className="chart-note">Mean absolute SHAP on raw model-output scale · 500 validation records. Importance is not a causal effect.</p>
      <ul className="sr-only">{globalImportance.map((item) => <li key={item.feature}>{item.feature}: mean absolute SHAP {item.value.toFixed(4)}</li>)}</ul>
    </>
  )
}
