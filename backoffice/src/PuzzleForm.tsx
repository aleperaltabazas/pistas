import { useEffect, useMemo, useRef, useState } from 'react'
import { Select, SearchPick, type Option } from './Select.tsx'
import type { Catalog } from '../../src/lib/catalog.ts'
import { isSame, normalize, type Challenge, type Clip, type Puzzle } from '../../src/lib/game.ts'
import { blank, TYPES, type Context } from './challenges.ts'
import { ChallengeEditor, TriviaEditor } from './editors.tsx'
import { albumTracks, trackById, type ItunesTrack } from './itunes.ts'
import { makeId, puzzleErrors } from './validate.ts'

type Entry = { band: string; song: string; album: string; albumId: number; year: number }

const flatten = (catalog: Catalog): Entry[] =>
  catalog.flatMap((artist) =>
    artist.albums.flatMap((album) => album.songs.map((song) => ({ band: artist.band, song, album: album.title, albumId: album.itunesId, year: album.year }))),
  )

function SongPicker({ entries, onPick }: { entries: Entry[]; onPick: (entry: Entry) => void }) {
  const search = (query: string): Option<number>[] => {
    const key = normalize(query)
    if (!key) return []
    return entries
      .map((entry, value) => ({ entry, value }))
      .filter(({ entry }) => normalize(`${entry.band} ${entry.song}`).includes(key))
      .slice(0, 30)
      .map(({ entry, value }) => ({ value, label: `${entry.song} · ${entry.band}`, hint: `${entry.album} (${entry.year})` }))
  }
  return <SearchPick search={search} onPick={(i) => onPick(entries[i])} placeholder="Buscar en el catálogo: banda o canción" />
}

const CLIP_LABELS = ['Inicial', 'Pista 1', 'Pista 2', 'Pista 3']

function Clips({ clips, previewUrl, onChange }: { clips: Clip[]; previewUrl?: string; onChange: (clips: Clip[]) => void }) {
  const audio = useRef<HTMLAudioElement>(null)
  const timer = useRef<number>(undefined)
  const [duration, setDuration] = useState<number>()
  const [playing, setPlaying] = useState<number>()
  useEffect(() => () => clearTimeout(timer.current), [])

  const stop = () => {
    clearTimeout(timer.current)
    audio.current?.pause()
    setPlaying(undefined)
  }
  const play = (i: number) => {
    const el = audio.current
    if (!el) return
    if (playing === i) return stop()
    stop()
    const { start, end } = clips[i]
    el.currentTime = start
    el.play().then(() => {
      setPlaying(i)
      timer.current = window.setTimeout(stop, Math.max(0, (end - start) * 1000))
    }, () => setPlaying(undefined))
  }
  const set = (i: number, patch: Partial<Clip>) => onChange(clips.map((c, j) => (j === i ? { ...c, ...patch } : c)))
  const num = (text: string) => (text === '' ? 0 : Number(text))

  return (
    <div>
      {previewUrl && <audio ref={audio} src={previewUrl} preload="auto" onLoadedMetadata={(e) => setDuration(e.currentTarget.duration)} onEnded={() => setPlaying(undefined)} />}
      {duration !== undefined && <p className="help">El preview dura {duration.toFixed(1)} s</p>}
      {clips.map((clip, i) => (
        <div className="row clip" key={i}>
          <b>{CLIP_LABELS[i]}</b>
          <input type="number" step="0.1" min={0} max={30} value={clip.start} onChange={(e) => set(i, { start: num(e.target.value) })} aria-label={`${CLIP_LABELS[i]} inicio`} />
          <span>a</span>
          <input type="number" step="0.1" min={0} max={30} value={clip.end} onChange={(e) => set(i, { end: num(e.target.value) })} aria-label={`${CLIP_LABELS[i]} fin`} />
          <small>{Math.max(0, clip.end - clip.start).toFixed(1)} s</small>
          <button type="button" disabled={!previewUrl || !(clip.end > clip.start)} onClick={() => play(i)}>{playing === i ? '⏸' : '▶'}</button>
        </div>
      ))}
    </div>
  )
}

type Props = {
  puzzle: Puzzle
  others: Puzzle[]
  catalog: Catalog
  isNew: boolean
  onChange: (puzzle: Puzzle) => void
  onSave: () => void
  onDelete: () => void
  saving: boolean
  dirty: boolean
}

export function PuzzleForm({ puzzle, others, catalog, isNew, onChange, onSave, onDelete, saving, dirty }: Props) {
  const entries = useMemo(() => flatten(catalog), [catalog])
  const [track, setTrack] = useState<ItunesTrack>()
  const [trackError, setTrackError] = useState<string>()
  const trackId = puzzle.source.itunesId

  useEffect(() => {
    setTrack(undefined)
    setTrackError(undefined)
    if (!trackId) return
    let live = true
    trackById(trackId).then((t) => live && (t ? setTrack(t) : setTrackError(`iTunes no conoce el tema ${trackId}`)), (e) => live && setTrackError(String(e)))
    return () => { live = false }
  }, [trackId])

  const artist = catalog.find((a) => isSame(a.band, puzzle.band))
  const albums = artist?.albums ?? []
  const album = albums.find((a) => a.itunesId === track?.collectionId)
  const ctx: Context = {
    trackId,
    band: puzzle.band,
    song: puzzle.song,
    albumId: track?.collectionId,
    year: album?.year ?? (track ? Number(track.releaseDate.slice(0, 4)) : undefined),
    trackNumber: track?.trackNumber,
    albums,
    songs: [...new Set(albums.flatMap((a) => a.songs))].sort(),
  }

  const errors = puzzleErrors(puzzle, others)
  const autoId = puzzle.id === '' || puzzle.id === makeId(puzzle.song, puzzle.band)
  const edit = (patch: Partial<Puzzle>) => {
    const next = { ...puzzle, ...patch }
    // el id sigue a la canción y la banda mientras nadie lo haya tocado
    onChange(autoId && ('song' in patch || 'band' in patch) ? { ...next, id: makeId(next.song, next.band) } : next)
  }

  async function pick(entry: Entry) {
    setTrackError(undefined)
    try {
      const found = (await albumTracks(entry.albumId)).find((t) => isSame(t.trackName, entry.song))
      if (!found) return setTrackError(`No encontré "${entry.song}" en ${entry.album} en iTunes`)
      if (!found.previewUrl) return setTrackError('Ese tema no tiene preview en iTunes')
      const next: Puzzle = { ...puzzle, source: { type: 'itunes', itunesId: found.trackId }, band: entry.band, song: entry.song }
      if (autoId) next.id = makeId(entry.song, entry.band)
      if (!puzzle.puzzles.length) {
        const fresh: Context = { ...ctx, trackId: found.trackId, albumId: found.collectionId, year: entry.year, trackNumber: found.trackNumber,
          albums: catalog.find((a) => a.band === entry.band)?.albums ?? [] }
        next.puzzles = (['year', 'trackNumber', 'disc'] as const).map((type) => blank(type, fresh))
      }
      onChange(next)
    } catch (error) {
      setTrackError(String(error))
    }
  }

  const setChallenge = (i: number, challenge: Challenge) => edit({ puzzles: puzzle.puzzles.map((c, j) => (j === i ? challenge : c)) })
  const bonus = puzzle.bonus

  return (
    <form className="form" onSubmit={(e) => { e.preventDefault(); onSave() }}>
      <h2>{isNew ? 'Puzzle nuevo' : puzzle.id}</h2>

      <section>
        <h3>Canción</h3>
        <SongPicker entries={entries} onPick={pick} />
        {puzzle.source.itunesId > 0 && (
          <p>
            <b>{puzzle.song}</b> · {puzzle.band}
            {track && <> · {track.collectionName} ({ctx.year}) · tema {track.trackNumber}</>}
            {' · '}
            {track?.previewUrl ? <a href={track.previewUrl} target="_blank" rel="noreferrer">preview de iTunes ↗</a> : 'cargando preview…'}
            {' '}<small>(trackId {trackId})</small>
          </p>
        )}
        {trackError && <p className="warn">{trackError}</p>}
        {puzzle.source.itunesId > 0 && !artist && <p className="warn">La banda no está en el catálogo: no hay discos para elegir.</p>}
        <div className="grid">
          <label className="field"><span>Banda</span><input value={puzzle.band} onChange={(e) => edit({ band: e.target.value })} /></label>
          <label className="field"><span>Canción</span><input value={puzzle.song} onChange={(e) => edit({ song: e.target.value })} /></label>
        </div>
        <label className="field">
          <span>id {autoId && puzzle.id !== '' ? '(automático)' : ''}</span>
          <input value={puzzle.id} onChange={(e) => edit({ id: e.target.value })} />
        </label>
      </section>

      <section>
        <h3>Clips</h3>
        <Clips clips={puzzle.clips ?? []} previewUrl={track?.previewUrl} onChange={(clips) => edit({ clips })} />
      </section>

      <section>
        <h3>Hints <small>(del más difícil al más fácil; admiten Markdown)</small></h3>
        {puzzle.hints.map((hint, i) => (
          <input key={i} placeholder={`Hint ${i + 1}`} value={hint} onChange={(e) => edit({ hints: puzzle.hints.map((h, j) => (j === i ? e.target.value : h)) })} />
        ))}
      </section>

      <section>
        <h3>Desafíos</h3>
        {[0, 1, 2].map((i) => {
          const challenge = puzzle.puzzles[i]
          return (
            <fieldset key={i}>
              <legend>Desafío {i + 1}</legend>
              <Select
                label={`Tipo del desafío ${i + 1}`}
                options={TYPES.map((t) => ({ value: t.type, label: t.label }))}
                value={challenge?.type ?? null}
                placeholder="Elegí un tipo…"
                onChange={(type) => setChallenge(i, blank(type, ctx))}
              />
              {challenge && <ChallengeEditor key={challenge.type} value={challenge} ctx={ctx} onChange={(c) => setChallenge(i, c)} />}
            </fieldset>
          )
        })}
        {puzzle.puzzles.some((c, i) => c.type === 'disc' && puzzle.puzzles.slice(0, i).length >= 0) && puzzle.puzzles[0]?.type !== 'disc' && (
          <p className="warn">El desafío de disco conviene ir primero: los demás muestran la tapa.</p>
        )}
      </section>

      <section>
        <h3>Extra <small>(trivia de nicho, solo con 100/100; opcional)</small></h3>
        {bonus ? (
          <fieldset>
            <TriviaEditor value={bonus} ctx={ctx} onChange={(b) => edit({ bonus: b })} />
            <button type="button" onClick={() => edit({ bonus: undefined })}>Quitar el extra</button>
          </fieldset>
        ) : (
          <button type="button" onClick={() => edit({ bonus: blank('trivia', ctx) as Extract<Challenge, { type: 'trivia' }> })}>+ Agregar extra</button>
        )}
      </section>

      {errors.length > 0 && (
        <ul className="warn">{errors.map((e) => <li key={e}>{e}</li>)}</ul>
      )}
      <div className="bar">
        <button type="submit" className="primary" disabled={errors.length > 0 || saving || (!dirty && !isNew)}>
          {saving ? 'Guardando…' : dirty || isNew ? 'Guardar' : 'Guardado'}
        </button>
        {!isNew && <button type="button" className="danger" onClick={onDelete}>Borrar puzzle</button>}
      </div>
    </form>
  )
}
