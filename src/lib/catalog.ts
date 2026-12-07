import { isSame, normalize } from './game'

export type Catalog = {
  band: string
  itunesArtistId: number
  albums: { itunesId: number; title: string; year: number; songs: string[] }[]
}[]

// normalizar miles de títulos en cada tecla es caro: se recuerda el resultado
const keys = new Map<string, string>()
function keyOf(text: string) {
  let key = keys.get(text)
  if (key === undefined) keys.set(text, (key = normalize(text)))
  return key
}

/** Ordenadas y sin repetir títulos que solo cambian en tildes, mayúsculas o aclaraciones */
function sorted(items: string[]) {
  const unique = new Map(items.map((item) => [keyOf(item) || item, item]))
  return [...unique.values()].sort(collator.compare)
}

const collator = new Intl.Collator('es')
const songsOf = (artist: Catalog[number]) => artist.albums.flatMap((album) => album.songs)

export const bandOptions = (catalog: Catalog) => catalog.map((artist) => artist.band)

/** Canciones de la banda elegida; si no se reconoce ninguna, las de todo el catálogo */
export function songOptions(catalog: Catalog, band: string) {
  const match = catalog.filter((artist) => isSame(artist.band, band))
  return sorted((match.length ? match : catalog).flatMap(songsOf))
}

/** Bandas del catálogo que tienen una canción con ese nombre */
export function bandsPlaying(catalog: Catalog, song: string) {
  const key = keyOf(song)
  if (!key) return []
  return bandOptions(catalog.filter((artist) => songsOf(artist).some((other) => keyOf(other) === key)))
}

/**
 * Opciones para nombrar otra canción: todas las de la banda, para que la lista no delate el disco.
 * Si la banda no está en el catálogo no se ofrece nada: mostrar solo las del disco sería regalarlo.
 */
export function otherSongOptions(catalog: Catalog, band: string, albumSongs: string[], current: string) {
  const artist = catalog.filter((other) => isSame(other.band, band))
  if (!artist.length) return []
  return sorted([...artist.flatMap(songsOf), ...albumSongs]).filter((song) => !isSame(song, current))
}

/** Año del disco de la banda donde sale la canción; el más antiguo si está en varios */
export function songYear(catalog: Catalog, band: string, song: string) {
  const years = catalog
    .filter((artist) => isSame(artist.band, band))
    .flatMap((artist) => artist.albums.filter((album) => album.songs.some((other) => isSame(other, song))).map((album) => album.year))
  return years.length ? Math.min(...years) : undefined
}

/** Dos canciones de la banda, de años distintos y sin la del puzzle; nada si el catálogo no alcanza */
export function pickByYear(catalog: Catalog, band: string, current: string): [string, string] | undefined {
  const songs = sorted(catalog.filter((artist) => isSame(artist.band, band)).flatMap(songsOf)).filter((song) => !isSame(song, current))
  const first = songs[Math.floor(Math.random() * songs.length)]
  if (first === undefined) return undefined
  const year = songYear(catalog, band, first)
  const others = songs.filter((song) => songYear(catalog, band, song) !== year)
  const second = others[Math.floor(Math.random() * others.length)]
  return second === undefined ? undefined : [first, second]
}

export function search(options: string[], query: string) {
  const key = normalize(query)
  if (!key) return options
  const found = options.filter((option) => keyOf(option).includes(key))
  const starts = (option: string) => Number(!keyOf(option).startsWith(key))
  return found.sort((a, b) => starts(a) - starts(b))
}
