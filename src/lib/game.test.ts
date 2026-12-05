import { describe, expect, test } from 'vitest'
import { isOtherSong, isSame, resolveClip, scoreSong, scoreTrack, scoreYear, shareText } from './game'

describe('isSame', () => {
  test('ignora tildes, mayúsculas y puntuación', () => {
    expect(isSame('cancion animal!', 'Canción Animal')).toBe(true)
  })
  test('ignora aclaraciones entre paréntesis', () => {
    expect(isSame('Persiana Americana', 'Persiana Americana (Remasterizado 2007)')).toBe(true)
  })
  test('distingue textos distintos', () => {
    expect(isSame('Signos', 'Dynamo')).toBe(false)
  })
  test('una respuesta sin letras ni números nunca coincide', () => {
    expect(isSame('???', '!!!')).toBe(false)
  })
})

test('scoreSong da 5, 3, 2, 1 según el intento y 0 si no se adivina', () => {
  expect([0, 1, 2, 3, null].map(scoreSong)).toEqual([5, 3, 2, 1, 0])
})

describe('scoreYear', () => {
  test('año exacto', () => {
    expect(scoreYear(1986, 1986)).toEqual({ points: 5, max: 5, mark: '✅', diff: 0 })
  })
  test('cerca, para cualquier lado', () => {
    expect(scoreYear(1988, 1986)).toEqual({ points: 3, max: 5, mark: '🟨', diff: 2 })
    expect(scoreYear(1984, 1986).points).toBe(3)
  })
  test('fuera del margen', () => {
    expect(scoreYear(1999, 1986)).toMatchObject({ points: 0, mark: '❌' })
  })
  test('margen propio del puzzle', () => {
    expect(scoreYear(1988, 1986, 10)).toMatchObject({ points: 8, max: 10 })
  })
})

test('scoreTrack da 3 exacto, 1 por uno de diferencia, 0 si no', () => {
  expect([5, 6, 4, 7].map((n) => scoreTrack(n, 5).points)).toEqual([3, 1, 1, 0])
  expect([5, 6, 7].map((n) => scoreTrack(n, 5).mark)).toEqual(['✅', '🟨', '❌'])
})

test('isOtherSong acepta temas de la lista pero no el que se está jugando', () => {
  const valid = ['Signos', 'Persiana Americana']
  expect(isOtherSong('signos', valid, 'Persiana Americana')).toBe(true)
  expect(isOtherSong('persiana americana', valid, 'Persiana Americana')).toBe(false)
  expect(isOtherSong('De música ligera', valid, 'Persiana Americana')).toBe(false)
})

test('shareText arma el resultado con puntaje sobre máximo', () => {
  const text = shareText(1, [
    { emoji: '🎵', mark: '2/4', points: 3, max: 5 },
    { emoji: '🗓️', mark: '🟨', points: 3, max: 5 },
  ])
  expect(text).toBe('Pistas #1 — 6/10\n🎵 2/4\n🗓️ 🟨')
})

describe('resolveClip', () => {
  test('sin clip usa el preview entero', () => {
    expect(resolveClip(undefined, 30)).toEqual({ start: 0, end: 30 })
  })
  test('respeta inicio y fin', () => {
    expect(resolveClip({ start: 2, end: 7.5 }, 30)).toEqual({ start: 2, end: 7.5 })
  })
  test('rechaza rangos imposibles', () => {
    expect(() => resolveClip({ start: 8, end: 4 }, 30)).toThrow('clip inválido')
    expect(() => resolveClip({ start: 31, end: 40 }, 30)).toThrow('clip inválido')
  })
})
