import { useEffect, useRef, useState, type CSSProperties, type PointerEvent as ReactPointerEvent } from 'react'
import { shiftFor, slotAt } from '../lib/order'

/** Duración del acomodo al soltar; tiene que coincidir con la transición de .order.sorting en index.css */
const SETTLE_MS = 180
/** Movimiento mínimo para distinguir un arrastre de un toque */
const THRESHOLD = 5

type Drag = { from: number; to: number; dy: number; pitch: number; dropping: boolean }

/**
 * Lista vertical en la que el elemento sigue al puntero y los demás se corren.
 * El orden real recién cambia al terminar el acomodo.
 */
export function useSortable(onMove: (from: number, to: number) => void) {
  const [drag, setDrag] = useState<Drag | null>(null)
  const dragged = useRef(false)
  const cleanup = useRef<() => void>(undefined)
  useEffect(() => () => cleanup.current?.(), [])

  function start(event: ReactPointerEvent, from: number) {
    if (cleanup.current) return // ya hay un arrastre o un acomodo en curso
    const rows = [...event.currentTarget.closest('ol')!.children].map((row) => row.getBoundingClientRect())
    if (rows.length < 2) return
    const pitch = rows[1].top - rows[0].top
    // el elemento no puede salirse de la lista
    const min = rows[0].top - rows[from].top
    const max = rows[rows.length - 1].top - rows[from].top
    const startY = event.clientY
    let current: Drag | null = null
    let timer: number | undefined
    dragged.current = false

    const follow = (e: PointerEvent) => {
      const delta = e.clientY - startY
      if (!current && Math.abs(delta) < THRESHOLD) return
      const dy = Math.min(Math.max(delta, min), max)
      current = { from, to: slotAt(from, dy, pitch, rows.length), dy, pitch, dropping: false }
      dragged.current = true
      setDrag(current)
    }
    const unlisten = () => {
      window.removeEventListener('pointermove', follow)
      window.removeEventListener('pointerup', drop)
      window.removeEventListener('pointercancel', cancel)
    }
    const finish = (to: number) => {
      unlisten()
      // el click del final, si llega, es inmediato; la marca no debe quedar puesta
      window.setTimeout(() => (dragged.current = false))
      if (!current) {
        cleanup.current = undefined
        return
      }
      setDrag({ ...current, to, dy: (to - from) * pitch, dropping: true })
      timer = window.setTimeout(() => {
        cleanup.current = undefined
        setDrag(null)
        if (to !== from) onMove(from, to)
      }, SETTLE_MS)
    }
    const drop = () => finish(current?.to ?? from)
    const cancel = () => finish(from)

    window.addEventListener('pointermove', follow)
    window.addEventListener('pointerup', drop)
    window.addEventListener('pointercancel', cancel)
    cleanup.current = () => {
      unlisten()
      window.clearTimeout(timer)
    }
  }

  function rowProps(index: number): { className: string; style: CSSProperties } {
    if (!drag) return { className: '', style: {} }
    if (index === drag.from)
      return {
        className: drag.dropping ? 'dropping' : 'lifted',
        style: { transform: drag.dropping ? `translateY(${drag.dy}px)` : `translateY(${drag.dy}px) scale(1.05) rotate(-1.5deg)` },
      }
    return { className: '', style: { transform: `translateY(${shiftFor(index, drag.from, drag.to, drag.pitch)}px)` } }
  }

  /** true si el click que llega es el final de un arrastre y hay que ignorarlo */
  const wasDrag = () => dragged.current

  return { start, rowProps, wasDrag, sorting: drag !== null }
}
