import { pastPuzzles, type Entry } from './archive'
import type { Catalog } from './catalog'
import { resolveClips, type Puzzle } from './game'
import { get } from './http'
import { clearProgress } from './progress'
import { dateKey, numbering, pickPuzzle, type Schedule } from './schedule'
import { resolveSource, type Album, type ResolvedSource, type Track } from './source'

export type Player = {
  /** Cuántos clips tiene el puzzle */
  clips: number
  play: (clip: number, onEnded: () => void) => void
  pause: () => void
}
export type Loaded = {
  puzzle: Puzzle
  /** Lugar del puzzle en el calendario; sin fecha no tiene */
  number?: number
  /** Lo publicado hasta hoy, para el calendario */
  archive: Entry[]
  today: string
  catalog: Catalog
  player: Player
  album: ResolvedSource['album']
  albums: Record<number, Album>
  albumSongs: string[]
  /** Canciones de los desafíos de escala, con su vista previa */
  tracks: Record<number, Track>
  /** Vista previa de la canción que se juega */
  previewUrl: string
}

async function loadPlayer(url: string, puzzle: Puzzle): Promise<Player> {
  const context = new AudioContext()
  const buffer = await context.decodeAudioData(await (await get(url)).arrayBuffer())
  const clips = resolveClips(puzzle.clips, buffer.duration)
  let source: AudioBufferSourceNode | undefined

  function pause() {
    if (!source) return
    source.onended = null
    source.stop()
    source = undefined
  }

  // Siempre arranca desde el inicio del recorte, también después de pausar
  function play(clip: number, onEnded: () => void) {
    const { start, end } = clips[clip]
    pause()
    void context.resume()
    source = context.createBufferSource()
    source.buffer = buffer
    source.connect(context.destination)
    source.onended = () => {
      source = undefined
      onEnded()
    }
    source.start(0, start, end - start)
  }

  return { clips: clips.length, play, pause }
}

export class NoPuzzle extends Error {}

export async function loadGame(number: number, id: string | null): Promise<Loaded> {
  const puzzles: Puzzle[] = await (await get(`${import.meta.env.BASE_URL}puzzles.json`)).json()
  const schedule: Schedule = await (await get(`${import.meta.env.BASE_URL}schedule.json`)).json()
  const today = dateKey(new Date())
  const numbers = numbering(schedule)
  // ?id= pide un puzzle puntual, con o sin fecha; ?n=, por su lugar en el calendario; sin eso manda la fecha
  const puzzle = puzzles.find((p) => p.id === id) ?? puzzles.find((p) => numbers[p.id] === number) ?? pickPuzzle(puzzles, schedule, today)
  if (!puzzle) throw new NoPuzzle('no hay puzzle programado hasta hoy')
  // solo en desarrollo: ?reset vuelve a empezar, para probar puzzles
  if (import.meta.env.DEV && new URLSearchParams(window.location.search).has('reset')) clearProgress(puzzle)
  const source = await resolveSource(puzzle.source)
  const player = await loadPlayer(source.audioUrl, puzzle)
  // Sin la lista del disco el juego sigue; solo se saltea ese desafío
  const albumSongs = await source.albumSongs(puzzle.song).catch(() => [])
  const ids = puzzle.puzzles.flatMap((c) => (c.type === 'disc' ? c.options : c.type === 'arrange' ? c.answer : []))
  const albums = await source.albums([...new Set(ids)])
  // Si iTunes no las devuelve el juego sigue; solo se saltea ese desafío
  const trackIds = puzzle.puzzles.flatMap((c) => (c.type === 'sameScale' ? c.options : []))
  const tracks = await source.tracks([...new Set(trackIds)]).catch(() => ({}))
  // Sin catálogo se puede escribir la respuesta igual, solo que sin sugerencias
  const catalog: Catalog = await get(`${import.meta.env.BASE_URL}catalog.json`).then((r) => r.json()).catch(() => [])
  return { puzzle, number: numbers[puzzle.id], archive: pastPuzzles(puzzles, schedule, today), today, catalog, player, album: source.album, albums, albumSongs, tracks, previewUrl: source.audioUrl }
}
