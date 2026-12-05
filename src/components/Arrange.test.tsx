// @vitest-environment jsdom
import { act, cleanup, fireEvent, render, screen } from '@testing-library/react'
import { afterEach, beforeEach, expect, test, vi } from 'vitest'
import { Arrange } from './Arrange'

const ids = [1, 2, 3, 4]
const albums = Object.fromEntries(ids.map((id) => [id, { title: `Disco ${id}`, cover: `c${id}` }]))
const buttons = () => screen.getAllByRole('button', { name: /^Disco/ })
const names = () => buttons().map((b) => b.textContent!.replace('☰', ''))
const rows = () => buttons().map((b) => b.closest('li')!)

beforeEach(() => {
  vi.useFakeTimers()
  // jsdom no calcula posiciones: filas de 80 px
  vi.spyOn(HTMLElement.prototype, 'getBoundingClientRect').mockImplementation(function (this: HTMLElement) {
    const index = [...(this.parentElement?.children ?? [])].indexOf(this)
    return { top: index * 80, height: 72 } as DOMRect
  })
})
afterEach(() => {
  cleanup()
  vi.useRealTimers()
  vi.restoreAllMocks()
})

function setup() {
  render(<Arrange answer={ids} albums={albums} onAnswer={vi.fn()} />)
  return names()
}

test('el disco arrastrado sigue al puntero y los demás le hacen lugar', () => {
  const before = setup()
  fireEvent.pointerDown(buttons()[0], { clientY: 40 })
  fireEvent.pointerMove(window, { clientY: 190 })
  expect(rows()[0].style.transform).toContain('translateY(150px)')
  expect(rows()[0].classList.contains('lifted')).toBe(true)
  expect(rows().slice(1).map((r) => r.style.transform)).toEqual(['translateY(-80px)', 'translateY(-80px)', 'translateY(0px)'])
  expect(names()).toEqual(before)
})

test('al soltar se acomoda en el lugar y recién entonces cambia el orden', () => {
  const [a, b, c, d] = setup()
  fireEvent.pointerDown(buttons()[0], { clientY: 40 })
  fireEvent.pointerMove(window, { clientY: 190 })
  fireEvent.pointerUp(window)
  // el navegador emite click al soltar sobre el mismo botón: no debe seleccionarlo
  fireEvent.click(buttons()[0])
  expect(rows()[0].style.transform).toBe('translateY(160px)')
  act(() => vi.runAllTimers())
  expect(names()).toEqual([b, c, a, d])
  expect(rows().map((r) => r.style.transform)).toEqual(['', '', '', ''])
  expect(buttons().map((x) => x.getAttribute('aria-pressed'))).toEqual(['false', 'false', 'false', 'false'])
})

test('un toque sin arrastre sigue sirviendo para intercambiar', () => {
  const [a, b, c, d] = setup()
  for (const i of [0, 3]) {
    fireEvent.pointerDown(buttons()[i], { clientY: 40 + i * 80 })
    fireEvent.pointerUp(window)
    fireEvent.click(buttons()[i])
    act(() => vi.runAllTimers())
  }
  expect(names()).toEqual([d, b, c, a])
})

test('si el sistema cancela el gesto, el disco vuelve a su lugar', () => {
  const before = setup()
  fireEvent.pointerDown(buttons()[0], { clientY: 40 })
  fireEvent.pointerMove(window, { clientY: 190 })
  fireEvent.pointerCancel(window)
  act(() => vi.runAllTimers())
  expect(names()).toEqual(before)
})
