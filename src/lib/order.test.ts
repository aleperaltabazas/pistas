import { expect, test } from 'vitest'
import { move, shiftFor, shuffleAway, slotAt, swap } from './order'

test('move lleva un elemento a otra posición corriendo al resto', () => {
  expect(move(['a', 'b', 'c', 'd'], 0, 2)).toEqual(['b', 'c', 'a', 'd'])
  expect(move(['a', 'b', 'c'], 2, 0)).toEqual(['c', 'a', 'b'])
})

test('swap intercambia dos elementos', () => {
  expect(swap(['a', 'b', 'c'], 0, 2)).toEqual(['c', 'b', 'a'])
})

test('shuffleAway nunca devuelve el orden original', () => {
  for (let i = 0; i < 50; i++) expect(shuffleAway([1, 2])).toEqual([2, 1])
})

test('slotAt calcula el lugar según lo arrastrado, sin salirse de la lista', () => {
  expect([0, 39, 41, 170, 999, -999].map((dy) => slotAt(1, dy, 80, 4))).toEqual([1, 1, 2, 3, 3, 0])
})

test('shiftFor corre a los demás para hacer lugar', () => {
  expect([0, 1, 2, 3].map((i) => shiftFor(i, 0, 2, 80))).toEqual([0, -80, -80, 0])
  expect([0, 1, 2, 3].map((i) => shiftFor(i, 3, 1, 80))).toEqual([0, 80, 80, 0])
})
