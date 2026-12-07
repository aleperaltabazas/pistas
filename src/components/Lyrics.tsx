import { useState } from 'react'
import { parseVerse } from '../lib/game'
import { move, shuffleAway, swap } from '../lib/order'
import { useSortable } from './useSortable'

type Props = { verses: string[]; onAnswer: (order: string[]) => void }

/** Versos desordenados que se arrastran, o se tocan de a dos para intercambiarlos */
export function Lyrics({ verses, onAnswer }: Props) {
  // los versos pueden repetirse: se ordenan por posición
  const [order, setOrder] = useState(() => shuffleAway(verses.map((text, id) => ({ text, id }))))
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
      <h2>Ordená los versos</h2>
      <p className="soft">Arrastrá, o tocá dos versos para intercambiarlos</p>
      <ol className={sort.sorting ? 'order lines sorting' : 'order lines'}>
        {order.map(({ text, id }, i) => (
          <li key={id} {...sort.rowProps(i)}>
            <button data-index={i} aria-pressed={selected === i} onPointerDown={(e) => sort.start(e, i)} onClick={() => tap(i)}>
              <span>
                {parseVerse(text).map((part, j) => (part.blurred ? <span key={j} className="blur">{part.text}</span> : part.text))}
              </span>
              <span className="grip" aria-hidden="true">☰</span>
            </button>
          </li>
        ))}
      </ol>
      <div className="foot actions">
        <button className="primary" onClick={() => onAnswer(order.map((verse) => verse.text))}>Responder</button>
      </div>
    </>
  )
}
