import { useEffect, useState } from 'react'
import type { Catalog } from '../../src/lib/catalog.ts'
import type { Puzzle } from '../../src/lib/game.ts'
import { dateKey, numbering, type Schedule } from '../../src/lib/schedule.ts'
import { loadCatalog, loadPuzzles, loadSchedule, savePuzzles, saveSchedule } from './api.ts'
import { Calendar } from './Calendar.tsx'
import { emptyPuzzle } from './challenges.ts'
import { listPuzzles } from './list.ts'
import { PuzzleForm } from './PuzzleForm.tsx'

type Data = { puzzles: Puzzle[]; schedule: Schedule; catalog: Catalog }

export function App() {
  const [data, setData] = useState<Data>()
  const [error, setError] = useState<string>()
  const [tab, setTab] = useState<'puzzles' | 'calendar'>('puzzles')
  const [editing, setEditing] = useState<string | null>(null) // id guardado del puzzle abierto; null: uno nuevo
  const [draft, setDraft] = useState<Puzzle>(emptyPuzzle)
  const [saving, setSaving] = useState(false)
  const [filter, setFilter] = useState('')
  const [show, setShow] = useState({ assigned: true, past: false })
  const [today] = useState(() => dateKey(new Date()))

  useEffect(() => {
    Promise.all([loadPuzzles(), loadSchedule(), loadCatalog()]).then(([puzzles, schedule, catalog]) => setData({ puzzles, schedule, catalog }), (e) => setError(String(e)))
  }, [])

  if (error) return <p className="warn">{error}</p>
  if (!data) return <p>Cargando…</p>
  const { puzzles, schedule, catalog } = data
  const numbers = numbering(schedule)
  const saved = editing === null ? undefined : puzzles.find((p) => p.id === editing)
  const dirty = JSON.stringify(saved) !== JSON.stringify(draft)

  async function write(next: Partial<Data>) {
    setSaving(true)
    setError(undefined)
    try {
      if (next.puzzles) await savePuzzles(next.puzzles)
      if (next.schedule) await saveSchedule(next.schedule)
      setData({ ...data!, ...next })
      return true
    } catch (e) {
      setError(String(e))
      return false
    } finally {
      setSaving(false)
    }
  }

  const open = (id: string | null) => {
    if (dirty && !confirm('Hay cambios sin guardar. ¿Descartarlos?')) return
    setEditing(id)
    setDraft(id === null ? emptyPuzzle() : structuredClone(puzzles.find((p) => p.id === id)!))
    setTab('puzzles')
  }

  async function save() {
    const next = editing === null ? [...puzzles, draft] : puzzles.map((p) => (p.id === editing ? draft : p))
    // si cambió el id, las fechas siguen al puzzle
    const renamed = editing !== null && editing !== draft.id
    const nextSchedule = renamed ? Object.fromEntries(Object.entries(schedule).map(([day, id]) => [day, id === editing ? draft.id : id])) : undefined
    if (await write({ puzzles: next, ...(nextSchedule ? { schedule: nextSchedule } : {}) })) setEditing(draft.id)
  }

  async function remove() {
    const days = Object.entries(schedule).filter(([, id]) => id === editing).map(([day]) => day)
    const warning = days.length ? ` También se quita de las fechas: ${days.join(', ')}.` : ''
    if (!confirm(`¿Borrar ${editing}?${warning}`)) return
    const left = Object.fromEntries(Object.entries(schedule).filter(([, id]) => id !== editing))
    if (await write({ puzzles: puzzles.filter((p) => p.id !== editing), ...(days.length ? { schedule: left } : {}) })) {
      setEditing(null)
      setDraft(emptyPuzzle())
    }
  }

  const shown = listPuzzles(puzzles, schedule, today, show).filter((p) => `${p.song} ${p.band} ${p.id}`.toLowerCase().includes(filter.toLowerCase()))

  return (
    <>
      <header>
        <h1>Pistas · backoffice</h1>
        <nav>
          <button type="button" className={tab === 'puzzles' ? 'on' : ''} onClick={() => setTab('puzzles')}>Puzzles</button>
          <button type="button" className={tab === 'calendar' ? 'on' : ''} onClick={() => setTab('calendar')}>Calendario</button>
        </nav>
        <small>Escribe directo en public/puzzles.json y public/schedule.json</small>
      </header>
      {error && <p className="warn">{error}</p>}
      {tab === 'puzzles' ? (
        <main className="split">
          <aside>
            <button type="button" className="primary" onClick={() => open(null)}>+ Puzzle nuevo</button>
            <input placeholder="Filtrar" value={filter} onChange={(e) => setFilter(e.target.value)} />
            <label className="check">
              <input type="checkbox" checked={show.assigned} onChange={(e) => setShow({ ...show, assigned: e.target.checked })} />
              Mostrar puzzles asignados
            </label>
            <label className="check">
              <input type="checkbox" checked={show.past} disabled={!show.assigned} onChange={(e) => setShow({ ...show, past: e.target.checked })} />
              Mostrar puzzles pasados
            </label>
            {shown.map((p) => (
              <button type="button" key={p.id} className={`item${p.id === editing ? ' on' : ''}`} onClick={() => open(p.id)}>
                <b>{numbers[p.id] ? `#${numbers[p.id]}` : '—'}</b> {p.song} <small>{p.band}</small>
              </button>
            ))}
          </aside>
          <PuzzleForm
            key={editing ?? 'new'}
            puzzle={draft}
            others={puzzles.filter((p) => p.id !== editing)}
            catalog={catalog}
            isNew={editing === null}
            onChange={setDraft}
            onSave={save}
            onDelete={remove}
            saving={saving}
            dirty={dirty}
          />
        </main>
      ) : (
        <main>
          <Calendar puzzles={puzzles} schedule={schedule} saving={saving} onChange={(next) => write({ schedule: next })} onOpen={open} />
        </main>
      )}
    </>
  )
}
