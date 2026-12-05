import { useState } from 'react'
import { move } from '../lib/order'
import { useSortable } from './useSortable'

// Anchos de los renglones borrosos: son relleno, no los títulos reales
const WIDTHS = [92, 64, 118, 80, 70, 104, 88, 76]
const SONG = -1

type Props = { song: string; count: number; onAnswer: (position: number) => void }

export function TrackPlacer({ song, count, onAnswer }: Props) {
  // renglones en orden: la canción y el relleno
  const [rows, setRows] = useState(() => [SONG, ...Array.from({ length: count - 1 }, (_, i) => i)])
  const position = rows.indexOf(SONG)
  const place = (from: number, to: number) => setRows((current) => move(current, from, to))
  const sort = useSortable(place)

  return (
    <>
      <h2>¿En qué lugar del disco va?</h2>
      <p className="soft">Arrastrá la canción o tocá un lugar</p>
      <ol className={sort.sorting ? 'tracks sorting' : 'tracks'}>
        {rows.map((row, i) => {
          const mine = row === SONG
          const { className, style } = sort.rowProps(i)
          return (
            // el lugar y su número quedan fijos; lo que se mueve es el renglón
            <li key={i}>
              <b>{i + 1}</b>
              <button
                data-index={i}
                className={`${mine ? 'mine' : ''} ${className}`}
                style={style}
                aria-label={mine ? `Lugar ${i + 1}: ${song}` : `Lugar ${i + 1}`}
                onPointerDown={mine ? (e) => sort.start(e, i) : undefined}
                onClick={() => sort.wasDrag() || place(position, i)}
              >
                {mine ? <>{song}<span className="grip">☰</span></> : <span className="blurred" style={{ width: WIDTHS[row % WIDTHS.length] }} />}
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
