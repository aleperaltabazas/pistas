import { isSame, resolveClip, type Puzzle } from './game'

export type Player = { play: (onEnded: () => void) => void; pause: () => void }
export type Loaded = { puzzle: Puzzle; player: Player; albumSongs: string[] }

type ItunesResult = { wrapperType?: string; trackName?: string; previewUrl?: string; collectionId?: number }

async function get(url: string) {
  const response = await fetch(url)
  if (!response.ok) throw new Error(`${response.status} ${url}`)
  return response
}

async function lookup(query: string): Promise<ItunesResult[]> {
  const response = await get(`https://itunes.apple.com/lookup?${query}&country=AR`)
  return (await response.json()).results
}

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

async function loadAlbumSongs(albumId: number, current: string) {
  const results = await lookup(`id=${albumId}&entity=song`)
  return results
    .filter((r) => r.wrapperType === 'track')
    .map((r) => r.trackName!)
    .filter((name) => !isSame(name, current))
}

export async function loadGame(number: number): Promise<Loaded> {
  const puzzles: Puzzle[] = await (await get(`${import.meta.env.BASE_URL}puzzles.json`)).json()
  const puzzle = puzzles.find((p) => p.number === number) ?? puzzles[puzzles.length - 1]
  const [track] = await lookup(`id=${puzzle.itunesId}`)
  if (!track?.previewUrl) throw new Error(`iTunes no tiene preview para ${puzzle.itunesId}`)
  const player = await loadPlayer(track.previewUrl, puzzle)
  // Sin la lista del disco el juego sigue; solo se saltea ese desafío
  const albumSongs = await loadAlbumSongs(track.collectionId!, puzzle.song).catch(() => [])
  return { puzzle, player, albumSongs }
}
