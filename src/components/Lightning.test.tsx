// @vitest-environment jsdom
import { act, cleanup, fireEvent, render, screen } from '@testing-library/react'
import { afterEach, beforeEach, expect, test, vi } from 'vitest'
import { LIGHTNING_PAUSE_MS, LIGHTNING_SECONDS, type LightningQuestion } from '../lib/game'
import { Lightning } from './Lightning'

const questions: LightningQuestion[] = [
  { question: '¿Cerati nació antes que Spinetta?', options: ['Sí', 'No'], answer: 1 },
  { question: '¿Signos salió en 1986?', options: ['Sí', 'No'], answer: 0 },
  { question: '¿Zeta toca la guitarra?', options: ['Sí', 'No'], answer: 1 },
]

beforeEach(() => vi.useFakeTimers())
afterEach(() => {
  cleanup()
  vi.useRealTimers()
})

const tick = (ms: number) => act(() => void vi.advanceTimersByTime(ms))
const pick = (name: string) => fireEvent.click(screen.getByRole('button', { name }))

test('muestra de a una pregunta, con su cuenta regresiva', () => {
  render(<Lightning questions={questions} onDone={vi.fn()} />)
  expect(screen.getByRole('heading', { name: questions[0].question })).toBeTruthy()
  expect(screen.queryByText(questions[1].question)).toBeNull()
  expect(screen.getByTestId('countdown').textContent).toBe(`${LIGHTNING_SECONDS}`)
  tick(3000)
  expect(screen.getByTestId('countdown').textContent).toBe(`${LIGHTNING_SECONDS - 3}`)
})

test('tocar una opción responde de una, sin botón de confirmar, y pasa a la siguiente', () => {
  render(<Lightning questions={questions} onDone={vi.fn()} />)
  pick('No')
  expect(screen.queryByRole('button', { name: 'Responder' })).toBeNull()
  tick(LIGHTNING_PAUSE_MS)
  expect(screen.getByRole('heading', { name: questions[1].question })).toBeTruthy()
  expect(screen.getByTestId('countdown').textContent).toBe(`${LIGHTNING_SECONDS}`)
})

test('tras responder se ve si estuvo bien antes de seguir, y no se puede volver a responder', () => {
  render(<Lightning questions={questions} onDone={vi.fn()} />)
  pick('Sí')
  expect(screen.getByRole('button', { name: 'Sí' }).getAttribute('data-result')).toBe('wrong')
  expect(screen.getByRole('button', { name: 'No' }).getAttribute('data-result')).toBe('right')
  expect((screen.getByRole('button', { name: 'No' }) as HTMLButtonElement).disabled).toBe(true)
})

test('al terminar informa cuántas acertó', () => {
  const onDone = vi.fn()
  render(<Lightning questions={questions} onDone={onDone} />)
  pick('No')
  tick(LIGHTNING_PAUSE_MS)
  pick('Sí')
  tick(LIGHTNING_PAUSE_MS)
  expect(onDone).not.toHaveBeenCalled()
  pick('Sí') // error
  tick(LIGHTNING_PAUSE_MS)
  expect(onDone).toHaveBeenCalledExactlyOnceWith(2)
})

test('si se acaba el tiempo cuenta como error y sigue con la próxima', () => {
  const onDone = vi.fn()
  render(<Lightning questions={questions} onDone={onDone} />)
  tick(LIGHTNING_SECONDS * 1000)
  expect(screen.getByRole('button', { name: 'Sí' }).getAttribute('data-result')).toBe(null)
  tick(LIGHTNING_PAUSE_MS)
  expect(screen.getByRole('heading', { name: questions[1].question })).toBeTruthy()
  pick('Sí')
  tick(LIGHTNING_PAUSE_MS)
  pick('No')
  tick(LIGHTNING_PAUSE_MS)
  expect(onDone).toHaveBeenCalledExactlyOnceWith(2)
})

test('el tiempo no corre mientras se muestra el resultado de una respuesta', () => {
  render(<Lightning questions={questions} onDone={vi.fn()} />)
  tick(LIGHTNING_SECONDS * 1000 - 1000)
  pick('No')
  tick(LIGHTNING_PAUSE_MS)
  // la segunda pregunta arranca completa
  expect(screen.getByTestId('countdown').textContent).toBe(`${LIGHTNING_SECONDS}`)
})
