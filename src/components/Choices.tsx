import { useState, type ReactNode } from 'react'
import { shuffle } from '../lib/order'

type Props = {
  title: ReactNode
  options: string[]
  /** Recibe la posición de la opción elegida en `options`, sin importar cómo se mostró */
  onAnswer: (index: number) => void
}

/** Una pregunta con opciones de texto, en orden al azar: se elige una y se responde */
export function Choices({ title, options, onAnswer }: Props) {
  // el orden se sortea una sola vez: elegir una opción no lo cambia
  const [shown] = useState(() => shuffle(options.map((text, index) => ({ text, index }))))
  const [selected, setSelected] = useState<number | null>(null)
  return (
    <>
      <h2>{title}</h2>
      <div className="choices">
        {shown.map(({ text, index }) => (
          <button key={index} aria-pressed={index === selected} onClick={() => setSelected(index)}>
            {text}
          </button>
        ))}
      </div>
      <div className="foot actions">
        <button className="primary" disabled={selected === null} onClick={() => onAnswer(selected!)}>Responder</button>
      </div>
    </>
  )
}
