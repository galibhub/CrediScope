import type { HTMLAttributes, ReactNode } from 'react'

type SurfaceProps = HTMLAttributes<HTMLElement> & { children: ReactNode; className?: string }

export function Card({ children, className = '', ...props }: SurfaceProps) {
  return <section className={`card ${className}`.trim()} {...props}>{children}</section>
}

export function CardHeader({ title, description, action }: {
  title: string
  description?: string
  action?: ReactNode
}) {
  return (
    <div className="card-header">
      <div>
        <h2 className="card-title">{title}</h2>
        {description && <p className="card-description">{description}</p>}
      </div>
      {action && <div className="card-header-action">{action}</div>}
    </div>
  )
}

export function Badge({ children, tone = 'neutral' }: {
  children: ReactNode
  tone?: 'neutral' | 'teal' | 'amber' | 'red'
}) {
  return <span className={`badge badge-${tone}`}><span className="badge-dot" />{children}</span>
}
