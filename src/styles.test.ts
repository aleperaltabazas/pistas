// @vitest-environment node
/// <reference types="node" />
import { readFileSync } from 'node:fs'
import { expect, test } from 'vitest'

// el minificador descarta la duración de un atajo `animation` sin nombre, y la animación termina al instante
test('cada atajo animation nombra su animación', () => {
  const css = readFileSync(new URL('./index.css', import.meta.url), 'utf8')
  const shorthands = [...css.matchAll(/[{;]\s*animation:\s*([^;}]+)/g)].map((m) => m[1].trim())
  const names = [...css.matchAll(/@keyframes\s+([\w-]+)/g)].map((m) => m[1])
  expect(shorthands.filter((value) => value !== 'none' && !names.some((name) => value.split(/[\s,]+/).includes(name)))).toEqual([])
})
