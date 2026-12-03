import type { InputHTMLAttributes, ReactNode } from 'react'

type FieldProps = InputHTMLAttributes<HTMLInputElement> & {
  id: string
  label: string
  hint?: string
  error?: string
  suffix?: ReactNode
}

export function Field({ id, label, hint, error, suffix, required, ...props }: FieldProps) {
  const describedBy = [hint ? `${id}-hint` : null, error ? `${id}-error` : null].filter(Boolean).join(' ') || undefined
  return (
    <div className="field">
      <label htmlFor={id}>{label}{required ? <span className="required-mark" aria-hidden="true"> *</span> : <span className="optional-mark">Optional</span>}</label>
      <div className="input-wrap">
        <input id={id} name={id} aria-describedby={describedBy} aria-invalid={error ? true : undefined} required={required} {...props} />
        {suffix && <span className="input-suffix">{suffix}</span>}
      </div>
      {hint && <p className="field-hint" id={`${id}-hint`}>{hint}</p>}
      {error && <p className="field-error" id={`${id}-error`}>{error}</p>}
    </div>
  )
}
