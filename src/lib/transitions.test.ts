import { expect, test } from 'vitest'
import { effectFor } from './transitions'

test('cada desafío entra con un efecto distinto', () => {
  const effects = (['disc', 'year', 'trackNumber', 'arrange', 'anotherSong'] as const).map((type) => effectFor({ type }))
  expect(new Set(effects).size).toBe(5)
})

test('canción, respuesta y resultado tienen su efecto', () => {
  expect(effectFor({ type: 'song' })).toBe('fade')
  expect(effectFor({ type: 'answer' })).toBe('zoom-in')
  expect(effectFor({ type: 'result' })).toBe('zoom-out')
})

test('el relámpago tiene su efecto', () => {
  expect(effectFor({ type: 'lightning' })).toBeTruthy()
})
