import { expect, test } from 'vitest'
import { move, shuffleAway, swap } from './order'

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
