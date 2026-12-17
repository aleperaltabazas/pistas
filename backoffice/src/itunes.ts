export type ItunesTrack = {
  trackId: number
  trackName: string
  previewUrl?: string
  collectionId: number
  collectionName: string
  trackNumber: number
  discCount?: number
  releaseDate: string
}

type Result = Partial<ItunesTrack> & { wrapperType: string }

const cache = new Map<string, Promise<Result[]>>()

/** Misma consulta que usa el juego (country=AR); se recuerda para no repetirla */
function lookup(query: string) {
  let found = cache.get(query)
  if (!found) {
    found = fetch(`https://itunes.apple.com/lookup?${query}&country=AR`)
      .then((response) => {
        if (!response.ok) throw new Error(`iTunes respondió ${response.status}`)
        return response.json()
      })
      .then((data) => data.results as Result[])
    found.catch(() => cache.delete(query))
    cache.set(query, found)
  }
  return found
}

const tracksOf = (results: Result[]) => results.filter((r): r is ItunesTrack & Result => r.wrapperType === 'track')

export async function trackById(id: number) {
  return tracksOf(await lookup(`id=${id}`))[0]
}

/** Temas de un disco, con su ID de canción y su preview */
export async function albumTracks(albumId: number) {
  return tracksOf(await lookup(`id=${albumId}&entity=song&limit=200`))
}
