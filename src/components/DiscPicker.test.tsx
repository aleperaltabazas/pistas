// @vitest-environment jsdom
import { cleanup, fireEvent, render, screen } from '@testing-library/react'
import { afterEach, expect, test, vi } from 'vitest'
import { DiscPicker } from './DiscPicker'

afterEach(cleanup)

const ids = [1, 2, 3, 4, 5, 6]
const albums = Object.fromEntries(ids.map((id) => [id, { title: `Disco ${id}`, cover: `c${id}` }]))
const timings = () =>
  screen
    .getAllByRole('button', { name: /^Disco/ })
    .map((b) => [b.textContent, parseInt(b.style.animationDelay), parseInt(b.style.animationDuration)] as const)

test('cada tapa entra con su propia demora y duración', () => {
  render(<DiscPicker options={ids} albums={albums} onAnswer={vi.fn()} />)
  const all = timings()
  for (const [, delay, duration] of all) {
    expect(delay).toBeGreaterThanOrEqual(0)
    expect(delay).toBeLessThanOrEqual(260)
    expect(duration).toBeGreaterThanOrEqual(200)
    expect(duration).toBeLessThanOrEqual(420)
  }
  expect(new Set(all.map(([, delay]) => delay)).size).toBeGreaterThan(1)
  expect(new Set(all.map(([, , duration]) => duration)).size).toBeGreaterThan(1)
})

test('elegir una tapa no vuelve a sortear los tiempos', () => {
  render(<DiscPicker options={ids} albums={albums} onAnswer={vi.fn()} />)
  const before = timings()
  fireEvent.click(screen.getByRole('button', { name: 'Disco 3' }))
  expect(timings()).toEqual(before)
})
