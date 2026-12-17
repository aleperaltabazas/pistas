// @vitest-environment node
import { describe, expect, test } from 'vitest'
import type { Puzzle } from '../../src/lib/game.ts'
import { challengeErrors, makeId, puzzleErrors } from './validate'

const puzzle = (over: Partial<Puzzle> = {}): Puzzle => ({
  id: 'a-b',
  source: { type: 'itunes', itunesId: 1 },
  clips: [0, 1, 2, 3].map((i) => ({ start: i, end: i + 1 })),
  band: 'B',
  song: 'A',
  hints: ['1', '2', '3'],
  puzzles: [{ type: 'year', answer: 1990 }, { type: 'trackNumber', answer: 2 }, { type: 'bpm', answer: 120 }],
  ...over,
})

describe('makeId', () => {
  test('sigue el patrón canción-banda de armar-puzzle', () => {
    expect(makeId('Canción Animal', 'Soda Stereo')).toBe('cancion-animal-sodastereo')
    expect(makeId('good 4 u', 'Olivia Rodrigo')).toBe('good-4-u-oliviarodrigo')
    expect(makeId('Fortunate Son', 'Creedence Clearwater Revival')).toBe('fortunate-son-creedenceclearwaterrevival')
  })
})

describe('puzzleErrors', () => {
  test('un puzzle completo no tiene errores', () => expect(puzzleErrors(puzzle(), [])).toEqual([]))
  test('id repetido', () => expect(puzzleErrors(puzzle(), [puzzle()])).toHaveLength(1))
  test('clip fuera del preview', () => {
    const clips = puzzle().clips!.map((c, i) => (i === 2 ? { start: 25, end: 31 } : c))
    expect(puzzleErrors(puzzle({ clips }), [])[0]).toMatch(/clip 3/)
  })
  test('hints y desafíos incompletos', () => {
    expect(puzzleErrors(puzzle({ hints: ['1', '', '3'], puzzles: [] }), [])).toHaveLength(2)
  })
})

describe('challengeErrors', () => {
  test('disc: la respuesta es una opción', () => {
    expect(challengeErrors({ type: 'disc', answer: 9, options: [1, 2] })).toHaveLength(1)
    expect(challengeErrors({ type: 'disc', answer: 1, options: [1, 2] })).toEqual([])
  })
  test('sameScale: la canción del puzzle no es opción', () => {
    expect(challengeErrors({ type: 'sameScale', options: [1, 2, 3], answer: [2] }, 1)).toHaveLength(1)
    expect(challengeErrors({ type: 'sameScale', options: [2, 3], answer: [2] }, 1)).toEqual([])
  })
  test('verse: una sola palabra', () => {
    expect(challengeErrors({ type: 'verse', before: 'a', answer: 'dos palabras', after: 'b' })).toHaveLength(1)
  })
  test('bpm dentro del slider', () => {
    expect(challengeErrors({ type: 'bpm', answer: 300 })).toHaveLength(1)
  })
  test('trivia: la respuesta es una posición', () => {
    expect(challengeErrors({ type: 'trivia', question: 'q', options: ['a', 'b'], answer: 2 })).toHaveLength(1)
  })
})
