import { useState } from 'react'

function shuffle(items: string[]) {
  let shuffled: string[]
  do shuffled = [...items].sort(() => Math.random() - 0.5)
  while (items.length > 1 && shuffled.every((item, i) => item === items[i]))
  return shuffled
}

export function Arrange({ answer, onAnswer }: { answer: string[]; onAnswer: (order: string[]) => void }) {
  const [order, setOrder] = useState(() => shuffle(answer))

  function move(index: number, step: number) {
    const next = [...order]
    ;[next[index], next[index + step]] = [next[index + step], next[index]]
    setOrder(next)
  }

  return (
    <>
      <h2>Ordená del más viejo al más nuevo</h2>
      <ol>
        {order.map((disc, i) => (
          <li key={disc} data-disc={disc}>
            {disc}
            <button aria-label={`Subir ${disc}`} disabled={i === 0} onClick={() => move(i, -1)}>↑</button>
            <button aria-label={`Bajar ${disc}`} disabled={i === order.length - 1} onClick={() => move(i, 1)}>↓</button>
          </li>
        ))}
      </ol>
      <button onClick={() => onAnswer(order)}>Responder</button>
    </>
  )
}
