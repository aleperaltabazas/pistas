import type { Album } from '../lib/source'

export function Timeline({ order, albums }: { order: number[]; albums: Record<number, Album> }) {
  return (
    <ol className="timeline" aria-label="Orden correcto">
      {order.map((id, i) => (
        <li key={id}>
          <b>{i + 1}</b>
          <img src={albums[id].cover} alt="" />
          <span>{albums[id].title}</span>
        </li>
      ))}
    </ol>
  )
}
