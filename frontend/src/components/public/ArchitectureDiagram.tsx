const components = [
  { title: 'React frontend', detail: 'Validated feature inputs' },
  { title: 'FastAPI', detail: 'Typed prediction API' },
  { title: 'Saved XGBoost pipeline', detail: 'Preprocessing and classification' },
  { title: 'Individual SHAP', detail: 'Per-assessment explanation' },
]

export function ArchitectureDiagram() {
  return (
    <figure className="architecture-figure" aria-label="CrediScope application architecture">
      <ol className="architecture-flow">
        {components.map(({ title, detail }) => (
          <li key={title}>
            <strong>{title}</strong>
            <span>{detail}</span>
          </li>
        ))}
      </ol>
      <div className="architecture-database">
        <strong>Optional MongoDB history</strong>
        <span>Only prediction data explicitly selected through separate consent choices is saved.</span>
      </div>
      <figcaption>Model and SHAP artifacts are loaded by the local FastAPI service; MongoDB is used only for opted-in history.</figcaption>
    </figure>
  )
}
