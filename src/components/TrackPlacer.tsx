import { useState } from 'react'
import { useDrag } from './useDrag'

// Anchos de los renglones borrosos: son relleno, no los títulos reales
const WIDTHS = [92, 64, 118, 80, 70, 104, 88, 76]

type Props = { song: string; count: number; onAnswer: (position: number) => void }

export function TrackPlacer({ song, count, onAnswer }: Props) {
  const [position, setPosition] = useState(0)
  const drag = useDrag((_, to) => setPosition(to))
  return (
    <>
      <h2>¿En qué lugar del disco va?</h2>
      <p className="soft">Arrastrá la canción o tocá un lugar</p>
      <ol className="tracks">
        {Array.from({ length: count }, (_, i) => {
          const mine = i === position
          return (
            <li key={i}>
              <button
                data-index={i}
                className={mine ? 'mine' : ''}
                aria-label={mine ? `Lugar ${i + 1}: ${song}` : `Lugar ${i + 1}`}
                onPointerDown={mine ? (e) => drag.start(e, i) : undefined}
                onClick={() => drag.wasDrag() || setPosition(i)}
              >
                <b>{i + 1}</b>
                {mine ? <>{song}<span className="grip">☰</span></> : <span className="blurred" style={{ width: WIDTHS[i % WIDTHS.length] }} />}
              </button>
            </li>
          )
        })}
      </ol>
      <div className="foot actions">
        <button className="primary" onClick={() => onAnswer(position + 1)}>Responder</button>
      </div>
    </>
  )
}
