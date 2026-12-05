import { useState } from 'react'
import { shuffle } from '../lib/order'
import type { Album } from '../lib/source'

type Props = { options: number[]; albums: Record<number, Album>; onAnswer: (id: number) => void }

export function DiscPicker({ options, albums, onAnswer }: Props) {
  const [shuffled] = useState(() => shuffle(options))
  const [selected, setSelected] = useState<number | null>(null)
  return (
    <>
      <h2>¿En qué disco salió?</h2>
      <div className="covers">
        {shuffled.map((id) => (
          <button key={id} aria-pressed={id === selected} onClick={() => setSelected(id)}>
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
