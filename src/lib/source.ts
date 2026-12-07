import { isSame, type Source } from './game'
import { get } from './http'

export type Album = { title: string; cover: string }

/** Una canción para mostrar con su tapa y escuchar su vista previa */
export type Track = { title: string; cover: string; preview: string }

export type ResolvedSource = {
  audioUrl: string
  /** Canciones por ID, para los desafíos que las muestran; las que no se encuentran faltan */
  tracks: (ids: number[]) => Promise<Record<number, Track>>
  /** Disco de la canción */
  album: Album & { trackCount: number }
  /** Otros temas del disco; vacío si la fuente no los conoce */
  albumSongs: (current: string) => Promise<string[]>
  /** Discos por ID, para los desafíos que muestran tapas */
  albums: (ids: number[]) => Promise<Record<number, Album>>
}

type ItunesResult = {
  wrapperType?: string
  trackId?: number
  trackName?: string
  previewUrl?: string
  collectionId?: number
  collectionName?: string
  artworkUrl100?: string
  trackCount?: number
}

async function lookup(query: string): Promise<ItunesResult[]> {
  const response = await get(`https://itunes.apple.com/lookup?${query}&country=AR`)
  return (await response.json()).results
}

// Apple devuelve la tapa a 100 px; la misma ruta sirve tamaños mayores (no documentado)
const toAlbum = (result: ItunesResult): Album => ({
  title: result.collectionName!,
  cover: result.artworkUrl100!.replace('100x100bb', '600x600bb'),
})

async function itunesAlbums(ids: number[]) {
  if (!ids.length) return {}
  const results = await lookup(`id=${ids.join(',')}`)
  const found = new Map(results.filter((r) => r.wrapperType === 'collection').map((r) => [r.collectionId!, toAlbum(r)]))
  const missing = ids.filter((id) => !found.has(id))
  if (missing.length) throw new Error(`iTunes no devolvió los discos ${missing.join(', ')}`)
  return Object.fromEntries(found)
}

async function itunesTracks(ids: number[]): Promise<Record<number, Track>> {
  if (!ids.length) return {}
  const results = await lookup(`id=${ids.join(',')}`)
  return Object.fromEntries(
    results
      .filter((r) => r.wrapperType === 'track' && r.previewUrl && r.artworkUrl100)
      .map((r) => [r.trackId!, { title: r.trackName!, cover: toAlbum(r).cover, preview: r.previewUrl! }]),
  )
}

async function itunes(id: number): Promise<ResolvedSource> {
  const [track] = await lookup(`id=${id}`)
  if (!track?.previewUrl) throw new Error(`iTunes no tiene preview para ${id}`)
  return {
    audioUrl: track.previewUrl,
    tracks: itunesTracks,
    album: { ...toAlbum(track), trackCount: track.trackCount! },
    albumSongs: async (current) => {
      const results = await lookup(`id=${track.collectionId}&entity=song`)
      return results
        .filter((r) => r.wrapperType === 'track')
        .map((r) => r.trackName!)
        .filter((name) => !isSame(name, current))
    },
    albums: itunesAlbums,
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
