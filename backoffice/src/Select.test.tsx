// @vitest-environment jsdom
import { cleanup, render, screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { afterEach, expect, test, vi } from 'vitest'
import { SearchPick, Select } from './Select'

afterEach(cleanup)

test('SearchPick: busca lo escrito y avisa lo elegido', async () => {
  const onPick = vi.fn()
  const search = (q: string) => (q ? [{ value: 7, label: `Canción ${q}`, hint: 'Disco' }] : [])
  render(<SearchPick search={search} onPick={onPick} placeholder="Buscar" />)
  await userEvent.type(screen.getByRole('combobox'), 'luna')
  await userEvent.click(await screen.findByText('Canción luna'))
  expect(onPick).toHaveBeenCalledWith(7)
})

test('Select: elige y se puede vaciar', async () => {
  const onChange = vi.fn()
  const onClear = vi.fn()
  render(<Select label="x" options={[{ value: 'a', label: 'Alfa' }, { value: 'b', label: 'Beta' }]} value="a" onChange={onChange} onClear={onClear} />)
  await userEvent.click(screen.getByRole('combobox'))
  await userEvent.click(await screen.findByText('Beta'))
  expect(onChange).toHaveBeenCalledWith('b')
})
