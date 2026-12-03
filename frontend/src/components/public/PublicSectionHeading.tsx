export function PublicSectionHeading({ eyebrow, title, description, centered = false }: {
  eyebrow?: string
  title: string
  description?: string
  centered?: boolean
}) {
  return (
    <header className={`public-section-heading${centered ? ' is-centered' : ''}`}>
      {eyebrow && <p className="public-eyebrow">{eyebrow}</p>}
      <h2>{title}</h2>
      {description && <p className="public-section-description">{description}</p>}
    </header>
  )
}
