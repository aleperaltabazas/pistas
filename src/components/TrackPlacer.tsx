import { useState } from 'react'
import { useDropOnSlot } from './useDropOnSlot'

// Anchos de los renglones borrosos: son relleno, no los títulos reales
const WIDTHS = [92, 64, 118, 80, 70, 104, 88, 76]

type Props = { song: string; count: number; onAnswer: (position: number) => void }

export function TrackPlacer({ song, count, onAnswer }: Props) {
  // sin lugar de entrada: así nadie acierta por no tocar nada
  const [position, setPosition] = useState<number | null>(null)
  const drag = useDropOnSlot(setPosition)
  const card = (
    <>
      {song}
      <span className="grip">☰</span>
    </>
  )

  return (
    <>
      <h2>¿En qué lugar del disco va?</h2>
      <p className="soft">Arrastrá la canción hasta su lugar, o tocá un lugar</p>
      {/* el hueco se mantiene al ubicarla, para que la lista no salte */}
      <div className="loose">
        {position === null && (
          <button className={drag.lifted ? 'song lifted' : 'song'} style={drag.style} aria-label={`Canción sin ubicar: ${song}`} onPointerDown={drag.start}>
            {card}
          </button>
        )}
      </div>
      <ol className="tracks">
        {Array.from({ length: count }, (_, i) => {
          const mine = i === position
          return (
            <li key={i}>
              <b>{i + 1}</b>
              {/* el lugar queda fijo; lo que se arrastra es el botón */}
              <div className="slot" data-slot={i}>
                <button
                  className={[mine && 'song', mine && drag.lifted && 'lifted', drag.over === i && 'over'].filter(Boolean).join(' ')}
                  style={mine ? drag.style : undefined}
                  aria-label={mine ? `Lugar ${i + 1}: ${song}` : `Lugar ${i + 1}`}
                  onPointerDown={mine ? drag.start : undefined}
                  onClick={() => drag.wasDrag() || setPosition(i)}
                >
                  {mine ? card : <span className="blurred" style={{ width: WIDTHS[i % WIDTHS.length] }} />}
                </button>
              </div>
            </li>
          )
        })}
      </ol>
      <div className="foot actions">
        <button className="primary" disabled={position === null} onClick={() => onAnswer(position! + 1)}>Responder</button>
      </div>
    </>
  )
}
