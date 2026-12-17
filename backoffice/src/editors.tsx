import { useEffect, useState, type ReactNode } from 'react'
import type { Challenge } from '../../src/lib/game.ts'
import type { Context } from './challenges.ts'
import { albumTracks } from './itunes.ts'
import { Select } from './Select.tsx'

type Of<T extends Challenge['type']> = Extract<Challenge, { type: T }>
type Props<T extends Challenge['type']> = { value: Of<T>; ctx: Context; onChange: (value: Of<T>) => void }

const lines = (text: string) => text.split('\n')
const toNumber = (text: string) => (text === '' ? 0 : Number(text))

function Field({ label, children }: { label: string; children: ReactNode }) {
  return (
    <label className="field">
      <span>{label}</span>
      {children}
    </label>
  )
}

const Number_ = ({ value, onChange, ...rest }: { value: number; onChange: (n: number) => void; min?: number; max?: number }) => (
  <input type="number" value={value || ''} onChange={(e) => onChange(toNumber(e.target.value))} {...rest} />
)

/** Discos de la banda más los que el desafío ya trae y el catálogo no conoce */
function albumRows(ctx: Context, extra: number[]) {
  const known = new Set(ctx.albums.map((album) => album.itunesId))
  return [
    ...ctx.albums.map((album) => ({ id: album.itunesId, label: `${album.title} (${album.year})` })),
    ...extra.filter((id) => !known.has(id)).map((id) => ({ id, label: `disco ${id} (fuera del catálogo)` })),
  ]
}

export function DiscEditor({ value, ctx, onChange }: Props<'disc'>) {
  const toggle = (id: number) =>
    onChange({ ...value, options: value.options.includes(id) ? value.options.filter((o) => o !== id) : [...value.options, id].sort((a, b) => a - b) })
  return (
    <div>
      <p className="help">Tildá las opciones y marcá cuál es la respuesta.</p>
      {albumRows(ctx, value.options).map(({ id, label }) => (
        <div className="row" key={id}>
          <input type="checkbox" checked={value.options.includes(id)} onChange={() => toggle(id)} />
          <input
            type="radio"
            name="disc-answer"
            checked={value.answer === id}
            onChange={() => onChange({ ...value, answer: id, options: value.options.includes(id) ? value.options : [...value.options, id].sort((a, b) => a - b) })}
          />
          <span>{label}</span>
        </div>
      ))}
    </div>
  )
}

export function YearEditor({ value, onChange }: Props<'year'>) {
  return (
    <div className="grid">
      <Field label="Año">
        <Number_ value={value.answer} onChange={(answer) => onChange({ ...value, answer })} />
      </Field>
      <Field label="Margen (por defecto 5)">
        <Number_ value={value.margin ?? 0} min={1} onChange={(margin) => onChange({ type: 'year', answer: value.answer, ...(margin ? { margin } : {}) })} />
      </Field>
    </div>
  )
}

export function TrackNumberEditor({ value, onChange }: Props<'trackNumber'>) {
  return (
    <Field label="Número de tema en el disco">
      <Number_ value={value.answer} min={1} onChange={(answer) => onChange({ ...value, answer })} />
    </Field>
  )
}

export function ArrangeEditor({ value, ctx, onChange }: Props<'arrange'>) {
  const year = (id: number) => ctx.albums.find((album) => album.itunesId === id)?.year ?? Infinity
  const toggle = (id: number) => {
    const next = value.answer.includes(id) ? value.answer.filter((o) => o !== id) : [...value.answer, id]
    onChange({ ...value, answer: next.sort((a, b) => year(a) - year(b)) })
  }
  const years = value.answer.map(year)
  return (
    <div>
      <p className="help">Tildá los discos; se ordenan solos del más viejo al más nuevo.</p>
      {albumRows(ctx, value.answer).map(({ id, label }) => (
        <div className="row" key={id}>
          <input type="checkbox" checked={value.answer.includes(id)} onChange={() => toggle(id)} />
          <span>{label}</span>
          {value.answer.includes(id) && <b>{value.answer.indexOf(id) + 1}º</b>}
        </div>
      ))}
      {new Set(years).size < years.length && <p className="warn">Hay discos del mismo año: el orden tendría más de una respuesta válida.</p>}
    </div>
  )
}

export function AnotherSongEditor({ value, onChange }: Props<'anotherSong'>) {
  return (
    <Field label="Canciones válidas (una por línea). Vacío: se toman los temas del disco desde iTunes">
      <textarea rows={3} value={value.answers.join('\n')} onChange={(e) => onChange({ ...value, answers: lines(e.target.value).filter((l) => l.trim()) })} />
    </Field>
  )
}

export function FirstSongEditor({ value, ctx, onChange }: Props<'firstSong'>) {
  const [a1, b1] = value.songs ?? ['', '']
  const songs = ctx.songs.map((song) => ({ value: song, label: song }))
  const set = (songs: [string, string]) => onChange({ type: 'firstSong', ...(songs[0] || songs[1] ? { songs } : {}) })
  return (
    <div>
      <p className="help">Dejá las dos vacías para que se sorteen. Los años salen del catálogo.</p>
      <div className="grid">
        <Field label="Canción 1"><Select label="Canción 1" options={songs} value={a1 || null} onChange={(song) => set([song, b1])} onClear={() => set(['', b1])} /></Field>
        <Field label="Canción 2"><Select label="Canción 2" options={songs} value={b1 || null} onChange={(song) => set([a1, song])} onClear={() => set([a1, ''])} /></Field>
      </div>
    </div>
  )
}

export function SingerEditor({ value, onChange }: Props<'singer'>) {
  return (
    <div>
      <Field label="Nombres (uno por línea)">
        <textarea rows={4} value={value.options.join('\n')} onChange={(e) => onChange({ ...value, options: lines(e.target.value) })} />
      </Field>
      <Field label="Quién canta esta canción">
        <Select
          label="Quién canta"
          options={value.options.filter((o) => o.trim()).map((o) => ({ value: o, label: o }))}
          value={value.answer || null}
          onChange={(answer) => onChange({ ...value, answer })}
        />
      </Field>
    </div>
  )
}

const NOTES = ['Do', 'Do#', 'Re', 'Re#', 'Mi', 'Fa', 'Fa#', 'Sol', 'Sol#', 'La', 'La#', 'Si', 'Reb', 'Mib', 'Solb', 'Lab', 'Sib']

export function KeyEditor({ value, onChange }: Props<'key'>) {
  return (
    <div className="grid">
      <Field label="Nota">
        <select value={value.tonic} onChange={(e) => onChange({ ...value, tonic: e.target.value })}>
          {NOTES.map((note) => <option key={note}>{note}</option>)}
        </select>
      </Field>
      <Field label="Modo">
        <select value={value.mode} onChange={(e) => onChange({ ...value, mode: e.target.value as 'major' | 'minor' })}>
          <option value="major">Mayor</option>
          <option value="minor">Menor</option>
        </select>
      </Field>
    </div>
  )
}

export function BpmEditor({ value, onChange }: Props<'bpm'>) {
  return (
    <div className="grid">
      <Field label="BPM (40 a 220)"><Number_ value={value.answer} min={40} max={220} onChange={(answer) => onChange({ ...value, answer })} /></Field>
      <Field label="Margen (por defecto 30)">
        <Number_ value={value.margin ?? 0} min={4} onChange={(margin) => onChange({ type: 'bpm', answer: value.answer, ...(margin ? { margin } : {}) })} />
      </Field>
    </div>
  )
}

type TrackRow = { id: number; name: string; album: string }

/** Canciones de los discos de la banda, para elegir opciones por ID de iTunes */
function useBandTracks(ctx: Context, extra: number[]) {
  const [state, setState] = useState<{ rows: TrackRow[]; error?: string; loading: boolean }>({ rows: [], loading: true })
  const key = ctx.albums.map((album) => album.itunesId).join(',')
  useEffect(() => {
    let live = true
    Promise.all(ctx.albums.map(async (album) => (await albumTracks(album.itunesId)).map((t) => ({ id: t.trackId, name: t.trackName, album: album.title }))))
      .then((groups) => live && setState({ rows: groups.flat(), loading: false }))
      .catch((error) => live && setState({ rows: [], error: String(error), loading: false }))
    return () => {
      live = false
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [key])
  const known = new Set(state.rows.map((row) => row.id))
  const rows = [...state.rows, ...extra.filter((id) => !known.has(id)).map((id) => ({ id, name: `canción ${id}`, album: 'fuera del catálogo' }))]
  return { ...state, rows }
}

export function SameScaleEditor({ value, ctx, onChange }: Props<'sameScale'>) {
  const { rows, loading, error } = useBandTracks(ctx, value.options)
  const [filter, setFilter] = useState('')
  const set = (options: number[], answer: number[]) =>
    onChange({ ...value, options, answer: answer.filter((id) => options.includes(id)) })
  const toggleOption = (id: number) => set(value.options.includes(id) ? value.options.filter((o) => o !== id) : [...value.options, id], value.answer)
  const toggleAnswer = (id: number) =>
    value.answer.includes(id)
      ? set(value.options, value.answer.filter((o) => o !== id))
      : set(value.options.includes(id) ? value.options : [...value.options, id], [...value.answer, id])
  const shown = rows.filter((row) => !ctx.trackId || row.id !== ctx.trackId).filter((row) => `${row.name} ${row.album}`.toLowerCase().includes(filter.toLowerCase()))
  return (
    <div>
      <p className="help">
        Opción: aparece en la lista. Misma escala: es de la tonalidad de la canción (o su relativo). La canción del puzzle va de referencia y no se lista. La escala se confirma a mano, no se deduce.
      </p>
      <input placeholder="Filtrar canciones" value={filter} onChange={(e) => setFilter(e.target.value)} />
      {loading && <p className="help">Cargando canciones de iTunes…</p>}
      {error && <p className="warn">{error}</p>}
      <div className="scroll">
        <div className="row head"><span>Opción</span><span>Misma escala</span></div>
        {shown.map((row) => (
          <div className="row" key={row.id}>
            <input type="checkbox" checked={value.options.includes(row.id)} onChange={() => toggleOption(row.id)} />
            <input type="checkbox" checked={value.answer.includes(row.id)} onChange={() => toggleAnswer(row.id)} />
            <span>{row.name} <small>· {row.album}</small></span>
          </div>
        ))}
      </div>
      <p className="help">{value.options.length} opciones, {value.answer.length} correctas</p>
    </div>
  )
}

export function LyricsEditor({ value, onChange }: Props<'lyrics'>) {
  return (
    <Field label="Versos en orden correcto, uno por línea. Lo que va entre [corchetes] se ve borroso">
      <textarea rows={6} value={value.verses.join('\n')} onChange={(e) => onChange({ ...value, verses: lines(e.target.value) })} />
    </Field>
  )
}

export function VerseEditor({ value, onChange }: Props<'verse'>) {
  return (
    <div>
      <Field label="Antes del hueco"><input value={value.before} onChange={(e) => onChange({ ...value, before: e.target.value })} /></Field>
      <Field label="Palabra (una sola)"><input value={value.answer} onChange={(e) => onChange({ ...value, answer: e.target.value })} /></Field>
      <Field label="Después del hueco"><input value={value.after} onChange={(e) => onChange({ ...value, after: e.target.value })} /></Field>
    </div>
  )
}

export function TriviaEditor({ value, onChange }: Props<'trivia'>) {
  const options = value.options
  return (
    <div>
      <Field label="Pregunta (admite Markdown en línea)"><input value={value.question} onChange={(e) => onChange({ ...value, question: e.target.value })} /></Field>
      <p className="help">Opciones: marcá la correcta.</p>
      {options.map((option, i) => (
        <div className="row" key={i}>
          <input type="radio" name="trivia-answer" checked={value.answer === i} onChange={() => onChange({ ...value, answer: i })} />
          <input value={option} onChange={(e) => onChange({ ...value, options: options.map((o, j) => (j === i ? e.target.value : o)) })} />
          <button type="button" disabled={options.length <= 2} onClick={() => onChange({ ...value, options: options.filter((_, j) => j !== i), answer: value.answer === i ? 0 : value.answer > i ? value.answer - 1 : value.answer })}>✕</button>
        </div>
      ))}
      <button type="button" onClick={() => onChange({ ...value, options: [...options, ''] })}>+ opción</button>
      <Field label="Aclaración al responder (opcional)">
        <input value={value.note ?? ''} onChange={(e) => onChange({ type: 'trivia', question: value.question, options, answer: value.answer, ...(e.target.value ? { note: e.target.value } : {}) })} />
      </Field>
    </div>
  )
}

export function LightningEditor({ value, onChange }: Props<'lightning'>) {
  const set = (i: number, patch: Partial<Of<'lightning'>['questions'][number]>) =>
    onChange({ ...value, questions: value.questions.map((q, j) => (j === i ? { ...q, ...patch } : q)) })
  return (
    <div>
      <p className="help">Entre 3 y 5 preguntas de dos opciones. Marcá la correcta.</p>
      {value.questions.map((q, i) => (
        <fieldset key={i}>
          <legend>Pregunta {i + 1}</legend>
          <input placeholder="Pregunta (Markdown en línea)" value={q.question} onChange={(e) => set(i, { question: e.target.value })} />
          {([0, 1] as const).map((n) => (
            <div className="row" key={n}>
              <input type="radio" name={`lightning-${i}`} checked={q.answer === n} onChange={() => set(i, { answer: n })} />
              <input value={q.options[n]} onChange={(e) => set(i, { options: n === 0 ? [e.target.value, q.options[1]] : [q.options[0], e.target.value] })} />
            </div>
          ))}
          <button type="button" disabled={value.questions.length <= 3} onClick={() => onChange({ ...value, questions: value.questions.filter((_, j) => j !== i) })}>Quitar pregunta</button>
        </fieldset>
      ))}
      <button type="button" disabled={value.questions.length >= 5} onClick={() => onChange({ ...value, questions: [...value.questions, { question: '', options: ['', ''], answer: 0 }] })}>
        + pregunta
      </button>
    </div>
  )
}

export function ChallengeEditor({ value, ctx, onChange }: { value: Challenge; ctx: Context; onChange: (value: Challenge) => void }) {
  const props = { ctx, onChange: onChange as never, value: value as never }
  switch (value.type) {
    case 'disc': return <DiscEditor {...props} />
    case 'year': return <YearEditor {...props} />
    case 'trackNumber': return <TrackNumberEditor {...props} />
    case 'arrange': return <ArrangeEditor {...props} />
    case 'anotherSong': return <AnotherSongEditor {...props} />
    case 'key': return <KeyEditor {...props} />
    case 'sameScale': return <SameScaleEditor {...props} />
    case 'lyrics': return <LyricsEditor {...props} />
    case 'verse': return <VerseEditor {...props} />
    case 'bpm': return <BpmEditor {...props} />
    case 'firstSong': return <FirstSongEditor {...props} />
    case 'singer': return <SingerEditor {...props} />
    case 'trivia': return <TriviaEditor {...props} />
    case 'lightning': return <LightningEditor {...props} />
  }
}
