// @vitest-environment jsdom
import { cleanup, fireEvent, render, screen } from '@testing-library/react'
import { afterEach, expect, test, vi } from 'vitest'
import { TrackPlacer } from './TrackPlacer'

afterEach(cleanup)

test('después de arrastrar con mouse, el siguiente toque no se pierde', async () => {
  render(<TrackPlacer song="Tema" count={8} onAnswer={vi.fn()} />)
  const slot = (name: string) => screen.getByRole('button', { name })

  fireEvent.pointerDown(slot('Lugar 1: Tema'))
  // jsdom no calcula posiciones: se indica qué hay debajo del puntero
  const target = slot('Lugar 3')
  document.elementFromPoint = () => target
  fireEvent.pointerMove(window)
  fireEvent.pointerUp(window)
  expect(slot('Lugar 3: Tema')).toBeTruthy()
  // al soltar sobre otro elemento el navegador no emite click
  await new Promise((resolve) => setTimeout(resolve))

  fireEvent.click(slot('Lugar 5'))
  expect(slot('Lugar 5: Tema')).toBeTruthy()
})
