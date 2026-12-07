import { describe, expect, test } from 'vitest'
import { bandsPlaying, bandOptions, otherSongOptions, pickByYear, search, songOptions, songYear, type Catalog } from './catalog'

const album = (songs: string[]) => ({ itunesId: 1, title: 'x', year: 1986, songs })
const catalog: Catalog = [
  { band: 'Soda Stereo', itunesArtistId: 1, albums: [album(['Signos', 'Prófugos']), album(['Signos', 'En Remolinos'])] },
  { band: 'Virus', itunesArtistId: 2, albums: [album(['Wadu Wadu', 'Prófugos'])] },
]

test('bandOptions lista las bandas', () => {
  expect(bandOptions(catalog)).toEqual(['Soda Stereo', 'Virus'])
})

describe('songOptions', () => {
  test('con una banda del catálogo, solo sus canciones y sin repetidas', () => {
    expect(songOptions(catalog, 'soda stereo')).toEqual(['En Remolinos', 'Prófugos', 'Signos'])
  })
  test('sin banda reconocida, las de todas', () => {
    expect(songOptions(catalog, '')).toEqual(['En Remolinos', 'Prófugos', 'Signos', 'Wadu Wadu'])
  })
})

describe('search', () => {
  const options = ['De música ligera', 'Música ligera', 'Signos']
  test('ignora tildes y mayúsculas, y pone primero las que empiezan igual', () => {
    expect(search(options, 'musica')).toEqual(['Música ligera', 'De música ligera'])
  })
  test('sin texto devuelve todo', () => {
    expect(search(options, '')).toEqual(options)
  })
})

describe('bandsPlaying', () => {
  test('devuelve quienes tienen una canción con ese nombre', () => {
    expect(bandsPlaying(catalog, 'profugos')).toEqual(['Soda Stereo', 'Virus'])
    expect(bandsPlaying(catalog, 'Wadu Wadu')).toEqual(['Virus'])
  })
  test('vacío si no se reconoce la canción', () => {
    expect(bandsPlaying(catalog, 'Wadu')).toEqual([])
    expect(bandsPlaying(catalog, '')).toEqual([])
  })
})

test('songOptions no repite un título escrito de dos formas', () => {
  const twice: Catalog = [
    { band: 'A', itunesArtistId: 1, albums: [album(['Prófugos'])] },
    { band: 'B', itunesArtistId: 2, albums: [album(['PROFUGOS'])] },
  ]
  expect(songOptions(twice, '')).toHaveLength(1)
})

describe('otherSongOptions', () => {
  test('toda la banda más las del disco que no estén, sin la que se juega', () => {
    expect(otherSongOptions(catalog, 'soda stereo', ['Signos', 'El Rito'], 'Prófugos')).toEqual(['El Rito', 'En Remolinos', 'Signos'])
  })
  test('sin la banda en el catálogo no hay opciones', () => {
    expect(otherSongOptions(catalog, 'Nadie', ['Signos'], 'x')).toEqual([])
  })
})

describe('songYear', () => {
  const years: Catalog = [
    { band: 'Soda Stereo', itunesArtistId: 1, albums: [
      { itunesId: 1, title: 'Signos', year: 1986, songs: ['Persiana Americana', 'Prófugos'] },
      { itunesId: 2, title: 'En vivo', year: 1992, songs: ['Prófugos'] },
    ] },
    { band: 'Virus', itunesArtistId: 2, albums: [{ itunesId: 3, title: 'Locura', year: 1985, songs: ['Prófugos'] }] },
  ]
  test('es el año del disco, el más antiguo si está en varios', () => {
    expect(songYear(years, 'soda stereo', 'persiana americana')).toBe(1986)
    expect(songYear(years, 'Soda Stereo', 'Prófugos')).toBe(1986)
  })
  test('solo mira la banda pedida', () => {
    expect(songYear(years, 'Virus', 'Persiana Americana')).toBeUndefined()
  })
  test('sin la banda o la canción, nada', () => {
    expect(songYear(years, 'Nadie', 'Prófugos')).toBeUndefined()
  })

  test('pickByYear elige dos canciones de años distintos, sin la que se juega', () => {
    const band: Catalog = [{ band: 'B', itunesArtistId: 1, albums: [
      { itunesId: 1, title: 'a', year: 1980, songs: ['Uno', 'Jugada'] },
      { itunesId: 2, title: 'b', year: 1985, songs: ['Dos'] },
      { itunesId: 3, title: 'c', year: 1985, songs: ['Tres'] },
    ] }]
    for (let i = 0; i < 20; i++) {
      const pair = pickByYear(band, 'B', 'Jugada')!
      expect(pair).toHaveLength(2)
      expect(pair).not.toContain('Jugada')
      expect(new Set(pair.map((song) => songYear(band, 'B', song))).size).toBe(2)
    }
  })
  test('pickByYear no arma pares sin dos años distintos', () => {
    const flat: Catalog = [{ band: 'B', itunesArtistId: 1, albums: [{ itunesId: 1, title: 'a', year: 1980, songs: ['Uno', 'Dos'] }] }]
    expect(pickByYear(flat, 'B', 'x')).toBeUndefined()
    expect(pickByYear(flat, 'Otra', 'x')).toBeUndefined()
  })
})
