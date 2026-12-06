import { describe, expect, test } from 'vitest'
import { bandsPlaying, bandOptions, otherSongOptions, search, songOptions, type Catalog } from './catalog'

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
