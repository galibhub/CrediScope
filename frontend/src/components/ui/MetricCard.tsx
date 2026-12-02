import type { ReactNode } from 'react'

export function MetricCard({ label, value, context, icon }: {
  label: string
  value: string
  context?: string
  icon?: ReactNode
}) {
  return (
    <article className="metric-card">
      <div className="metric-topline"><span>{label}</span>{icon && <span className="metric-icon">{icon}</span>}</div>
      <div className="metric-value">{value}</div>
      {context && <div className="metric-context">{context}</div>}
    </article>
  )
}
