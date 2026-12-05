import { resolveClip, type Puzzle } from './game'
import { get } from './http'
import { resolveSource } from './source'

export type Player = { play: (onEnded: () => void) => void; pause: () => void }
export type Loaded = { puzzle: Puzzle; player: Player; albumSongs: string[] }

async function loadPlayer(url: string, puzzle: Puzzle): Promise<Player> {
  const context = new AudioContext()
  const buffer = await context.decodeAudioData(await (await get(url)).arrayBuffer())
  const { start, end } = resolveClip(puzzle.clip, buffer.duration)
  let source: AudioBufferSourceNode | undefined

  function pause() {
    if (!source) return
    source.onended = null
    source.stop()
    source = undefined
  }

  // Siempre arranca desde el inicio del recorte, también después de pausar
  function play(onEnded: () => void) {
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

  return { play, pause }
}

export async function loadGame(number: number): Promise<Loaded> {
  const puzzles: Puzzle[] = await (await get(`${import.meta.env.BASE_URL}puzzles.json`)).json()
  const puzzle = puzzles.find((p) => p.number === number) ?? puzzles[puzzles.length - 1]
  const source = await resolveSource(puzzle.source)
  const player = await loadPlayer(source.audioUrl, puzzle)
  // Sin la lista del disco el juego sigue; solo se saltea ese desafío
  const albumSongs = await source.albumSongs(puzzle.song).catch(() => [])
  return { puzzle, player, albumSongs }
}
