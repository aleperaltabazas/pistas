import { isSame, type Source } from './game'
import { get } from './http'

export type ResolvedSource = {
  audioUrl: string
  /** Otros temas del disco; vacío si la fuente no los conoce */
  albumSongs: (current: string) => Promise<string[]>
}

type ItunesResult = { wrapperType?: string; trackName?: string; previewUrl?: string; collectionId?: number }

async function lookup(query: string): Promise<ItunesResult[]> {
  const response = await get(`https://itunes.apple.com/lookup?${query}&country=AR`)
  return (await response.json()).results
}

async function itunes(id: number): Promise<ResolvedSource> {
  const [track] = await lookup(`id=${id}`)
  if (!track?.previewUrl) throw new Error(`iTunes no tiene preview para ${id}`)
  return {
    audioUrl: track.previewUrl,
    albumSongs: async (current) => {
      const results = await lookup(`id=${track.collectionId}&entity=song`)
      return results
        .filter((r) => r.wrapperType === 'track')
        .map((r) => r.trackName!)
        .filter((name) => !isSame(name, current))
    },
  }
}

export function resolveSource(source: Source): Promise<ResolvedSource> {
  switch (source.type) {
    case 'itunes':
      return itunes(source.itunesId)
    default:
      throw new Error(`fuente desconocida: ${JSON.stringify(source)}`)
  }
}
