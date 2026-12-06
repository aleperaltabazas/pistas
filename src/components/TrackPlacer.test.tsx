// @vitest-environment jsdom
import { act, cleanup, fireEvent, render, screen } from '@testing-library/react'
import { afterEach, beforeEach, expect, test, vi } from 'vitest'
import { TrackPlacer } from './TrackPlacer'

beforeEach(() => {
  vi.useFakeTimers()
  // jsdom no calcula posiciones: lugares de 42 px cada 48, de 0 a 300 de ancho
  vi.spyOn(HTMLElement.prototype, 'getBoundingClientRect').mockImplementation(function (this: HTMLElement) {
    const slot = Number(this.dataset.slot ?? -10)
    return { left: 0, right: 300, top: slot * 48, bottom: slot * 48 + 42 } as DOMRect
  })
})
afterEach(() => {
  cleanup()
  vi.useRealTimers()
  vi.restoreAllMocks()
})

const button = (name: string) => screen.getByRole('button', { name }) as HTMLButtonElement
const loose = () => screen.queryByRole('button', { name: 'Canción sin ubicar: Tema' })
const placed = () => screen.queryByRole('button', { name: /^Lugar \d: Tema$/ })?.getAttribute('aria-label') ?? null
function drag(from: HTMLElement, x: number, y: number, end: 'pointerUp' | 'pointerCancel' = 'pointerUp') {
  fireEvent.pointerDown(from, { clientX: 10, clientY: -400 })
  fireEvent.pointerMove(window, { clientX: x, clientY: y })
  fireEvent[end](window)
  vi.runAllTimers()
}
const setup = (onAnswer = vi.fn()) => {
  render(<TrackPlacer song="Tema" count={4} onAnswer={onAnswer} />)
  return onAnswer
}

test('arranca sin ningún lugar elegido y no se puede responder', () => {
  setup()
  expect(loose()).toBeTruthy()
  expect(placed()).toBeNull()
  expect(screen.getAllByRole('button', { name: /^Lugar \d$/ })).toHaveLength(4)
  expect(button('Responder').disabled).toBe(true)
})

test('un toque en un lugar lleva la canción ahí, y otro toque la muda', () => {
  const onAnswer = setup()
  fireEvent.click(button('Lugar 3'))
  expect(placed()).toBe('Lugar 3: Tema')
  expect(loose()).toBeNull()
  fireEvent.click(button('Lugar 1'))
  expect(placed()).toBe('Lugar 1: Tema')
  fireEvent.click(button('Responder'))
  expect(onAnswer).toHaveBeenCalledWith(1)
})

test('mientras se arrastra sigue al puntero y se resalta el lugar de abajo', () => {
  setup()
  fireEvent.pointerDown(loose()!, { clientX: 10, clientY: -400 })
  fireEvent.pointerMove(window, { clientX: 40, clientY: 110 })
  expect(loose()!.style.transform).toContain('translate(30px, 510px)')
  expect(button('Lugar 3').classList.contains('over')).toBe(true)
  expect(document.querySelectorAll('.over')).toHaveLength(1)
})

test('al soltar sobre un lugar, este la absorbe', () => {
  setup()
  drag(loose()!, 40, 110)
  expect(placed()).toBe('Lugar 3: Tema')
  expect(document.querySelector('.over')).toBeNull()
})

test('ya ubicada se puede arrastrar a otro lugar', () => {
  setup()
  fireEvent.click(button('Lugar 2'))
  drag(button('Lugar 2: Tema'), 40, 160)
  expect(placed()).toBe('Lugar 4: Tema')
})

test('soltar afuera o cancelar el gesto la deja donde estaba', () => {
  setup()
  drag(loose()!, 900, 900)
  expect(loose()).toBeTruthy()
  expect(loose()!.style.transform).toBe('')
  drag(loose()!, 40, 110, 'pointerCancel')
  expect(placed()).toBeNull()
  fireEvent.click(button('Lugar 2'))
  drag(button('Lugar 2: Tema'), 900, 900)
  expect(placed()).toBe('Lugar 2: Tema')
})

test('después de arrastrar, el siguiente toque no se pierde', () => {
  setup()
  drag(loose()!, 40, 110)
  fireEvent.click(button('Lugar 1'))
  expect(placed()).toBe('Lugar 1: Tema')
})

test('con discos largos, acercarse al borde desplaza la página para llegar a los lugares de abajo', () => {
  let scrolled = 0
  vi.spyOn(window, 'scrollBy').mockImplementation(((_x: number, y: number) => {
    scrolled += y
    Object.defineProperty(window, 'scrollY', { value: scrolled, configurable: true })
  }) as typeof window.scrollBy)
  Object.defineProperty(window, 'scrollY', { value: 0, configurable: true })
  setup()
  fireEvent.pointerDown(loose()!, { clientX: 10, clientY: 100 })
  fireEvent.pointerMove(window, { clientX: 40, clientY: window.innerHeight - 10 })
  act(() => void vi.advanceTimersByTime(200))
  expect(scrolled).toBeGreaterThan(0)
  // la canción sigue bajo el dedo aunque la página se haya movido
  expect(loose()!.style.transform).toContain(`translate(30px, ${window.innerHeight - 110 + scrolled}px)`)

  fireEvent.pointerMove(window, { clientX: 40, clientY: 300 })
  const stopped = scrolled
  act(() => void vi.advanceTimersByTime(200))
  expect(scrolled).toBe(stopped)
  fireEvent.pointerCancel(window)
})
