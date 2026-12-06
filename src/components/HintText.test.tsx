// @vitest-environment jsdom
import { cleanup, render } from '@testing-library/react'
import { afterEach, expect, test } from 'vitest'
import { HintText } from './HintText'

afterEach(cleanup)
const html = (text: string) => render(<HintText text={text} />).container.innerHTML

test('texto común queda igual, sin párrafo alrededor', () => {
  expect(html('Es de Argentina')).toBe('Es de Argentina')
})
test('negrita, cursiva, tachado y código', () => {
  expect(html('**uno** *dos* ~~tres~~ `cuatro`')).toBe('<strong>uno</strong> <em>dos</em> <del>tres</del> <code>cuatro</code>')
})
test('los links abren en otra pestaña', () => {
  expect(html('[acá](https://x.io)')).toBe('<a href="https://x.io" target="_blank" rel="noreferrer">acá</a>')
})
test('admite imágenes', () => {
  const img = render(<HintText text="![un gato](https://x.io/gato.png)" />).container.querySelector('img')!
  expect([img.getAttribute('src'), img.alt]).toEqual(['https://x.io/gato.png', 'un gato'])
})
test('el HTML escrito a mano y los links de script no se ejecutan', () => {
  const out = html('<img src=x onerror=alert(1)> [x](javascript:alert(1))')
  expect(out).not.toMatch(/<img|javascript:/)
})
test('lo que parece título o lista numerada no rompe la caja', () => {
  expect(html('# 1 en ventas')).not.toMatch(/<h1/)
  expect(html('1986. Un buen año')).not.toMatch(/<ol|<li/)
  expect(html('1986. Un buen año')).toContain('Un buen año')
})
