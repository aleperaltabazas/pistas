import { useRef, type PointerEvent as ReactPointerEvent } from 'react'

/** Arrastre con mouse o dedo entre elementos de una lista marcados con data-index */
export function useDrag(onMove: (from: number, to: number) => void) {
  const dragged = useRef(false)

  function start(event: ReactPointerEvent, index: number) {
    const list = event.currentTarget.closest('ol')
    let from = index
    dragged.current = false
    const over = (e: PointerEvent) => {
      const target = document.elementFromPoint(e.clientX, e.clientY)?.closest<HTMLElement>('[data-index]')
      if (!target || target.closest('ol') !== list) return
      const to = Number(target.dataset.index)
      if (to === from) return
      // onMove queda fijo durante el arrastre: debe usar actualizaciones funcionales
      onMove(from, to)
      from = to
      dragged.current = true
    }
    const end = () => {
      window.removeEventListener('pointermove', over)
      window.removeEventListener('pointerup', end)
      window.removeEventListener('pointercancel', end)
      // el click del final del arrastre, si llega, es inmediato; si no llega, la marca no debe quedar puesta
      setTimeout(() => (dragged.current = false))
    }
    window.addEventListener('pointermove', over)
    window.addEventListener('pointerup', end)
    window.addEventListener('pointercancel', end)
  }

  /** true si el click que llega es el final de un arrastre y hay que ignorarlo */
  function wasDrag() {
    const result = dragged.current
    dragged.current = false
    return result
  }

  return { start, wasDrag }
}
