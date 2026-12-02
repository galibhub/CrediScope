import type { ReactNode } from 'react'

export function PageHeading({ eyebrow, title, description, aside }: {
  eyebrow: string
  title: string
  description: string
  aside?: ReactNode
}) {
  return (
    <div className="page-intro-row">
      <div><div className="eyebrow">{eyebrow}</div><h1>{title}</h1><p>{description}</p></div>
      {aside && <div className="page-heading-aside">{aside}</div>}
    </div>
  )
}
