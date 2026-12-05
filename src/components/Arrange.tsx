import { useState } from 'react'
import { move, shuffleAway, swap } from '../lib/order'
import type { Album } from '../lib/source'
import { useSortable } from './useSortable'

type Props = { answer: number[]; albums: Record<number, Album>; onAnswer: (order: number[]) => void }

export function Arrange({ answer, albums, onAnswer }: Props) {
  const [order, setOrder] = useState(() => shuffleAway(answer))
  const [selected, setSelected] = useState<number | null>(null)
  const sort = useSortable((from, to) => {
    setSelected(null)
    setOrder((current) => move(current, from, to))
  })

  function tap(index: number) {
    if (sort.wasDrag()) return
    if (selected === null) return setSelected(index)
    setOrder(swap(order, selected, index))
    setSelected(null)
  }

  return (
    <>
      <h2>Del más viejo al más nuevo</h2>
      <p className="soft">Arrastrá, o tocá dos discos para intercambiarlos</p>
      <ol className={sort.sorting ? 'order sorting' : 'order'}>
        {order.map((id, i) => (
          <li key={id} {...sort.rowProps(i)}>
            <button data-index={i} aria-pressed={selected === i} onPointerDown={(e) => sort.start(e, i)} onClick={() => tap(i)}>
              <img src={albums[id].cover} alt="" draggable={false} />
              {albums[id].title}
              <span className="grip" aria-hidden="true">☰</span>
            </button>
          </li>
        ))}
      </ol>
      <div className="foot actions">
        <button className="primary" onClick={() => onAnswer(order)}>Responder</button>
      </div>
    </>
  )
}
