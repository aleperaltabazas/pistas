import { useState } from 'react'
import type { ReactNode } from 'react'
import { CHALLENGE_MAX } from '../lib/game'

// Punto de partida fijo, igual para todos los puzzles, para que no sugiera la respuesta
const START = '2000'

export function YearPicker({ title, onAnswer }: { title: ReactNode; onAnswer: (year: number) => void }) {
  const [year, setYear] = useState(START)
  const step = (delta: number) => setYear(String(Number(year || START) + delta))
  return (
    <form
      onSubmit={(event) => {
        event.preventDefault()
        onAnswer(Number(year))
      }}
    >
      <h2>{title}</h2>
      <div className="year">
        <button type="button" aria-label="Restar un año" onClick={() => step(-1)}>−</button>
        <input aria-label="Año" inputMode="numeric" pattern="[0-9]{4}" maxLength={4} required value={year}
          onChange={(event) => setYear(event.target.value.replace(/\D/g, ''))} />
        <button type="button" aria-label="Sumar un año" onClick={() => step(1)}>+</button>
      </div>
      <p className="soft">Podés escribirlo. Exacto vale {CHALLENGE_MAX}; cuanto más cerca, más puntos.</p>
      <div className="foot actions">
        <button className="primary">Responder</button>
      </div>
    </form>
  )
}
