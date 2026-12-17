// @vitest-environment node
import { describe, expect, test } from 'vitest'
import { blank, TYPES, type Context } from './challenges'

const ctx: Context = {
  trackId: 1, band: 'B', song: 'S', albumId: 20, year: 1990, trackNumber: 3, songs: [],
  albums: [{ itunesId: 10, title: 'a', year: 1980, songs: [] }, { itunesId: 20, title: 'b', year: 1990, songs: [] }],
}

describe('blank', () => {
  test('hay uno de cada tipo y cada uno trae su tipo', () => {
    for (const { type } of TYPES) expect(blank(type, ctx).type).toBe(type)
  })
  test('usa lo que se sabe de la canción', () => {
    expect(blank('year', ctx)).toEqual({ type: 'year', answer: 1990 })
    expect(blank('trackNumber', ctx)).toEqual({ type: 'trackNumber', answer: 3 })
    expect(blank('disc', ctx)).toEqual({ type: 'disc', answer: 20, options: [20] })
  })
})
