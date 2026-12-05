// @vitest-environment jsdom
import { act, cleanup, render, screen, waitFor } from '@testing-library/react'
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
    { type: 'disc', answer: 20, options: [1, 20] },
    { type: 'year', answer: 1986 },
    { type: 'trackNumber', answer: 5 },
    { type: 'arrange', answer: [1, 20] },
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

const collection = (id: number, name: string) => ({
  wrapperType: 'collection',
  collectionId: id,
  collectionName: name,
  artworkUrl100: `https://covers/${id}/100x100bb.jpg`,
})
const track = {
  ...collection(20, 'Signos'),
  wrapperType: 'track',
  previewUrl: 'https://preview',
  trackCount: 8,
}

function itunes(url: string) {
  if (url.includes('entity=song')) return [collection(20, 'Signos'), { wrapperType: 'track', trackName: 'Prófugos' }]
  if (url.includes('id=10&')) return [track]
  if (url.includes('id=1,20&')) return [collection(1, 'Soda Stereo'), collection(20, 'Signos')]
  return []
}

let served: Puzzle
let plan: Record<string, string>

const catalog = [
  { band: 'Soda Stereo', itunesArtistId: 1, albums: [{ itunesId: 20, title: 'Signos', year: 1986, songs: ['Persiana Americana', 'Prófugos'] }] },
  { band: 'Virus', itunesArtistId: 2, albums: [{ itunesId: 30, title: 'Locura', year: 1985, songs: ['Pronta Entrega', 'Prófugos'] }] },
]

beforeEach(() => {
  served = puzzle
  plan = { '2000-01-01': 'x' }
  vi.stubGlobal('AudioContext', FakeAudioContext)
  vi.stubGlobal('fetch', async (url: string) => {
    const body = url.endsWith('puzzles.json') ? [served] : url.endsWith('catalog.json') ? catalog : url.endsWith('schedule.json') ? plan : { results: itunes(url) }
    return { ok: true, json: async () => body, arrayBuffer: async () => new ArrayBuffer(0) }
  })
})
afterEach(() => {
  cleanup()
  localStorage.clear()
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
  expect(await screen.findByText(/Era Persiana Americana, de Soda Stereo/)).toBeTruthy()
  await click('Continuar')
  expect(await screen.findByRole('heading', { name: '¿En qué disco salió?' })).toBeTruthy()
})

test('el tocadiscos gira solo mientras suena', async () => {
  render(<App />)
  const deck = await screen.findByTestId('turntable')
  expect(deck.classList.contains('playing')).toBe(false)
  await click('▶ Escuchar')
  expect(deck.classList.contains('playing')).toBe(true)
  await click('⏸ Pausar')
  expect(deck.classList.contains('playing')).toBe(false)
})

test('al salir de la fase de la canción se corta el audio', async () => {
  render(<App />)
  await click('▶ Escuchar')
  await type('Banda', 'soda stereo')
  await type('Canción', 'persiana americana')
  await click('Responder')
  await waitFor(() => expect(stop).toHaveBeenCalled())
})

test('no muestra la tapa del disco si todavía falta adivinarlo', async () => {
  served = { ...puzzle, puzzles: [{ type: 'year', answer: 1986 }, { type: 'disc', answer: 20, options: [1, 20] }] }
  render(<App />)
  for (let i = 0; i < 4; i++) await click('Pasar')
  await click('Continuar')
  expect(await screen.findByLabelText('Año')).toBeTruthy()
  expect(screen.queryByRole('img')).toBeNull()
  expect(screen.queryByText(/Signos/)).toBeNull()
})

test('partida completa y resultado sin la diferencia de años', async () => {
  render(<App />)
  await click('Pasar')
  await type('Banda', 'soda stereo')
  await type('Canción', 'persiana americana')
  await click('Responder')
  await click('Continuar')

  // disco: se elige por tapa
  await click('Signos')
  await click('Responder')
  await click('Continuar')

  // año: ya con la tapa a la vista, escribiendo y ajustando con los botones
  await screen.findByLabelText('Año')
  expect(screen.getByRole('img', { name: 'Tapa de Signos' }).getAttribute('src')).toBe('https://covers/20/600x600bb.jpg')
  await user.clear(screen.getByLabelText('Año'))
  await type('Año', '1987')
  await click('Sumar un año')
  await click('Responder')
  expect(await screen.findByText(/±2/)).toBeTruthy()
  await click('Continuar')

  // número de tema: ocho lugares, se toca el que corresponde
  expect(await screen.findAllByRole('button', { name: /^Lugar \d/ })).toHaveLength(8)
  await click('Lugar 5')
  expect(screen.getByRole('button', { name: 'Lugar 5: Persiana Americana' })).toBeTruthy()
  await click('Responder')
  await click('Continuar')

  // ordenar: el orden inicial nunca es el correcto, así que con dos discos alcanza intercambiarlos
  await click('Signos')
  await click('Soda Stereo')
  await click('Responder')
  await click('Continuar')

  await type('Canción del mismo disco', 'profugos')
  await click('Responder')
  await click('Continuar')
  expect((await screen.findByTestId('share')).textContent).toBe(
    'Pistas #1 — 14/18\n🎵 2/4\n💿 ✅\n🗓️ 🟨\n🔢 ✅\n⏮️ ✅\n🎶 ✅',
  )
})

const field = async (name: string) => (await screen.findByRole('combobox', { name })) as HTMLInputElement
const openList = async (name: string) => user.click(await field(name))
const listed = () => screen.queryAllByRole('option').map((o) => o.textContent)

test('la canción va primero y sin banda lista todas las canciones', async () => {
  render(<App />)
  await field('Banda')
  expect(screen.getAllByRole('combobox').map((c) => c.getAttribute('aria-label'))).toEqual(['Canción', 'Banda'])
  await openList('Canción')
  expect(listed()).toEqual(['Persiana Americana', 'Prófugos', 'Pronta Entrega'])
})

test('una canción de una sola banda completa la banda', async () => {
  render(<App />)
  await openList('Canción')
  await pick('Persiana Americana')
  expect((await field('Banda')).value).toBe('Soda Stereo')
  await click('Responder')
  expect(await screen.findByText('¡Bien! +5')).toBeTruthy()
})

test('una canción de varias bandas deja elegir solo entre ellas', async () => {
  served = { ...puzzle, song: 'Prófugos' }
  render(<App />)
  await openList('Canción')
  await pick('Prófugos')
  expect((await field('Banda')).value).toBe('')
  await openList('Banda')
  expect(listed()).toEqual(['Soda Stereo', 'Virus'])
})

test('la banda autocompletada se descarta al cambiar de canción y no limita la lista', async () => {
  render(<App />)
  await openList('Canción')
  await pick('Persiana Americana')
  await openList('Canción')
  expect(listed()).toContain('Pronta Entrega')
  await pick('Prófugos')
  expect((await field('Banda')).value).toBe('')
})

test('con una banda elegida a mano se listan solo sus canciones', async () => {
  render(<App />)
  await openList('Banda')
  await pick('Virus')
  await openList('Canción')
  expect(listed()).toEqual(['Prófugos', 'Pronta Entrega'])
  await pick('Prófugos')
  expect((await field('Banda')).value).toBe('Virus')
})

const pick = async (name: string) => user.click(await screen.findByRole('option', { name }))

test('al cambiar de pantalla la anterior sale antes de que entre la siguiente', async () => {
  render(<App />)
  const screenEl = () => screen.getByTestId('screen')
  await screen.findByTestId('turntable')
  expect(screenEl().classList.contains('fx-fade')).toBe(true)
  for (let i = 0; i < 4; i++) await click('Pasar')
  // sale la canción: sigue a la vista, pero ya no se puede tocar
  expect(screenEl().classList.contains('leaving')).toBe(true)
  expect(screenEl().hasAttribute('inert')).toBe(true)
  await screen.findByRole('button', { name: 'Continuar' })
  expect(screenEl().classList.contains('fx-zoom-in')).toBe(true)
  expect(screenEl().classList.contains('leaving')).toBe(false)
  await click('Continuar')
  await screen.findByRole('heading', { name: '¿En qué disco salió?' })
  expect(screenEl().classList.contains('fx-right')).toBe(true)
})

const reload = () => {
  cleanup()
  render(<App />)
}

test('recargar no devuelve los intentos gastados', async () => {
  render(<App />)
  await click('Pasar')
  await click('Pasar')
  reload()
  expect(await screen.findByText('Es de rock')).toBeTruthy()
  expect(screen.getByLabelText('Intento 3 de 4')).toBeTruthy()
})

test('recargar apenas se responde conserva la respuesta, y se puede seguir', async () => {
  render(<App />)
  for (let i = 0; i < 4; i++) await click('Pasar')
  // sin esperar a que termine la transición
  reload()
  expect(await screen.findByText('No salió +0')).toBeTruthy()
  await click('Continuar')
  await screen.findByRole('heading', { name: '¿En qué disco salió?' })
  reload()
  expect(await screen.findByRole('heading', { name: '¿En qué disco salió?' })).toBeTruthy()
})

test('un puzzle terminado se abre en el resultado', async () => {
  served = { ...puzzle, puzzles: [{ type: 'year', answer: 1986 }] }
  render(<App />)
  for (let i = 0; i < 4; i++) await click('Pasar')
  await click('Continuar')
  await screen.findByLabelText('Año')
  await click('Responder')
  await click('Continuar')
  const result = (await screen.findByTestId('share')).textContent
  reload()
  expect((await screen.findByTestId('share')).textContent).toBe(result)
})

test('sin ningún puzzle programado hasta hoy, lo avisa', async () => {
  plan = { '2999-01-01': 'x' }
  render(<App />)
  expect(await screen.findByText('Todavía no hay puzzle para hoy.')).toBeTruthy()
})
