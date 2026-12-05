// @vitest-environment jsdom
import { act, cleanup, render, screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { afterEach, beforeEach, expect, test, vi } from 'vitest'
import App from './App'
import type { Puzzle } from './lib/game'

const puzzle: Puzzle = {
  number: 1,
  id: 'x',
  source: { type: 'itunes', itunesId: 10 },
  clip: { start: 1, end: 6 },
  band: 'Soda Stereo',
  song: 'Persiana Americana',
  hints: ['Es de Argentina', 'Es de rock', 'Es un trío'],
  puzzles: [
    { type: 'disc', answer: 'Signos' },
    { type: 'year', answer: 1986 },
    { type: 'trackNumber', answer: 5 },
    { type: 'arrange', answer: ['Soda Stereo', 'Signos'] },
    { type: 'anotherSong', answers: [] },
  ],
}

// Web Audio e iTunes no existen en el entorno de pruebas
const start = vi.fn()
const stop = vi.fn()
type FakeSource = { onended: (() => void) | null }
let lastSource: FakeSource
class FakeAudioContext {
  destination = {}
  resume = vi.fn()
  decodeAudioData = async () => ({ duration: 30 })
  createBufferSource = () => (lastSource = { connect: vi.fn(), start, stop, buffer: null, onended: null } as FakeSource)
}

beforeEach(() => {
  vi.stubGlobal('AudioContext', FakeAudioContext)
  vi.stubGlobal('fetch', async (url: string) => {
    const body = url.endsWith('puzzles.json')
      ? [puzzle]
      : url.includes('entity=song')
        ? { results: [{ wrapperType: 'collection' }, { wrapperType: 'track', trackName: 'Signos' }] }
        : { results: url.includes('id=10&') ? [{ previewUrl: 'https://preview', collectionId: 20 }] : [] }
    return { ok: true, json: async () => body, arrayBuffer: async () => new ArrayBuffer(0) }
  })
})
afterEach(() => {
  cleanup()
  vi.unstubAllGlobals()
  start.mockClear()
  stop.mockClear()
})

const user = userEvent.setup()
const type = async (label: string, value: string) => user.type(await screen.findByLabelText(label), value)
const click = async (name: string) => user.click(await screen.findByRole('button', { name }))

test('mientras suena el botón pausa, y volver a escuchar arranca desde el inicio del recorte', async () => {
  render(<App />)
  await click('▶ Escuchar')
  await click('⏸ Pausar')
  expect(stop).toHaveBeenCalledTimes(1)
  await click('▶ Escuchar')
  expect(start.mock.calls).toEqual([[0, 1, 5], [0, 1, 5]])
})

test('cuando el recorte termina el botón vuelve a ofrecer escuchar', async () => {
  render(<App />)
  await click('▶ Escuchar')
  expect(screen.getByRole('button', { name: '⏸ Pausar' })).toBeTruthy()
  act(() => lastSource.onended?.())
  expect(screen.getByRole('button', { name: '▶ Escuchar' })).toBeTruthy()
})

test('cada error revela un hint y sin adivinar igual se pasa a la segunda fase', async () => {
  render(<App />)
  await click('Pasar')
  expect(screen.getByText('Es de Argentina')).toBeTruthy()
  expect(screen.queryByText('Es de rock')).toBeNull()
  await click('Pasar')
  await click('Pasar')
  await click('Pasar')
  expect(screen.getByText(/Era Persiana Americana, de Soda Stereo/)).toBeTruthy()
  await click('Continuar')
  expect(await screen.findByLabelText('Disco')).toBeTruthy()
})

test('partida completa y resultado sin la diferencia de años', async () => {
  render(<App />)
  await click('Pasar')
  await type('Banda', 'soda stereo')
  await type('Canción', 'persiana americana')
  await click('Responder')
  await click('Continuar')
  await type('Disco', 'signos')
  await click('Responder')
  await click('Continuar')
  await type('Año', '1988')
  await click('Responder')
  expect(screen.getByText(/±2/)).toBeTruthy()
  await click('Continuar')
  await type('Número de tema', '5')
  await click('Responder')
  await click('Continuar')
  // el orden inicial es aleatorio: dejarlo correcto
  const first = (await screen.findAllByRole('listitem')).find((li) => li.dataset.disc)!
  if (first.dataset.disc !== 'Soda Stereo') await click('Subir Soda Stereo')
  await click('Responder')
  await click('Continuar')
  await type('Canción del mismo disco', 'signos')
  await click('Responder')
  await click('Continuar')
  expect(screen.getByTestId('share').textContent).toBe(
    'Pistas #1 — 14/18\n🎵 2/4\n💿 ✅\n🗓️ 🟨\n🔢 ✅\n⏮️ ✅\n🎶 ✅',
  )
})
