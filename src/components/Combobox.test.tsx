// @vitest-environment jsdom
import { cleanup, render, screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { useState } from 'react'
import { afterEach, expect, test, vi } from 'vitest'
import { Combobox } from './Combobox'

afterEach(cleanup)

function Harness({ onSubmit = () => {} }: { onSubmit?: () => void }) {
  const [value, setValue] = useState('')
  return (
    <form onSubmit={(e) => { e.preventDefault(); onSubmit() }}>
      <Combobox label="Banda" options={['Soda Stereo', 'Sumo', 'Virus']} value={value} onChange={setValue} />
      <button>Enviar</button>
    </form>
  )
}

const user = userEvent.setup()
const input = () => screen.getByRole('combobox', { name: 'Banda' }) as HTMLInputElement
const options = () => screen.queryAllByRole('option').map((o) => o.textContent)

test('al enfocar muestra las opciones y las filtra al escribir', async () => {
  render(<Harness />)
  expect(options()).toEqual([])
  await user.click(input())
  expect(options()).toEqual(['Soda Stereo', 'Sumo', 'Virus'])
  await user.keyboard('su')
  expect(options()).toEqual(['Sumo'])
})

test('tocar una opción la completa y cierra la lista', async () => {
  render(<Harness />)
  await user.click(input())
  await user.click(screen.getByRole('option', { name: 'Virus' }))
  expect(input().value).toBe('Virus')
  expect(options()).toEqual([])
})

test('con el teclado se elige sin enviar el formulario', async () => {
  const onSubmit = vi.fn()
  render(<Harness onSubmit={onSubmit} />)
  await user.click(input())
  await user.keyboard('s{ArrowDown}{ArrowDown}{Enter}')
  expect(input().value).toBe('Sumo')
  expect(onSubmit).not.toHaveBeenCalled()
})

test('la lista no se recorta, aunque sean miles', async () => {
  const songs = Array.from({ length: 4000 }, (_, i) => `Tema ${i}`)
  render(<Combobox label="Canción" options={songs} value="" onChange={() => {}} />)
  await user.click(screen.getByRole('combobox'))
  expect(options()).toHaveLength(4000)
})

test('al volver a un campo ya elegido se ven todas las opciones', async () => {
  render(<Harness />)
  await user.click(input())
  await user.click(screen.getByRole('option', { name: 'Virus' }))
  await user.click(input())
  expect(options()).toEqual(['Soda Stereo', 'Sumo', 'Virus'])
})
