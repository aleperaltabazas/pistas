// @vitest-environment jsdom
import { cleanup, fireEvent, render, screen } from '@testing-library/react'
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

const many = Array.from({ length: 4000 }, (_, i) => `Tema ${String(i).padStart(4, '0')}`)
/** jsdom no calcula tamaños: se finge dónde está el scroll de la lista */
function scrollToEnd() {
  const list = screen.getByRole('listbox')
  Object.defineProperties(list, { scrollTop: { value: 5000, configurable: true }, clientHeight: { value: 260, configurable: true }, scrollHeight: { value: 5300, configurable: true } })
  fireEvent.scroll(list)
}

test('con miles de opciones dibuja una tanda, y trae más al llegar al final', async () => {
  render(<Combobox label="Canción" options={many} value="" onChange={() => {}} />)
  await user.click(screen.getByRole('combobox'))
  expect(options()).toHaveLength(100)
  scrollToEnd()
  expect(options()).toHaveLength(200)
  expect(options()[199]).toBe('Tema 0199')
})

test('desplazando se llega hasta la última: no se recorta la lista', async () => {
  render(<Combobox label="Canción" options={many.slice(0, 250)} value="" onChange={() => {}} />)
  await user.click(screen.getByRole('combobox'))
  for (let i = 0; i < 5; i++) scrollToEnd()
  expect(options()).toHaveLength(250)
})

test('con el teclado también se pasa de la primera tanda', async () => {
  render(<Combobox label="Canción" options={many} value="" onChange={() => {}} />)
  await user.click(screen.getByRole('combobox'))
  const box = screen.getByRole('combobox')
  for (let i = 0; i < 101; i++) fireEvent.keyDown(box, { key: 'ArrowDown' })
  expect(options().length).toBeGreaterThan(100)
  expect(screen.getByRole('option', { selected: true }).textContent).toBe('Tema 0100')
})

test('al cambiar lo escrito vuelve a la primera tanda', async () => {
  function Typed() {
    const [value, setValue] = useState('')
    return <Combobox label="Canción" options={many} value={value} onChange={setValue} />
  }
  render(<Typed />)
  await user.click(screen.getByRole('combobox'))
  scrollToEnd()
  await user.keyboard('tema')
  expect(options()).toHaveLength(100)
})

test('al volver a un campo ya elegido se ven todas las opciones', async () => {
  render(<Harness />)
  await user.click(input())
  await user.click(screen.getByRole('option', { name: 'Virus' }))
  await user.click(input())
  expect(options()).toEqual(['Soda Stereo', 'Sumo', 'Virus'])
})
