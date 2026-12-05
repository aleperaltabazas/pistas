import { useState } from 'react'
import { shuffle } from '../lib/order'
import type { Album } from '../lib/source'

// Rangos de la entrada de cada tapa, en milisegundos
const DELAY = [0, 260] as const
const DURATION = [200, 420] as const

const between = ([min, max]: readonly [number, number]) => Math.round(min + Math.random() * (max - min))

type Props = { options: number[]; albums: Record<number, Album>; onAnswer: (id: number) => void }

export function DiscPicker({ options, albums, onAnswer }: Props) {
  // orden y tiempos se sortean una sola vez: elegir una tapa no los cambia
  const [tiles] = useState(() =>
    shuffle(options).map((id) => ({ id, style: { animationDelay: `${between(DELAY)}ms`, animationDuration: `${between(DURATION)}ms` } })),
  )
  const [selected, setSelected] = useState<number | null>(null)
  return (
    <>
      <h2>¿En qué disco salió?</h2>
      <div className="covers">
        {tiles.map(({ id, style }) => (
          <button key={id} style={style} aria-pressed={id === selected} onClick={() => setSelected(id)}>
            <img src={albums[id].cover} alt="" />
            {albums[id].title}
          </button>
        ))}
      </div>
      <div className="foot actions">
        <button className="primary" disabled={selected === null} onClick={() => onAnswer(selected!)}>Responder</button>
      </div>
    </>
  )
}
