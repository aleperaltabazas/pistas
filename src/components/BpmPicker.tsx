import { useState, type ReactNode } from 'react'
import { BPM_TOLERANCE, CHALLENGE_MAX } from '../lib/game'

// Punto de partida fijo, igual para todos los puzzles, para que no sugiera la respuesta
const START = '120'
const STEP = 5

export function BpmPicker({ title, onAnswer }: { title: ReactNode; onAnswer: (bpm: number) => void }) {
  const [bpm, setBpm] = useState(START)
  const step = (delta: number) => setBpm(String(Math.max(1, Number(bpm || START) + delta)))
  return (
    <form
      onSubmit={(event) => {
        event.preventDefault()
        onAnswer(Number(bpm))
      }}
    >
      <h2>{title}</h2>
      <div className="year">
        <button type="button" aria-label={`Restar ${STEP} BPM`} onClick={() => step(-STEP)}>−</button>
        <input aria-label="BPM" inputMode="numeric" pattern="[0-9]{2,3}" maxLength={3} required value={bpm}
          onChange={(event) => setBpm(event.target.value.replace(/\D/g, ''))} />
        <button type="button" aria-label={`Sumar ${STEP} BPM`} onClick={() => step(STEP)}>+</button>
      </div>
      <p className="soft">Podés escribirlo. A {BPM_TOLERANCE} BPM o menos de diferencia vale {CHALLENGE_MAX}; cuanto más cerca, más puntos.</p>
      <div className="foot actions">
        <button className="primary">Responder</button>
      </div>
    </form>
  )
}
