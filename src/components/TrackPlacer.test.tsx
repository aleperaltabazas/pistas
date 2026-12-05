// @vitest-environment jsdom
import { act, cleanup, fireEvent, render, screen } from '@testing-library/react'
import { afterEach, beforeEach, expect, test, vi } from 'vitest'
import { TrackPlacer } from './TrackPlacer'

beforeEach(() => {
  vi.useFakeTimers()
  // jsdom no calcula posiciones: filas de 48 px
  vi.spyOn(HTMLElement.prototype, 'getBoundingClientRect').mockImplementation(function (this: HTMLElement) {
    const index = [...(this.parentElement?.children ?? [])].indexOf(this)
    return { top: index * 48, height: 42 } as DOMRect
  })
})
afterEach(() => {
  cleanup()
  vi.useRealTimers()
  vi.restoreAllMocks()
})

const slot = (name: string) => screen.getByRole('button', { name })
const cards = () => screen.getAllByRole('button', { name: /^Lugar/ })
const numbers = () => [...document.querySelectorAll('.tracks b')].map((b) => b.textContent)

test('la canción arrastrada sigue al puntero; los demás renglones se corren y los números no', () => {
  render(<TrackPlacer song="Tema" count={4} onAnswer={vi.fn()} />)
  fireEvent.pointerDown(slot('Lugar 1: Tema'), { clientY: 20 })
  fireEvent.pointerMove(window, { clientY: 130 })
  expect(cards()[0].style.transform).toContain('translateY(110px)')
  expect(cards()[0].classList.contains('lifted')).toBe(true)
  expect(cards().slice(1).map((c) => c.style.transform)).toEqual(['translateY(-48px)', 'translateY(-48px)', 'translateY(0px)'])
  // el número es del lugar: no se mueve con el renglón
  expect(numbers()).toEqual(['1', '2', '3', '4'])
  expect([...document.querySelectorAll<HTMLElement>('.tracks li, .tracks b')].every((e) => !e.style.transform)).toBe(true)

  fireEvent.pointerUp(window)
  act(() => vi.runAllTimers())
  expect(slot('Lugar 3: Tema')).toBeTruthy()
  expect(cards().map((c) => c.style.transform)).toEqual(['', '', '', ''])
})

test('después de arrastrar, el siguiente toque no se pierde', () => {
  const onAnswer = vi.fn()
  render(<TrackPlacer song="Tema" count={8} onAnswer={onAnswer} />)
  fireEvent.pointerDown(slot('Lugar 1: Tema'), { clientY: 20 })
  fireEvent.pointerMove(window, { clientY: 116 })
  fireEvent.pointerUp(window)
  act(() => vi.runAllTimers())
  fireEvent.click(slot('Lugar 5'))
  fireEvent.click(screen.getByRole('button', { name: 'Responder' }))
  expect(onAnswer).toHaveBeenCalledWith(5)
})

test('solo la canción se puede arrastrar', () => {
  render(<TrackPlacer song="Tema" count={4} onAnswer={vi.fn()} />)
  fireEvent.pointerDown(slot('Lugar 3'), { clientY: 116 })
  fireEvent.pointerMove(window, { clientY: 10 })
  expect(cards().every((c) => !c.style.transform)).toBe(true)
})
