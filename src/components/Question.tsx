import type { InputHTMLAttributes, ReactNode } from 'react'

export type Field = InputHTMLAttributes<HTMLInputElement> & { label: string }

type Props = { title: string; fields: Field[]; onAnswer: (values: string[]) => void; children?: ReactNode }

export function Question({ title, fields, onAnswer, children }: Props) {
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
      {fields.map(({ label, ...input }, index) => (
        <input key={label} name={label} aria-label={label} placeholder={label} required autoComplete="off" autoFocus={index === 0} {...input} />
      ))}
      <button>Responder</button> {children}
    </form>
  )
}
