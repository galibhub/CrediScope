import { AlertCircle, Database, FileSearch, LoaderCircle } from 'lucide-react'
import type { ReactNode } from 'react'

export function EmptyState({
  title,
  description,
  icon: Icon = FileSearch,
  action,
}: {
  title: string
  description: string
  icon?: typeof Database
  action?: ReactNode
}) {
  return (
    <div className="empty-state">
      <div className="empty-state-icon"><Icon size={20} strokeWidth={1.7} aria-hidden="true" /></div>
      <h3>{title}</h3>
      <p>{description}</p>
      {action && <div className="empty-state-action">{action}</div>}
    </div>
  )
}

export function LoadingState({ label = 'Loading information' }: { label?: string }) {
  return <div className="state-panel" role="status"><LoaderCircle className="spin" size={18} /><span>{label}</span></div>
}

export function ErrorState({ title = 'Information unavailable', description }: {
  title?: string
  description: string
}) {
  return (
    <div className="state-panel state-panel-error" role="alert">
      <AlertCircle size={18} aria-hidden="true" />
      <div><strong>{title}</strong><span>{description}</span></div>
    </div>
  )
}

export function IntegrationPending({ title, description }: { title: string; description: string }) {
  return (
    <div className="integration-pending">
      <span className="pending-mark"><Database size={16} aria-hidden="true" /></span>
      <div><strong>{title}</strong><p>{description}</p></div>
    </div>
  )
  
}
