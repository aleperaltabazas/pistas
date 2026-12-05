import type { InputHTMLAttributes, ReactNode } from 'react'

export type Field = InputHTMLAttributes<HTMLInputElement> & { label: string }

type Props = { title: ReactNode; fields: Field[]; onAnswer: (values: string[]) => void; hint?: string }

export function Question({ title, fields, onAnswer, hint }: Props) {
  return (
    <form
      onSubmit={(event) => {
        event.preventDefault()
        const data = new FormData(event.currentTarget)
        onAnswer(fields.map((field) => String(data.get(field.label))))
        event.currentTarget.reset()
      }}
    >
      <h2>{title}</h2>
      <div className="fields">
        {fields.map(({ label, ...input }) => (
          <input key={label} name={label} aria-label={label} placeholder={label} required autoComplete="off" {...input} />
        ))}
      </div>
      {hint && <p className="soft">{hint}</p>}
      <div className="foot actions">
        <button className="primary">Responder</button>
      </div>
    </form>
  )
}
