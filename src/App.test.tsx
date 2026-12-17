// @vitest-environment jsdom
import { act, cleanup, fireEvent, render, screen, waitFor } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { afterEach, beforeEach, describe, expect, test, vi } from 'vitest'
import App from './App'
import type { Puzzle } from './lib/game'

const puzzle: Puzzle = {
  id: 'x',
  source: { type: 'itunes', itunesId: 10 },
  clips: [{ start: 1, end: 6 }, { start: 1, end: 10 }, { start: 0, end: 15 }, { start: 20, end: 30 }],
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
// las notas de la escala suenan con osciladores: se anota la frecuencia de cada uno
const heard: number[] = []
// el reloj del audio falso: cada prueba lo mueve a mano
const clock = { now: 0 }
class FakeAudioContext {
  destination = {}
  get currentTime() {
    return clock.now
  }
  createOscillator = () => {
    const oscillator = { type: '', frequency: { value: 0 }, connect: vi.fn(), start: () => void heard.push(oscillator.frequency.value), stop: vi.fn() }
    return oscillator
  }
  createGain = () => ({
    gain: { value: 0, setValueAtTime: vi.fn(), linearRampToValueAtTime: vi.fn(), exponentialRampToValueAtTime: vi.fn() },
    connect: vi.fn(),
  })
  resume = vi.fn()
  decodeAudioData = async () => ({ duration: 30 })
  createBufferSource = () => (lastSource = { connect: vi.fn(), start, stop, buffer: null, onended: null } as FakeSource)
}

// las vistas previas de la escala suenan con un <audio>, que jsdom no reproduce
const played: string[] = []
const paused = vi.fn()
class FakeAudio {
  src: string
  constructor(src: string) {
    this.src = src
  }
  onended: (() => void) | null = null
  play = async () => void played.push(this.src)
  pause = () => paused()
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
  if (url.includes('id=101,102,103&'))
    return [101, 102, 103].map((id) => ({
      wrapperType: 'track', trackId: id, trackName: `Tema ${id}`, previewUrl: `https://preview/${id}`, collectionName: `Disco ${id}`,
      artworkUrl100: `https://covers/t${id}/100x100bb.jpg`,
    }))
  if (url.includes('id=10&')) return [track]
  if (url.includes('id=1,20&')) return [collection(1, 'Soda Stereo'), collection(20, 'Signos')]
  return []
}

let served: Puzzle
let others: Puzzle[]
let plan: Record<string, string>

const baseCatalog = [
  { band: 'Soda Stereo', itunesArtistId: 1, albums: [{ itunesId: 20, title: 'Signos', year: 1986, songs: ['Persiana Americana', 'Prófugos'] }] },
  { band: 'Virus', itunesArtistId: 2, albums: [{ itunesId: 30, title: 'Locura', year: 1985, songs: ['Pronta Entrega', 'Prófugos'] }] },
]
let catalog = baseCatalog

beforeEach(() => {
  // salvo en las pruebas de las reglas, quien juega ya las vio
  localStorage.setItem('pistas:reglas-vistas', '1')
  clock.now = 0
  catalog = baseCatalog
  served = puzzle
  others = []
  plan = { '2000-01-01': 'x' }
  vi.stubGlobal('AudioContext', FakeAudioContext)
  vi.stubGlobal('Audio', FakeAudio)
  vi.stubGlobal('fetch', async (url: string) => {
    const body = url.endsWith('puzzles.json') ? [served, ...others] : url.endsWith('catalog.json') ? catalog : url.endsWith('schedule.json') ? plan : { results: itunes(url) }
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

test('sin adivinar igual se pasa a la segunda fase', async () => {
  render(<App />)
  await giveUp()
  await screen.findByText('No salió')
  expect(detail().textContent).toBe('Era Persiana Americana, de Soda Stereo')
  // canción y banda resaltadas
  expect(highlighted()).toEqual(['Persiana Americana', 'Soda Stereo'])
  await click('Continuar')
  expect(await screen.findByRole('heading', { name: '¿En qué disco salió?' })).toBeTruthy()
})

const detail = () => document.querySelector('.detail')!
const highlighted = () => [...detail().querySelectorAll('b')].map((b) => b.textContent)

/** gasta las tres oportunidades pidiendo pistas y se rinde */
async function giveUp() {
  for (let i = 0; i < 3; i++) await click('Revelar pista')
  await click('Rendirse')
}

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
  await giveUp()
  await click('Continuar')
  expect(await screen.findByLabelText('Año')).toBeTruthy()
  expect(screen.queryByRole('img')).toBeNull()
  expect(screen.queryByText(/Signos/)).toBeNull()
})

test('partida completa y resultado sin la diferencia de años', async () => {
  render(<App />)
  await click('Revelar pista')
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
  expect(detail().textContent).toBe('Salió en 1986. Dijiste 1988 (±2).')
  expect(highlighted()).toEqual(['1986', '1988'])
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
    'Pistas #1 — 130/140\n🎵 📝✅\n💿 ✅\n🗓️ 🟨\n🔢 ✅\n⏮️ ✅\n🎶 ✅' + `\n\n${window.location.origin}/`,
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
  expect(await screen.findByText('¡Bien! +40')).toBeTruthy()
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
  await giveUp()
  // sale la canción: sigue a la vista, pero ya no se puede tocar
  expect(screenEl().classList.contains('leaving')).toBe(true)
  expect(screenEl().hasAttribute('inert')).toBe(true)
  await screen.findByRole('button', { name: 'Continuar' })
  expect(screenEl().classList.contains('fx-zoom-in')).toBe(true)
  expect(screenEl().classList.contains('leaving')).toBe(false)
  await click('Continuar')
  await screen.findByRole('heading', { name: '¿En qué disco salió?' })
  expect(screenEl().classList.contains('fx-right')).toBe(true)
  const step = document.querySelector('.step')!
  expect(step.textContent).toBe('1 de 5 · Persiana Americana')
  expect(step.querySelector('b')?.textContent).toBe('Persiana Americana')
  expect(screen.queryByText(/Fase 2/)).toBeNull()
})

const score = () => screen.getByTestId('score').textContent
const change = () => screen.queryByTestId('score-change')?.textContent ?? null

const reload = () => {
  cleanup()
  render(<App />)
}

test('recargar no devuelve los intentos gastados', async () => {
  render(<App />)
  await click('Revelar pista')
  await click('Revelar pista')
  reload()
  expect(await screen.findByText('Es de rock')).toBeTruthy()
  expect(score()).toBe('Puntaje: 36')
})

test('recargar apenas se responde conserva la respuesta, y se puede seguir', async () => {
  render(<App />)
  await giveUp()
  // sin esperar a que termine la transición
  reload()
  expect(await screen.findByText('No salió')).toBeTruthy()
  await click('Continuar')
  await screen.findByRole('heading', { name: '¿En qué disco salió?' })
  reload()
  expect(await screen.findByRole('heading', { name: '¿En qué disco salió?' })).toBeTruthy()
})

test('un puzzle terminado se abre en el resultado', async () => {
  served = { ...puzzle, puzzles: [{ type: 'year', answer: 1986 }] }
  render(<App />)
  await giveUp()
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

describe('oportunidades de la canción', () => {
  const guess = async (song: string, band: string) => {
    const songInput = await screen.findByLabelText('Canción')
    await user.clear(songInput)
    await user.type(songInput, song)
    await user.clear(screen.getByLabelText('Banda'))
    await user.type(screen.getByLabelText('Banda'), band)
    await click('Responder')
  }
  const wrong = () => guess('otra', 'otra')
  const right = () => guess('persiana americana', 'soda stereo')

  test('arriesgar y errar gasta una oportunidad y resta 1 sin revelar nada', async () => {
    render(<App />)
    await wrong()
    expect(screen.getByRole('status').textContent).toBe('No es. Te quedan 3 intentos.')
    expect(score()).toBe('Puntaje: 39')
    expect(screen.queryByText('Es de Argentina')).toBeNull()
    expect((screen.getByLabelText('Canción') as HTMLInputElement).value).toBe('')
  })

  test('al errar enviando con Enter se cierra la lista, así se ve el aviso', async () => {
    render(<App />)
    await user.type(await screen.findByLabelText('Canción'), 'otra')
    await user.type(screen.getByLabelText('Banda'), 'vir{Enter}')
    expect(screen.getByRole('status')).toBeTruthy()
    expect(screen.queryAllByRole('option')).toEqual([])
  })

  const rows = () => [...document.querySelectorAll('.hint')].map((row) => row.textContent)

  test('cada oportunidad ocupa en orden el lugar de una pista', async () => {
    render(<App />)
    await guess('La grasa de las capitales', 'Serú Girán')
    expect(rows()[0]).toBe('❌ La grasa de las capitales · Serú Girán')
    expect(rows()[1]).toBe('?????')
    expect(rows()[2]).toBe('?????')
    await click('Revelar pista')
    await click('Pedir clip')
    expect(rows()[0]).toBe('❌ La grasa de las capitales · Serú Girán')
    expect(rows()[1]).toBe('Es de rock')
    expect(rows()[2]).toMatch(/Clip 2/)
    expect(screen.queryByText('Es de Argentina')).toBeNull()
    expect(score()).toBe('Puntaje: 32')
  })

  test('las respuestas erradas siguen a la vista al recargar', async () => {
    render(<App />)
    await guess('Signos', 'otra')
    reload()
    expect(await screen.findByText('❌ Signos · otra')).toBeTruthy()
  })

  test('pista, error, clip y acierto', async () => {
    render(<App />)
    await click('Revelar pista')
    await wrong()
    await click('Pedir clip')
    await right()
    expect(await screen.findByText('¡Bien! +32')).toBeTruthy()
  })

  const button = (name: string) => screen.getByRole('button', { name })
  const nextBox = () => [...document.querySelectorAll('.hint')].findIndex((box) => box.classList.contains('next'))

  test('revelar y pedir clip están junto a Responder, y llenan el lugar que sigue', async () => {
    render(<App />)
    await screen.findByTestId('turntable')
    for (const name of ['Revelar pista', 'Pedir clip']) {
      expect(screen.getAllByRole('button', { name })).toHaveLength(1)
      expect(button(name).parentElement).toBe(button('Responder').parentElement)
    }
    expect(button('Revelar pista').textContent).toBe('💡')
    expect(button('Pedir clip').textContent).toBe('🔊')
    expect(button('Pedir clip').classList.contains('primary')).toBe(true)
    expect(button('Revelar pista').dataset.tip).toBe('Revelar una pista')
    expect(button('Pedir clip').dataset.tip).toBe('Escuchar otro clip')
    expect(screen.queryByText(/Pista \d/)).toBeNull()
    expect(nextBox()).toBe(0)
    await click('Revelar pista')
    expect(nextBox()).toBe(1)
  })

  test('pedir clip lo deja en su lugar y lo reproduce', async () => {
    render(<App />)
    await click('Pedir clip')
    expect(start.mock.calls).toEqual([[0, 1, 9]])
    expect(button('Pausar clip 2').closest('.hint')).toBeTruthy()
    // el botón de arriba sigue siendo el del clip original
    expect(button('▶ Escuchar')).toBeTruthy()
    expect(screen.getByTestId('turntable').classList.contains('playing')).toBe(true)
    expect(score()).toBe('Puntaje: 35')
  })

  test('arriba suena el clip original y en su lugar cada clip pedido', async () => {
    render(<App />)
    await click('Pedir clip')
    await click('▶ Escuchar')
    expect(button('Escuchar clip 2')).toBeTruthy()
    await click('⏸ Pausar')
    await click('Escuchar clip 2')
    await click('Pausar clip 2')
    expect(screen.getByTestId('turntable').classList.contains('playing')).toBe(false)
    expect(start.mock.calls).toEqual([[0, 1, 9], [0, 1, 5], [0, 1, 9]])
  })

  test('en el último intento no se pide más nada: se responde o se rinde', async () => {
    render(<App />)
    for (let i = 0; i < 3; i++) await wrong()
    for (const name of ['Revelar pista', 'Pedir clip']) expect(screen.queryByRole('button', { name })).toBeNull()
    expect(screen.getByRole('button', { name: 'Rendirse' }).parentElement).toBe(screen.getByRole('button', { name: 'Responder' }).parentElement)
    await wrong()
    expect(await screen.findByText('No salió')).toBeTruthy()
  })

  describe('banda acertada', () => {
    const bandField = () => screen.getByLabelText('Banda') as HTMLInputElement

    test('errar la canción con la banda correcta la deja fija, sin costo extra', async () => {
      render(<App />)
      await guess('otra', 'soda stereo')
      expect(score()).toBe('Puntaje: 39')
      expect(bandField().value).toBe('Soda Stereo')
      expect(bandField().disabled).toBe(true)
    })

    test('con la banda fija solo queda adivinar la canción y no se puede revelar', async () => {
      render(<App />)
      await guess('otra', 'soda stereo')
      await click('Revelar pista')
      expect((screen.getByRole('button', { name: 'Revelar artista' }) as HTMLButtonElement).disabled).toBe(true)
      await type('Canción', 'persiana americana')
      await click('Responder')
      expect(await screen.findByText('¡Bien! +37')).toBeTruthy()
    })

    test('ese error se marca en amarillo y los demás siguen en rojo', async () => {
      render(<App />)
      await guess('otra', 'soda stereo')
      const row = (await screen.findByText(/^🟨 otra/)) as HTMLElement
      expect(row.textContent).toBe('🟨 otra · soda stereo')
      expect(row.className).toContain('near')
      await type('Canción', 'otra')
      await click('Responder')
      expect((await screen.findByText(/^❌ otra/)).className).not.toContain('near')
    })

    test('con la banda equivocada no se fija', async () => {
      render(<App />)
      await guess('otra', 'otra')
      expect(bandField().disabled).toBe(false)
      expect(bandField().value).toBe('')
    })

    test('recargar lo conserva', async () => {
      const { unmount } = render(<App />)
      await guess('otra', 'soda stereo')
      unmount()
      render(<App />)
      expect(((await screen.findByLabelText('Banda')) as HTMLInputElement).disabled).toBe(true)
    })
  })

  describe('revelar al artista', () => {
    const askBand = () => screen.getByRole('button', { name: 'Revelar artista' }) as HTMLButtonElement

    test('está deshabilitado hasta gastar dos oportunidades', async () => {
      render(<App />)
      await screen.findByTestId('turntable')
      expect(askBand().disabled).toBe(true)
      await wrong()
      expect(askBand().disabled).toBe(true)
      await click('Revelar pista')
      expect(askBand().disabled).toBe(false)
    })

    test('deshabilitado explica en un tooltip cuándo se desbloquea', async () => {
      render(<App />)
      await screen.findByTestId('turntable')
      expect(askBand().parentElement?.dataset.tip).toBe('Se desbloquea en el segundo intento')
      await wrong()
      await click('Revelar pista')
      expect(askBand().parentElement?.dataset.tip).toBe('Resta 20 puntos')
    })

    test('resta la mitad del máximo, completa la banda y la deja fija; solo falta la canción', async () => {
      render(<App />)
      await wrong()
      await click('Revelar pista')
      await click('Revelar artista')
      expect(score()).toBe('Puntaje: 17')
      const band = screen.getByLabelText('Banda') as HTMLInputElement
      expect(band.value).toBe('Soda Stereo')
      expect(band.disabled).toBe(true)
      expect(askBand().disabled).toBe(true)
      await type('Canción', 'persiana americana')
      await click('Responder')
      expect(await screen.findByText('¡Bien! +17')).toBeTruthy()
    })

    test('errar con la banda pedida no la borra', async () => {
      render(<App />)
      await wrong()
      await click('Revelar pista')
      await click('Revelar artista')
      await type('Canción', 'otra')
      await click('Responder')
      expect((screen.getByLabelText('Banda') as HTMLInputElement).value).toBe('Soda Stereo')
    })

    test('recargar lo conserva', async () => {
      const { unmount } = render(<App />)
      await wrong()
      await click('Revelar pista')
      await click('Revelar artista')
      unmount()
      render(<App />)
      expect(((await screen.findByLabelText('Banda')) as HTMLInputElement).disabled).toBe(true)
      expect(score()).toBe('Puntaje: 17')
    })

    test('en el último intento también se puede pedir', async () => {
      render(<App />)
      for (let i = 0; i < 3; i++) await wrong()
      await click('Revelar artista')
      expect(score()).toBe('Puntaje: 17')
    })
  })

  test('antes del último intento no se ofrece rendirse', async () => {
    render(<App />)
    await screen.findByTestId('turntable')
    expect(screen.queryByRole('button', { name: 'Rendirse' })).toBeNull()
  })

  test('pedir pista o clip no borra lo que se estaba escribiendo', async () => {
    render(<App />)
    await user.type(await screen.findByLabelText('Canción'), 'persi')
    await click('Pedir clip')
    await click('Revelar pista')
    expect((screen.getByLabelText('Canción') as HTMLInputElement).value).toBe('persi')
  })

  test('recargar conserva lo gastado', async () => {
    render(<App />)
    await click('Pedir clip')
    await wrong()
    reload()
    expect(await screen.findByRole('button', { name: 'Escuchar clip 2' })).toBeTruthy()
    expect(score()).toBe('Puntaje: 34')
  })
})

describe('puntaje', () => {
  test('arranca en 40, sin cambios a la vista', async () => {
    render(<App />)
    await screen.findByTestId('turntable')
    expect(score()).toBe('Puntaje: 40')
    expect(change()).toBeNull()
    // la cabecera es una fila con el título y el número; el puntaje va debajo de toda ella
    expect(screen.getByText('#1').closest('header')).toBeTruthy()
    expect(screen.getByTestId('score').closest('header')).toBeNull()
  })

  test('cada descuento aparece en el momento y se va al terminar la animación', async () => {
    render(<App />)
    await click('Revelar pista')
    expect(change()).toBe('−2')
    expect(screen.getByTestId('score-change').classList.contains('loss')).toBe(true)
    await click('Pedir clip')
    expect(change()).toBe('−5')
    // jsdom no tiene AnimationEvent, así que React escucha el nombre con prefijo
    fireEvent(screen.getByTestId('score-change'), new Event('webkitAnimationEnd', { bubbles: true }))
    expect(change()).toBeNull()
    await user.type(screen.getByLabelText('Canción'), 'otra')
    await user.type(screen.getByLabelText('Banda'), 'otra')
    await click('Responder')
    expect(change()).toBe('−1')
    expect(score()).toBe('Puntaje: 32')
  })

  test('sigue entre fases: no adivinar lo deja en 0 y los desafíos suman', async () => {
    served = { ...puzzle, puzzles: [{ type: 'year', answer: 1986 }] }
    render(<App />)
    await giveUp()
    await screen.findByText('No salió')
    expect(score()).toBe('Puntaje: 0')
    expect(change()).toBe('−34')
    await click('Continuar')
    await user.clear(await screen.findByLabelText('Año'))
    await type('Año', '1986')
    await click('Responder')
    // en la segunda fase el sello no repite los puntos: ya se ven arriba
    await screen.findByText('¡Bien!')
    expect(score()).toBe('Puntaje: 20')
    // lo ganado se muestra en verde
    expect(change()).toBe('+20')
    expect(screen.getByTestId('score-change').classList.contains('gain')).toBe(true)
  })

  test('al recargar no repite el descuento', async () => {
    render(<App />)
    await click('Revelar pista')
    reload()
    await screen.findByTestId('turntable')
    expect(score()).toBe('Puntaje: 38')
    expect(change()).toBeNull()
  })
})

describe('reglas', () => {
  const firstVisit = () => localStorage.removeItem('pistas:reglas-vistas')
  const rules = () => screen.queryByRole('dialog', { name: 'Cómo se juega' })

  test('la primera vez se abren solas, con el juego bloqueado detrás', async () => {
    firstVisit()
    render(<App />)
    await screen.findByTestId('turntable')
    expect(rules()).toBeTruthy()
    expect(screen.getByRole('main', { hidden: true }).hasAttribute('inert')).toBe(true)
    expect(rules()!.textContent).toMatch(/40 puntos.*−1.*−2.*−5/s)
  })

  test('una vez cerradas no vuelven a abrirse solas', async () => {
    firstVisit()
    render(<App />)
    await click('¡A jugar!')
    expect(rules()).toBeNull()
    expect(screen.getByRole('main').hasAttribute('inert')).toBe(false)
    reload()
    await screen.findByTestId('turntable')
    expect(rules()).toBeNull()
  })

  test('el signo de pregunta va antes del número de juego', async () => {
    render(<App />)
    await screen.findByTestId('turntable')
    expect(screen.getByText('#1').parentElement!.textContent).toBe('?#1')
  })

  test('el signo de pregunta las vuelve a mostrar, y Escape las cierra', async () => {
    render(<App />)
    await screen.findByTestId('turntable')
    expect(rules()).toBeNull()
    await click('Cómo se juega')
    expect(rules()).toBeTruthy()
    await user.keyboard('{Escape}')
    expect(rules()).toBeNull()
  })

  test('abrir las reglas no pierde lo que se estaba escribiendo', async () => {
    render(<App />)
    await user.type(await screen.findByLabelText('Canción'), 'persi')
    await click('Cómo se juega')
    await click('¡A jugar!')
    expect((screen.getByLabelText('Canción') as HTMLInputElement).value).toBe('persi')
  })
})

describe('orden correcto de los discos', () => {
  async function toArrange() {
    served = { ...puzzle, puzzles: [{ type: 'arrange', answer: [1, 20] }] }
    render(<App />)
    await giveUp()
    await click('Continuar')
    await screen.findByRole('heading', { name: 'Del más viejo al más nuevo' })
  }
  const shown = () => [...document.querySelectorAll('.timeline li')].map((li) => li.textContent)

  test('al errar muestra las tapas en el orden correcto', async () => {
    await toArrange()
    // el orden inicial nunca es el correcto
    await click('Responder')
    expect(await screen.findByRole('list', { name: 'Orden correcto' })).toBeTruthy()
    expect(shown()).toEqual(['1Soda Stereo', '2Signos'])
    expect([...document.querySelectorAll('.timeline img')].map((i) => i.getAttribute('src'))).toEqual([
      'https://covers/1/600x600bb.jpg',
      'https://covers/20/600x600bb.jpg',
    ])
    // en lugar de la tapa del disco de la canción y del renglón con flechas
    expect(document.querySelector('.sleeve')).toBeNull()
    expect(screen.queryByText(/→/)).toBeNull()
  })

  test('sigue a la vista al recargar', async () => {
    await toArrange()
    await click('Responder')
    await screen.findByRole('list', { name: 'Orden correcto' })
    reload()
    expect(await screen.findByRole('list', { name: 'Orden correcto' })).toBeTruthy()
  })

  test('al acertar no hace falta mostrarlo', async () => {
    await toArrange()
    await click('Signos')
    await click('Soda Stereo')
    await click('Responder')
    await screen.findByText('¡Bien!')
    expect(screen.queryByRole('list', { name: 'Orden correcto' })).toBeNull()
  })
})

test('otra canción: en vez de la lista entera nombra algunas del disco', async () => {
  served = { ...puzzle, puzzles: [{ type: 'anotherSong', answers: ['Signos', 'Prófugos', 'El Rito', 'No Existes', 'En el Camino'] }] }
  render(<App />)
  await giveUp()
  await click('Continuar')
  await screen.findByLabelText('Canción del mismo disco')
  expect(screen.queryByText(/Una sola oportunidad/)).toBeNull()
  await user.type(screen.getByLabelText('Canción del mismo disco'), 'otra cosa')
  await click('Responder')
  await screen.findByText('No')
  expect(detail().textContent).toMatch(/^En el mismo disco estaban .+, .+ y .+\.$/)
  expect(highlighted()).toHaveLength(3)
  expect(screen.queryByText(/Valían/)).toBeNull()
})

test('copiar resultado incluye el link al juego, sin los parámetros de la dirección', async () => {
  served = { ...puzzle, puzzles: [] }
  window.history.replaceState(null, '', '/pistas/?n=1&reset')
  const copied = vi.fn(async () => {})
  Object.defineProperty(navigator, 'clipboard', { value: { writeText: copied }, configurable: true })
  render(<App />)
  await giveUp()
  await click('Continuar')
  await click('Copiar resultado')
  expect(copied).toHaveBeenCalledWith(`Pistas #1 — 0/40\n🎵 📝📝📝❌\n\n${window.location.origin}/pistas/`)
  window.history.replaceState(null, '', '/')
})

describe('otra canción: selector', () => {
  async function toAnotherSong(overrides: Partial<Puzzle> = {}) {
    served = { ...puzzle, puzzles: [{ type: 'anotherSong', answers: [] }], ...overrides }
    render(<App />)
    await giveUp()
    await click('Continuar')
    return screen.findByRole('combobox', { name: 'Canción del mismo disco' })
  }
  const options = () => screen.queryAllByRole('option').map((o) => o.textContent)

  test('lista las canciones de toda la banda, menos la que se está jugando', async () => {
    const box = await toAnotherSong({ band: 'Virus', song: 'Pronta Entrega' })
    await user.click(box)
    // del catálogo (Prófugos) y del disco según iTunes (Prófugos, repetida)
    expect(options()).toEqual(['Prófugos'])
  })

  test('elegir una del disco suma', async () => {
    const box = await toAnotherSong()
    await user.click(box)
    expect(options()).toEqual(['Prófugos'])
    await user.click(screen.getByRole('option', { name: 'Prófugos' }))
    await click('Responder')
    await screen.findByText('¡Bien!')
  })

  test('una banda fuera del catálogo no muestra opciones, para no delatar la respuesta', async () => {
    const box = await toAnotherSong({ band: 'Otra Banda' })
    await user.click(box)
    expect(options()).toEqual([])
    await user.type(box, 'profugos')
    await click('Responder')
    await screen.findByText('¡Bien!')
  })
})

describe('puzzles anteriores', () => {
  const calendar = () => screen.queryByRole('dialog', { name: 'Puzzles anteriores' })
  const entries = () => screen.getAllByRole('link').map((a) => [a.textContent, a.getAttribute('href')])

  async function openCalendar() {
    others = [
      { ...puzzle, id: 'y', song: 'Secreto' },
      { ...puzzle, id: 'z' },
    ]
    plan = { '2000-01-01': 'y', '2000-01-02': 'x', '2999-01-01': 'z' }
    render(<App />)
    await screen.findByTestId('turntable')
    await click('Puzzles anteriores')
  }

  test('el calendario está junto al botón de las reglas', async () => {
    render(<App />)
    await screen.findByTestId('turntable')
    const button = screen.getByRole('button', { name: 'Puzzles anteriores' })
    expect(button.nextElementSibling).toBe(screen.getByRole('button', { name: 'Cómo se juega' }))
  })

  test('lista los publicados con su link, sin los futuros ni nombrar canciones', async () => {
    await openCalendar()
    expect(entries().map(([, href]) => href)).toEqual(['?n=2', '?n=1'])
    expect(entries()[0][0]).toMatch(/#2.*Jugando/)
    expect(entries()[1][0]).toMatch(/#1.*Sin jugar/)
    expect(calendar()!.textContent).not.toMatch(/Secreto|Persiana|Soda|#3/)
    expect(screen.getByRole('main', { hidden: true }).hasAttribute('inert')).toBe(true)
  })

  test('muestra el puntaje de los terminados', async () => {
    render(<App />)
    await giveUp()
    await click('Continuar')
    served = { ...puzzle, puzzles: [] }
    localStorage.clear()
    localStorage.setItem('pistas:reglas-vistas', '1')
    reload()
    await giveUp()
    await click('Continuar')
    await click('Puzzles anteriores')
    expect(entries()[0][0]).toContain('0/40')
  })

  test('se cierra con Escape o con el botón', async () => {
    await openCalendar()
    await user.keyboard('{Escape}')
    expect(calendar()).toBeNull()
    await click('Puzzles anteriores')
    await click('Cerrar')
    expect(calendar()).toBeNull()
  })
})

/** juega solo la fase 1 (rindiéndose) y llega al único desafío del puzzle */
async function toChallenge(challenge: Puzzle['puzzles'][number]) {
  served = { ...puzzle, puzzles: [challenge] }
  render(<App />)
  await giveUp()
  await click('Continuar')
}

describe('trivia', () => {
  const trivia = {
    type: 'trivia' as const,
    question: 'La canción surgió de...',
    options: ['Cerati ensayando con Áznar', 'Zeta improvisando', 'Charly en un hotel'],
    answer: 1,
    note: 'Fue una zapada en el estudio.',
  }

  test('muestra la pregunta y las opciones, y no deja responder sin elegir', async () => {
    await toChallenge(trivia)
    expect(await screen.findByRole('heading', { name: 'La canción surgió de...' })).toBeTruthy()
    for (const option of trivia.options) expect(screen.getByRole('button', { name: option })).toBeTruthy()
    expect((screen.getByRole('button', { name: 'Responder' }) as HTMLButtonElement).disabled).toBe(true)
  })

  test('acertar suma 20 y aclara con la nota', async () => {
    await toChallenge(trivia)
    await click('Zeta improvisando')
    await click('Responder')
    expect(await screen.findByText('¡Bien!')).toBeTruthy()
    expect(score()).toBe('Puntaje: 20')
    expect(detail().textContent).toBe('Zeta improvisando. Fue una zapada en el estudio.')
  })

  test('errar no suma y dice cuál era', async () => {
    await toChallenge(trivia)
    await click('Charly en un hotel')
    await click('Responder')
    expect(await screen.findByText('No')).toBeTruthy()
    expect(score()).toBe('Puntaje: 0')
    expect(highlighted()).toEqual(['Zeta improvisando'])
  })

  test('la nota es opcional y el formato de la pregunta se respeta', async () => {
    await toChallenge({ ...trivia, question: 'De *dónde* surgió', note: undefined })
    expect((await screen.findByRole('heading', { level: 2 })).querySelector('em')?.textContent).toBe('dónde')
    await click('Zeta improvisando')
    await click('Responder')
    await screen.findByText('¡Bien!')
    expect(detail().textContent).toBe('Zeta improvisando.')
  })

  test('el resultado compartible lo cuenta con 💬', async () => {
    await toChallenge(trivia)
    await click('Zeta improvisando')
    await click('Responder')
    await click('Continuar')
    expect((await screen.findByTestId('share')).textContent).toContain('💬 ✅')
  })
})

describe('relámpago', () => {
  const lightning = {
    type: 'lightning' as const,
    questions: [
      { question: '¿Signos salió en 1986?', options: ['Sí', 'No'] as [string, string], answer: 0 as const },
      { question: '¿Zeta toca el bajo?', options: ['Sí', 'No'] as [string, string], answer: 1 as const },
    ],
  }
  const answer = async (name: string, next: string | null) => {
    await click(name)
    if (next) await screen.findByRole('heading', { name: next }, { timeout: 3000 })
  }

  test('se responde tocando, sin Responder, y suma por cada acierto', async () => {
    await toChallenge(lightning)
    await screen.findByRole('heading', { name: lightning.questions[0].question })
    expect(screen.queryByRole('button', { name: 'Responder' })).toBeNull()
    await answer('Sí', lightning.questions[1].question)
    await click('Sí') // error
    await screen.findByText('¡Casi!', {}, { timeout: 3000 })
    expect(score()).toBe('Puntaje: 10')
    expect(detail().textContent).toBe('Acertaste 1 de 2.')
  })

  test('acertar todas vale 20 y el resultado compartible lo cuenta con ⚡', async () => {
    await toChallenge(lightning)
    await answer('Sí', lightning.questions[1].question)
    await click('No')
    await screen.findByText('¡Bien!', {}, { timeout: 3000 })
    expect(score()).toBe('Puntaje: 20')
    await click('Continuar')
    expect((await screen.findByTestId('share')).textContent).toContain('⚡ ✅')
  })
})

describe('fase extra', () => {
  const bonus = {
    type: 'trivia' as const,
    question: '¿Quién grabó los coros?',
    options: ['Gustavo', 'Charly'],
    answer: 0,
    note: 'Dato de nicho.',
  }
  const trivia = { type: 'trivia' as const, question: 'Pregunta', options: ['Bien', 'Mal'], answer: 0 }

  async function perfectSong() {
    render(<App />)
    await type('Banda', 'soda stereo')
    await type('Canción', 'persiana americana')
    await click('Responder')
    await click('Continuar')
  }

  test('con 100% aparece al final, sin sumar puntos', async () => {
    served = { ...puzzle, puzzles: [trivia], bonus }
    await perfectSong()
    await click('Bien')
    await click('Responder')
    await click('Continuar')
    expect(await screen.findByRole('heading', { name: '¿Quién grabó los coros?' })).toBeTruthy()
    expect(document.querySelector('.step')!.textContent).toContain('Extra')
    await click('Gustavo')
    await click('Responder')
    expect(await screen.findByText('¡Bien!')).toBeTruthy()
    expect(detail().textContent).toBe('Gustavo. Dato de nicho.')
    expect(score()).toBe('Puntaje: 60')
    await click('Continuar')
    const share = (await screen.findByTestId('share')).textContent!
    expect(share).toContain('Pistas #1 — 60/60')
    expect(share).toContain('⭐ ✅')
  })

  test('errar la extra también se cuenta, sin restar', async () => {
    served = { ...puzzle, puzzles: [trivia], bonus }
    await perfectSong()
    await click('Bien')
    await click('Responder')
    await click('Continuar')
    await click('Charly')
    await click('Responder')
    await screen.findByText('No')
    await click('Continuar')
    const share = (await screen.findByTestId('share')).textContent!
    expect(share).toContain('Pistas #1 — 60/60')
    expect(share).toContain('⭐ ❌')
  })

  test('si no se llegó al 100% no aparece', async () => {
    served = { ...puzzle, puzzles: [trivia], bonus }
    await perfectSong()
    await click('Mal')
    await click('Responder')
    await click('Continuar')
    expect((await screen.findByTestId('share')).textContent).not.toContain('⭐')
    expect(screen.queryByRole('heading', { name: '¿Quién grabó los coros?' })).toBeNull()
  })

  test('un puzzle sin extra termina igual con el 100%', async () => {
    served = { ...puzzle, puzzles: [trivia] }
    await perfectSong()
    await click('Bien')
    await click('Responder')
    await click('Continuar')
    expect((await screen.findByTestId('share')).textContent).toContain('Pistas #1 — 60/60')
  })

  test('recargar en la extra no la salta ni la repite', async () => {
    served = { ...puzzle, puzzles: [trivia], bonus }
    await perfectSong()
    await click('Bien')
    await click('Responder')
    await click('Continuar')
    await screen.findByRole('heading', { name: '¿Quién grabó los coros?' })
    reload()
    expect(await screen.findByRole('heading', { name: '¿Quién grabó los coros?' })).toBeTruthy()
  })
})

describe('numeración', () => {
  beforeEach(() => {
    others = [{ ...puzzle, id: 'y', song: 'Otra' }, { ...puzzle, id: 'z' }]
    // el orden en puzzles.json no importa: manda el lugar en el calendario
    plan = { '2000-01-01': 'z', '2000-01-02': 'y', '2000-01-03': 'x' }
  })
  afterEach(() => window.history.replaceState(null, '', '/'))

  test('el número del puzzle es su posición en el calendario', async () => {
    render(<App />)
    await screen.findByTestId('turntable')
    expect(screen.getByText('#3')).toBeTruthy()
  })

  test('?n= pide por posición en el calendario', async () => {
    window.history.replaceState(null, '', '/?n=2')
    render(<App />)
    await screen.findByTestId('turntable')
    expect(screen.getByText('#2')).toBeTruthy()
  })

  test('?id= abre un puzzle sin fecha, que no tiene número', async () => {
    others = [...others, { ...puzzle, id: 'suelto', puzzles: [] }]
    window.history.replaceState(null, '', '/?id=suelto')
    render(<App />)
    await giveUp()
    await click('Continuar')
    expect((await screen.findByTestId('share')).textContent).toMatch(/^Pistas — 0\/40\n/)
    expect(screen.queryByText(/^#/)).toBeNull()
  })

  test('?id= de un puzzle con fecha conserva su número', async () => {
    window.history.replaceState(null, '', '/?id=y')
    render(<App />)
    await screen.findByTestId('turntable')
    expect(screen.getByText('#2')).toBeTruthy()
  })

  test('el resultado compartible usa ese número', async () => {
    served = { ...puzzle, puzzles: [] }
    render(<App />)
    await giveUp()
    await click('Continuar')
    expect((await screen.findByTestId('share')).textContent).toMatch(/^Pistas #3 — /)
  })
})

describe('quién la canta', () => {
  const singer = { type: 'singer' as const, answer: 'Gustavo Cerati', options: ['Gustavo Cerati', 'Zeta Bosio', 'Charly Alberti'] }

  test('pregunta por la canción del puzzle y ofrece las opciones', async () => {
    await toChallenge(singer)
    expect(await screen.findByRole('heading', { name: '¿Quién canta Persiana Americana?' })).toBeTruthy()
    for (const option of singer.options) expect(screen.getByRole('button', { name: option })).toBeTruthy()
  })

  test('acertar suma 20', async () => {
    await toChallenge(singer)
    await click('Gustavo Cerati')
    await click('Responder')
    expect(await screen.findByText('¡Bien!')).toBeTruthy()
    expect(score()).toBe('Puntaje: 20')
    expect(detail().textContent).toBe('La canta Gustavo Cerati.')
  })

  test('errar no suma y dice quién era; se cuenta con 🎤', async () => {
    await toChallenge(singer)
    await click('Zeta Bosio')
    await click('Responder')
    expect(await screen.findByText('No')).toBeTruthy()
    expect(score()).toBe('Puntaje: 0')
    expect(highlighted()).toEqual(['Gustavo Cerati'])
    await click('Continuar')
    expect((await screen.findByTestId('share')).textContent).toContain('🎤 ❌')
  })
})

describe('cuál salió primero', () => {
  const withYears = [
    {
      band: 'Soda Stereo', itunesArtistId: 1,
      albums: [
        { itunesId: 20, title: 'Signos', year: 1986, songs: ['Persiana Americana', 'Prófugos'] },
        { itunesId: 21, title: 'Canción Animal', year: 1990, songs: ['De música ligera'] },
        { itunesId: 22, title: 'Dynamo', year: 1992, songs: ['Primavera 0'] },
      ],
    },
  ]
  beforeEach(() => {
    catalog = withYears
  })

  test('con las canciones indicadas pregunta cuál salió primero', async () => {
    await toChallenge({ type: 'firstSong', songs: ['Prófugos', 'De música ligera'] })
    expect(await screen.findByRole('heading', { name: '¿Cuál salió primero?' })).toBeTruthy()
    expect(screen.getByRole('button', { name: 'Prófugos' })).toBeTruthy()
    expect(screen.getByRole('button', { name: 'De música ligera' })).toBeTruthy()
  })

  test('acertar suma 20 y muestra los años', async () => {
    await toChallenge({ type: 'firstSong', songs: ['De música ligera', 'Prófugos'] })
    await click('Prófugos')
    await click('Responder')
    expect(await screen.findByText('¡Bien!')).toBeTruthy()
    expect(score()).toBe('Puntaje: 20')
    expect(detail().textContent).toBe('Prófugos salió en 1986; De música ligera, en 1990.')
  })

  test('errar no suma; se cuenta con ⏳', async () => {
    await toChallenge({ type: 'firstSong', songs: ['De música ligera', 'Prófugos'] })
    await click('De música ligera')
    await click('Responder')
    expect(await screen.findByText('No')).toBeTruthy()
    expect(score()).toBe('Puntaje: 0')
    await click('Continuar')
    expect((await screen.findByTestId('share')).textContent).toContain('⏳ ❌')
  })

  test('sin canciones indicadas las sortea del catálogo, sin la del puzzle', async () => {
    await toChallenge({ type: 'firstSong' })
    await screen.findByRole('heading', { name: '¿Cuál salió primero?' })
    const options = screen.getAllByRole('button').map((b) => b.textContent).filter((t) => ['Prófugos', 'De música ligera', 'Primavera 0'].includes(t!))
    expect(options).toHaveLength(2)
    expect(screen.queryByRole('button', { name: 'Persiana Americana' })).toBeNull()
  })

  test('si no se puede armar el par, se saltea y no cuenta', async () => {
    catalog = []
    await toChallenge({ type: 'firstSong', songs: ['Prófugos', 'De música ligera'] })
    await click('Saltear')
    expect(await screen.findByText('Salteado')).toBeTruthy()
    await click('Continuar')
    expect((await screen.findByTestId('share')).textContent).not.toContain('⏳')
  })
})

describe('BPM', () => {
  const bpm = { type: 'bpm' as const, answer: 128 }
  const slider = () => screen.getByRole('slider', { name: 'BPM' }) as HTMLInputElement
  const setBpm = (n: number) => fireEvent.change(slider(), { target: { value: String(n) } })
  const guess = async (n: number) => {
    await screen.findByRole('slider', { name: 'BPM' })
    setBpm(n)
    await click('Responder')
  }
  beforeEach(() => {
    played.length = 0
    paused.mockClear()
    heard.length = 0
  })

  test('muestra la tapa, el metrónomo y un slider que arranca en un valor fijo', async () => {
    await toChallenge(bpm)
    expect(await screen.findByRole('heading', { name: '¿Cuál es el tempo de Persiana Americana?' })).toBeTruthy()
    expect(document.querySelector('img[src="https://covers/20/600x600bb.jpg"]')).toBeTruthy()
    expect(slider().value).toBe('120')
    expect([slider().min, slider().max]).toEqual(['40', '220'])
    expect(screen.getByText('120 BPM')).toBeTruthy()
    // sin texto explicando el puntaje
    expect(screen.queryByText(/3 BPM o menos/)).toBeNull()
  })

  test('el slider ajusta el tempo, y los botones lo mueven de a uno', async () => {
    await toChallenge(bpm)
    await screen.findByRole('slider', { name: 'BPM' })
    setBpm(90)
    expect(screen.getByText('90 BPM')).toBeTruthy()
    await click('Sumar 1 BPM')
    await click('Sumar 1 BPM')
    await click('Restar 1 BPM')
    expect(slider().value).toBe('91')
  })

  test('tocar la tapa reproduce y pausa la vista previa; mientras falte el disco no se ve', async () => {
    served = { ...puzzle, puzzles: [bpm, { type: 'disc', answer: 20, options: [1, 20] }] }
    render(<App />)
    await giveUp()
    await click('Continuar')
    await screen.findByRole('slider', { name: 'BPM' })
    expect(document.querySelector('img[src="https://covers/20/600x600bb.jpg"]')).toBeNull()
    await click('Escuchar la canción')
    expect(played).toEqual(['https://preview'])
    await click('Pausar la canción')
    expect(paused).toHaveBeenCalled()
  })

  test('el metrónomo suena al tocarlo y se detiene al volver a tocarlo', async () => {
    await toChallenge(bpm)
    await screen.findByRole('slider', { name: 'BPM' })
    await click('Activar metrónomo')
    expect(heard).toHaveLength(1)
    expect(screen.getByRole('button', { name: 'Detener metrónomo' }).getAttribute('aria-pressed')).toBe('true')
    // a 120 BPM el siguiente golpe cae a los 0,5 s
    clock.now = 0.45
    await waitFor(() => expect(heard).toHaveLength(2))
    await click('Detener metrónomo')
    clock.now = 5
    await new Promise((resolve) => setTimeout(resolve, 80))
    expect(heard).toHaveLength(2)
  })

  test('el botón lleva el dibujo de un metrónomo que se mueve solo mientras suena, a su tempo', async () => {
    await toChallenge(bpm)
    await screen.findByRole('slider', { name: 'BPM' })
    const icon = () => screen.getByRole('button', { name: /metrónomo/ }).querySelector('svg.metronome-icon') as SVGElement
    expect(icon()).toBeTruthy()
    expect(icon().getAttribute('aria-hidden')).toBe('true')
    expect(icon().dataset.swinging).toBe('false')
    await click('Activar metrónomo')
    expect(icon().dataset.swinging).toBe('true')
    // medio vaivén por golpe: a 120 BPM, 0,5 s
    expect(icon().style.getPropertyValue('--beat')).toBe('0.500s')
    setBpm(90)
    expect(icon().style.getPropertyValue('--beat')).toBe('0.667s')
    await click('Detener metrónomo')
    expect(icon().dataset.swinging).toBe('false')
  })

  test('mover el slider cambia el tempo del metrónomo que está sonando', async () => {
    await toChallenge(bpm)
    await screen.findByRole('slider', { name: 'BPM' })
    await click('Activar metrónomo')
    setBpm(240)
    // a 240 BPM el siguiente golpe cae a los 0,25 s; a 120 recién a los 0,5 s
    clock.now = 0.2
    await waitFor(() => expect(heard).toHaveLength(2))
  })

  test('al salir de la pantalla el metrónomo se corta', async () => {
    await toChallenge(bpm)
    await screen.findByRole('slider', { name: 'BPM' })
    await click('Activar metrónomo')
    await click('Responder')
    await screen.findByText('¡Casi!')
    heard.length = 0
    clock.now = 10
    await new Promise((resolve) => setTimeout(resolve, 80))
    expect(heard).toHaveLength(0)
  })

  test('a 30 BPM o más no hay crédito', async () => {
    await toChallenge(bpm)
    await guess(98)
    expect(await screen.findByText('No')).toBeTruthy()
    expect(score()).toBe('Puntaje: 0')
  })

  test('el valor exacto vale todo', async () => {
    await toChallenge(bpm)
    await guess(128)
    expect(await screen.findByText('¡Bien!')).toBeTruthy()
    expect(score()).toBe('Puntaje: 20')
    expect(detail().textContent).toBe('Va a 128 BPM. Dijiste 128 BPM.')
  })

  test('hasta 3 BPM de diferencia vale todo, y el detalle no muestra la diferencia', async () => {
    await toChallenge(bpm)
    await guess(126)
    expect(await screen.findByText('¡Bien!')).toBeTruthy()
    expect(score()).toBe('Puntaje: 20')
    expect(detail().textContent).toBe('Va a 128 BPM. Dijiste 126 BPM.')
  })

  test('pasada la tolerancia resta puntos', async () => {
    await toChallenge(bpm)
    await guess(132)
    expect(await screen.findByText('¡Casi!')).toBeTruthy()
    expect(score()).toBe('Puntaje: 19')
    expect(detail().textContent).toBe('Va a 128 BPM. Dijiste 132 BPM.')
  })

  test('más lejos suma menos; se cuenta con 🥁', async () => {
    await toChallenge(bpm)
    await guess(141)
    expect(await screen.findByText('¡Casi!')).toBeTruthy()
    expect(score()).toBe('Puntaje: 8')
    await click('Continuar')
    expect((await screen.findByTestId('share')).textContent).toContain('🥁 🟨+13')
  })

  test('en el resultado compartido el amarillo dice por cuánto se fue, con signo', async () => {
    await toChallenge(bpm)
    await guess(116)
    await click('Continuar')
    expect((await screen.findByTestId('share')).textContent).toContain('🥁 🟨-12')
  })

  test('el acierto y el sin crédito van sin diferencia', async () => {
    await toChallenge(bpm)
    await guess(126)
    await click('Continuar')
    expect((await screen.findByTestId('share')).textContent).toContain('🥁 ✅\n')
  })
})

describe('completar el verso', () => {
  const verse = { type: 'verse' as const, before: 'Sueles dejarme', answer: 'solo', after: 'en la oscuridad' }

  test('muestra el verso con un hueco y un campo para la palabra', async () => {
    await toChallenge(verse)
    expect(await screen.findByRole('heading', { name: 'Completá el verso' })).toBeTruthy()
    const line = screen.getByTestId('verse')
    expect(line.textContent).toBe('Sueles dejarme _____ en la oscuridad')
    expect(screen.getByLabelText('Palabra que falta')).toBeTruthy()
  })

  test('el verso puede empezar o terminar en el hueco', async () => {
    await toChallenge({ type: 'verse', before: '', answer: 'Solo', after: 'en la oscuridad' })
    expect((await screen.findByTestId('verse')).textContent).toBe('_____ en la oscuridad')
  })

  test('acertar suma 20 sin importar tildes ni mayúsculas, y muestra el verso entero', async () => {
    await toChallenge({ ...verse, answer: 'sólo' })
    await type('Palabra que falta', 'SOLO')
    await click('Responder')
    expect(await screen.findByText('¡Bien!')).toBeTruthy()
    expect(score()).toBe('Puntaje: 20')
    expect(detail().textContent).toBe('Sueles dejarme sólo en la oscuridad.')
    expect(highlighted()).toEqual(['sólo'])
  })

  test('errar no suma; se cuenta con ✍️', async () => {
    await toChallenge(verse)
    await type('Palabra que falta', 'sola')
    await click('Responder')
    expect(await screen.findByText('No')).toBeTruthy()
    expect(score()).toBe('Puntaje: 0')
    expect(detail().textContent).toBe('Dice: Sueles dejarme solo en la oscuridad.')
    await click('Continuar')
    expect((await screen.findByTestId('share')).textContent).toContain('✍️ ❌')
  })
})

describe('ordenar letras', () => {
  const lyrics = { type: 'lyrics' as const, verses: ['Uno dos', 'Tres [cuatro cinco]', 'Seis siete', 'Ocho nueve'] }
  const shown = () => [...document.querySelectorAll('.lines li > button > span:first-child')].map((el) => el.textContent)

  // ordena tocando de a dos versos, como lo haría una persona
  async function sortByTaps() {
    for (let i = 0; i < lyrics.verses.length; i++) {
      const want = lyrics.verses[i].replace(/[[\]]/g, '')
      const at = shown().indexOf(want)
      if (at === i) continue
      const buttons = document.querySelectorAll('.lines li button')
      await user.click(buttons[i])
      await user.click(buttons[at])
    }
  }

  test('muestra los versos desordenados, con lo marcado borroso y sin corchetes', async () => {
    await toChallenge(lyrics)
    expect(await screen.findByRole('heading', { name: 'Ordená los versos' })).toBeTruthy()
    expect(shown().sort()).toEqual(['Ocho nueve', 'Seis siete', 'Tres cuatro cinco', 'Uno dos'])
    expect(shown()).not.toEqual(['Uno dos', 'Tres cuatro cinco', 'Seis siete', 'Ocho nueve'])
    expect([...document.querySelectorAll('.lines .blur')].map((b) => b.textContent)).toEqual(['cuatro cinco'])
  })

  test('ordenarlos bien suma 20 y muestra el orden', async () => {
    await toChallenge(lyrics)
    await screen.findByRole('heading', { name: 'Ordená los versos' })
    await sortByTaps()
    expect(shown()).toEqual(['Uno dos', 'Tres cuatro cinco', 'Seis siete', 'Ocho nueve'])
    await click('Responder')
    expect(await screen.findByText('¡Bien!')).toBeTruthy()
    expect(score()).toBe('Puntaje: 20')
  })

  test('errar muestra el orden correcto con todo a la vista; se cuenta con 📜', async () => {
    await toChallenge({ type: 'lyrics', verses: ['a', 'b', 'c [d]'] })
    await screen.findByRole('heading', { name: 'Ordená los versos' })
    const first = shown()
    // el desorden inicial nunca es el correcto
    expect(first).not.toEqual(['a', 'b', 'c d'])
    await click('Responder')
    const mark = (await screen.findAllByText(/./, { selector: '.stamp' }))[0].textContent
    expect(['¡Casi!', 'No']).toContain(mark)
    expect([...document.querySelectorAll('.verses li')].map((li) => li.textContent)).toEqual(['a', 'b', 'c d'])
    expect(document.querySelector('.verses .blur')).toBeNull()
    await click('Continuar')
    expect((await screen.findByTestId('share')).textContent).toMatch(/📜 (🟨|❌)/)
  })
})

describe('misma escala', () => {
  const scale = { type: 'sameScale' as const, options: [101, 102, 103], answer: [101, 103] }
  const tile = (name: string) => screen.getByRole('button', { name: new RegExp(`^${name}`) })
  beforeEach(() => {
    played.length = 0
    paused.mockClear()
  })

  test('muestra la canción que se juega y las demás, cada una con su tapa y su nombre', async () => {
    await toChallenge(scale)
    expect(await screen.findByRole('heading', { name: '¿Cuáles están en la misma escala?' })).toBeTruthy()
    for (const id of [101, 102, 103]) {
      expect(tile(`Tema ${id}`)).toBeTruthy()
      expect(document.querySelector(`img[src="https://covers/t${id}/600x600bb.jpg"]`)).toBeTruthy()
    }
    // la que se juega es la referencia: no se elige
    expect(document.querySelector('.reference span')?.textContent).toBe('Persiana Americana')
    expect(screen.queryByRole('button', { name: /^Persiana Americana/ })).toBeNull()
  })

  test('cada una tiene su botón para escuchar la vista previa, de a una por vez', async () => {
    await toChallenge(scale)
    await click('Escuchar Tema 101')
    await click('Escuchar Tema 102')
    expect(played).toEqual(['https://preview/101', 'https://preview/102'])
    expect(paused).toHaveBeenCalled()
    await click('Escuchar Persiana Americana')
    expect(played.at(-1)).toBe('https://preview')
  })

  test('mientras falte el disco la tapa de la que se juega no se ve', async () => {
    served = { ...puzzle, puzzles: [scale, { type: 'disc', answer: 20, options: [1, 20] }] }
    render(<App />)
    await giveUp()
    await click('Continuar')
    await screen.findByRole('heading', { name: '¿Cuáles están en la misma escala?' })
    expect(document.querySelector('img[src="https://covers/20/600x600bb.jpg"]')).toBeNull()
  })

  test('elegir justo las correctas suma 20 y las nombra', async () => {
    await toChallenge(scale)
    await click('Tema 101')
    await click('Tema 103')
    await click('Responder')
    expect(await screen.findByText('¡Bien!')).toBeTruthy()
    expect(score()).toBe('Puntaje: 20')
    expect(highlighted()).toEqual(['Tema 101', 'Tema 103'])
  })

  test('una correcta de dos suma la mitad; se cuenta con 🎼', async () => {
    await toChallenge(scale)
    await click('Tema 101')
    await click('Responder')
    expect(await screen.findByText('¡Casi!')).toBeTruthy()
    expect(score()).toBe('Puntaje: 10')
    await click('Continuar')
    expect((await screen.findByTestId('share')).textContent).toContain('🎼 🟨')
  })

  test('sin elegir ninguna no se puede responder', async () => {
    await toChallenge(scale)
    await screen.findByRole('heading', { name: '¿Cuáles están en la misma escala?' })
    expect((screen.getByRole('button', { name: 'Responder' }) as HTMLButtonElement).disabled).toBe(true)
  })

  test('si iTunes no devuelve alguna, se saltea y no cuenta', async () => {
    await toChallenge({ ...scale, options: [101, 102, 999] })
    await click('Saltear')
    expect(await screen.findByText('Salteado')).toBeTruthy()
  })
})

describe('adivinar la escala', () => {
  const key = { type: 'key' as const, tonic: 'La', mode: 'minor' as const }
  const note = (name: string) => screen.getByRole('button', { name })
  const heading = '¿En qué escala está?'
  beforeEach(() => {
    played.length = 0
    paused.mockClear()
    heard.length = 0
  })

  test('muestra la tapa para escuchar y las 12 notas de Do a Si', async () => {
    await toChallenge(key)
    expect(await screen.findByRole('heading', { name: heading })).toBeTruthy()
    const names = ['Do', 'Do#/Reb', 'Re', 'Re#/Mib', 'Mi', 'Fa', 'Fa#/Solb', 'Sol', 'Sol#/Lab', 'La', 'La#/Sib', 'Si']
    expect([...document.querySelectorAll('.notes button')].map((b) => b.textContent)).toEqual(names)
    expect(document.querySelector('img[src="https://covers/20/600x600bb.jpg"]')).toBeTruthy()
  })

  test('las notas van en una escala vertical, de Do arriba a Si abajo, con los sostenidos como teclas negras', async () => {
    await toChallenge(key)
    await screen.findByRole('heading', { name: heading })
    const notes = document.querySelector('.notes')!
    expect(notes.getAttribute('role')).toBe('group')
    const buttons = [...notes.querySelectorAll('button')]
    expect(buttons[0].textContent).toBe('Do')
    expect(buttons.at(-1)!.textContent).toBe('Si')
    expect(buttons.filter((b) => b.classList.contains('sharp')).map((b) => b.textContent)).toEqual(['Do#/Reb', 'Re#/Mib', 'Fa#/Solb', 'Sol#/Lab', 'La#/Sib'])
  })

  test('el título va como en los demás desafíos y no hay subtítulo', async () => {
    await toChallenge(key)
    const title = await screen.findByRole('heading', { name: heading })
    expect(title.className).toBe('')
    expect(screen.queryByText(/probá notas/)).toBeNull()
  })

  test('tocar la tapa reproduce y pausa la vista previa', async () => {
    await toChallenge(key)
    await click('Escuchar la canción')
    expect(played).toEqual(['https://preview'])
    await click('Pausar la canción')
    expect(paused).toHaveBeenCalled()
  })

  test('mientras falte el disco la tapa no se ve, pero igual se escucha', async () => {
    served = { ...puzzle, puzzles: [key, { type: 'disc', answer: 20, options: [1, 20] }] }
    render(<App />)
    await giveUp()
    await click('Continuar')
    await screen.findByRole('heading', { name: heading })
    expect(document.querySelector('img[src="https://covers/20/600x600bb.jpg"]')).toBeNull()
    await click('Escuchar la canción')
    expect(played).toEqual(['https://preview'])
  })

  test('tocar una nota la selecciona y suena su acorde mayor; Mayor es lo que viene elegido', async () => {
    await toChallenge(key)
    await screen.findByRole('heading', { name: heading })
    expect(note('Mayor').getAttribute('aria-pressed')).toBe('true')
    await click('Do')
    expect(note('Do').getAttribute('aria-pressed')).toBe('true')
    expect(heard.map(Math.round)).toEqual([262, 330, 392])
  })

  test('con Menor suena el acorde menor, y cambiar de modo lo vuelve a tocar', async () => {
    await toChallenge(key)
    await click('Do')
    heard.length = 0
    await click('Menor')
    expect(note('Menor').getAttribute('aria-pressed')).toBe('true')
    expect(note('Mayor').getAttribute('aria-pressed')).toBe('false')
    expect(heard.map(Math.round)).toEqual([262, 311, 392])
  })

  test('elegir otra nota deja una sola seleccionada; no se responde sin elegir ninguna', async () => {
    await toChallenge(key)
    await screen.findByRole('heading', { name: heading })
    expect((note('Responder') as HTMLButtonElement).disabled).toBe(true)
    await click('La#/Sib')
    await click('La')
    expect(note('La#/Sib').getAttribute('aria-pressed')).toBe('false')
    expect(note('La').getAttribute('aria-pressed')).toBe('true')
    expect((note('Responder') as HTMLButtonElement).disabled).toBe(false)
  })

  test('elegir bien la nota y el modo suma 20', async () => {
    await toChallenge(key)
    await click('La')
    await click('Menor')
    await click('Responder')
    expect(await screen.findByText('¡Bien!')).toBeTruthy()
    expect(score()).toBe('Puntaje: 20')
    expect(detail().textContent).toBe('Está en La menor. Dijiste La menor.')
  })

  test('el relativo también es correcto: Do mayor por La menor suma 20', async () => {
    await toChallenge(key)
    await click('Do')
    await click('Responder')
    expect(await screen.findByText('¡Bien!')).toBeTruthy()
    expect(score()).toBe('Puntaje: 20')
    expect(detail().textContent).toBe('Está en La menor. Dijiste Do mayor.')
  })

  test('la misma nota con el otro modo suma la mitad; se cuenta con 🎹', async () => {
    await toChallenge(key)
    await click('La')
    await click('Responder')
    expect(await screen.findByText('¡Casi!')).toBeTruthy()
    expect(score()).toBe('Puntaje: 10')
    await click('Continuar')
    expect((await screen.findByTestId('share')).textContent).toContain('🎹 🟨')
  })

  test('errar no suma', async () => {
    await toChallenge(key)
    await click('Fa#/Solb')
    await click('Responder')
    expect(await screen.findByText('No')).toBeTruthy()
    expect(score()).toBe('Puntaje: 0')
  })
})
