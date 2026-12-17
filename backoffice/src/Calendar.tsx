import { useState } from 'react'
import type { Puzzle } from '../../src/lib/game.ts'
import { Select } from './Select.tsx'
import { dateKey, numbering, type Schedule } from '../../src/lib/schedule.ts'

const MONTHS = ['enero', 'febrero', 'marzo', 'abril', 'mayo', 'junio', 'julio', 'agosto', 'septiembre', 'octubre', 'noviembre', 'diciembre']
const DAYS = ['lun', 'mar', 'mié', 'jue', 'vie', 'sáb', 'dom']

type Props = { puzzles: Puzzle[]; schedule: Schedule; onChange: (schedule: Schedule) => void; onOpen: (id: string) => void; saving: boolean }

export function Calendar({ puzzles, schedule, onChange, onOpen, saving }: Props) {
  const [today] = useState(() => dateKey(new Date()))
  const [month, setMonth] = useState(() => new Date(new Date().getFullYear(), new Date().getMonth(), 1))
  const [selected, setSelected] = useState<string>()
  const numbers = numbering(schedule)
  const byId = new Map(puzzles.map((p) => [p.id, p]))
  const unscheduled = puzzles.filter((p) => !Object.values(schedule).includes(p.id))

  const first = (month.getDay() + 6) % 7 // lunes primero
  const count = new Date(month.getFullYear(), month.getMonth() + 1, 0).getDate()
  const days = [...Array(first).fill(undefined), ...Array.from({ length: count }, (_, i) => dateKey(new Date(month.getFullYear(), month.getMonth(), i + 1)))]
  const shift = (n: number) => setMonth(new Date(month.getFullYear(), month.getMonth() + n, 1))

  const assign = (day: string, id: string) => {
    const next = { ...schedule }
    if (id) next[day] = id
    else delete next[day]
    onChange(next)
  }
  const id = selected ? schedule[selected] : undefined

  return (
    <div className="calendar">
      <div className="bar">
        <button type="button" onClick={() => shift(-1)}>←</button>
        <h2>{MONTHS[month.getMonth()]} {month.getFullYear()}</h2>
        <button type="button" onClick={() => shift(1)}>→</button>
      </div>
      <div className="days">
        {DAYS.map((d) => <b key={d}>{d}</b>)}
        {days.map((day, i) =>
          day === undefined ? <span key={i} /> : (
            <button
              type="button"
              key={day}
              className={`day${schedule[day] ? ' set' : ''}${day === today ? ' today' : ''}${day === selected ? ' selected' : ''}${schedule[day] && !byId.has(schedule[day]) ? ' broken' : ''}`}
              onClick={() => setSelected(day)}
            >
              <small>{Number(day.slice(8))}</small>
              {schedule[day] && <span><b>#{numbers[schedule[day]]}</b> {byId.get(schedule[day])?.song ?? '¿falta el puzzle?'}</span>}
            </button>
          ),
        )}
      </div>

      {selected && (
        <div className="panel">
          <h3>{selected}{selected === today ? ' (hoy)' : ''}</h3>
          <label className="field">
            <span>Puzzle de ese día</span>
            <Select
              label="Puzzle de ese día"
              disabled={saving}
              options={[...unscheduled, ...puzzles.filter((p) => numbers[p.id])].map((p) => ({ value: p.id, label: `${p.song} · ${p.band}`, hint: numbers[p.id] ? `#${numbers[p.id]}` : 'sin fecha' }))}
              value={id ?? null}
              placeholder="— ninguno —"
              onChange={(next) => assign(selected, next)}
              onClear={() => assign(selected, '')}
            />
          </label>
          {id && byId.has(id) && <button type="button" onClick={() => onOpen(id)}>Editar este puzzle</button>}
          <p className="help">Mover o quitar una fecha renumera los puzzles que vienen después (#N).</p>
        </div>
      )}

      <section>
        <h3>Sin fecha ({unscheduled.length})</h3>
        {unscheduled.map((p) => (
          <div className="row" key={p.id}>
            <span>{p.song} · {p.band}</span>
            {selected && !schedule[selected] && <button type="button" onClick={() => assign(selected, p.id)}>Poner el {selected}</button>}
            <button type="button" onClick={() => onOpen(p.id)}>Editar</button>
          </div>
        ))}
      </section>
    </div>
  )
}
