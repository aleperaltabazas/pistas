import { formatDay, statusOf, type Entry, type Status } from '../lib/archive'
import { Modal } from './Modal'

type Props = { entries: Entry[]; current: number; today: string; onClose: () => void }

const describe = (status: Status) =>
  status.type === 'done' ? `${status.points}/${status.max}` : status.type === 'started' ? 'En curso' : 'Sin jugar'

export function Calendar({ entries, current, today, onClose }: Props) {
  return (
    <Modal title="Puzzles anteriores" onClose={onClose}>
      {/* sin canción ni banda: serían la respuesta */}
      <ul className="archive">
        {entries.map(({ date, puzzle }) => {
          const status = statusOf(puzzle)
          return (
            <li key={puzzle.id}>
              <a href={`?n=${puzzle.number}`} aria-current={puzzle.number === current ? 'page' : undefined}>
                <b>#{puzzle.number}</b>
                <span>
                  {date === today ? 'Hoy' : formatDay(date)}
                  {puzzle.number === current && <small> · Jugando</small>}
                </span>
                <em className={status.type}>{describe(status)}</em>
              </a>
            </li>
          )
        })}
      </ul>
      <button className="primary" autoFocus onClick={onClose}>Cerrar</button>
    </Modal>
  )
}
