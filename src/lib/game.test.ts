import { describe, expect, test } from 'vitest'
import { isOtherSong, isSame, resolveClips, songLine, scoreTrack, scoreYear, shareText } from './game'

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

describe('songLine', () => {
  test('acertar de una suma 20', () => {
    expect(songLine([], true)).toEqual({ emoji: '🎵', mark: '✅', points: 20, max: 20 })
  })
  test('errar resta 1, una pista 2 y un clip 4', () => {
    expect(songLine([{ type: 'text' }, { type: 'miss', guess: 'x' }, { type: 'audio' }], true)).toMatchObject({ mark: '📝❌🔊✅', points: 13 })
    expect(songLine([{ type: 'miss', guess: 'x' }, { type: 'miss', guess: 'x' }, { type: 'miss', guess: 'x' }], true).points).toBe(17)
    expect(songLine([{ type: 'audio' }, { type: 'audio' }, { type: 'audio' }], true).points).toBe(8)
  })
  test('sin adivinar suma 0', () => {
    expect(songLine([{ type: 'text' }, { type: 'miss', guess: 'x' }, { type: 'audio' }], false)).toMatchObject({ mark: '📝❌🔊❌', points: 0, max: 20 })
  })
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

describe('resolveClips', () => {
  test('sin clips usa el preview entero', () => {
    expect(resolveClips(undefined, 30)).toEqual([{ start: 0, end: 30 }])
  })
  test('respeta inicio y fin de cada uno, en orden', () => {
    const clips = [{ start: 22, end: 23 }, { start: 2, end: 7.5 }]
    expect(resolveClips(clips, 30)).toEqual(clips)
  })
  test('rechaza rangos imposibles, diciendo cuál', () => {
    expect(() => resolveClips([{ start: 0, end: 1 }, { start: 8, end: 4 }], 30)).toThrow('clip 2 inválido')
    expect(() => resolveClips([{ start: 31, end: 40 }], 30)).toThrow('clip 1 inválido')
  })
})
