import { useEffect, useRef, useState, type CSSProperties, type PointerEvent as ReactPointerEvent } from 'react'

/** Movimiento mínimo para distinguir un arrastre de un toque */
const THRESHOLD = 5
/** Franja de los bordes que desplaza la página, y cuánto por paso */
const EDGE = 70
const SPEED = 10

type Drag = { dx: number; dy: number; over: number | null }

/** Arrastre de un elemento suelto hasta uno de los lugares marcados con data-slot */
export function useDropOnSlot(onDrop: (slot: number) => void) {
  const [drag, setDrag] = useState<Drag | null>(null)
  const dragged = useRef(false)
  const cleanup = useRef<() => void>(undefined)
  useEffect(() => () => cleanup.current?.(), [])

  function start(event: ReactPointerEvent) {
    if (cleanup.current) return
    const origin = { x: event.clientX, y: event.clientY, scroll: window.scrollY }
    let pointer = { x: origin.x, y: origin.y }
    let current: Drag | null = null
    dragged.current = false

    // se mide en cada paso: la página puede desplazarse durante el arrastre
    const slotUnder = () =>
      [...document.querySelectorAll<HTMLElement>('[data-slot]')].find((element) => {
        const rect = element.getBoundingClientRect()
        return pointer.x >= rect.left && pointer.x <= rect.right && pointer.y >= rect.top && pointer.y <= rect.bottom
      })?.dataset.slot

    const update = () => {
      const dx = pointer.x - origin.x
      const dy = pointer.y - origin.y + (window.scrollY - origin.scroll)
      if (!current && Math.hypot(dx, dy) < THRESHOLD) return
      const under = slotUnder()
      current = { dx, dy, over: under === undefined ? null : Number(under) }
      dragged.current = true
      setDrag(current)
    }
    const follow = (e: PointerEvent) => {
      pointer = { x: e.clientX, y: e.clientY }
      update()
    }
    // cerca del borde la página avanza sola, para llegar a los lugares que no se ven
    const autoscroll = window.setInterval(() => {
      if (!current) return
      const step = pointer.y > window.innerHeight - EDGE ? SPEED : pointer.y < EDGE ? -SPEED : 0
      if (!step) return
      window.scrollBy(0, step)
      update()
    }, 16)
    const stop = () => {
      window.clearInterval(autoscroll)
      window.removeEventListener('pointermove', follow)
      window.removeEventListener('pointerup', release)
      window.removeEventListener('pointercancel', stop)
      cleanup.current = undefined
      setDrag(null)
      // el click del final, si llega, es inmediato; la marca no debe quedar puesta
      window.setTimeout(() => (dragged.current = false))
    }
    const release = () => {
      const over = current?.over
      stop()
      if (over !== null && over !== undefined) onDrop(over)
    }

    window.addEventListener('pointermove', follow)
    window.addEventListener('pointerup', release)
    window.addEventListener('pointercancel', stop)
    cleanup.current = stop
  }

  const style: CSSProperties = drag ? { transform: `translate(${drag.dx}px, ${drag.dy}px) scale(1.03) rotate(-1.5deg)` } : {}

  /** true si el click que llega es el final de un arrastre y hay que ignorarlo */
  const wasDrag = () => dragged.current

  return { start, style, lifted: drag !== null, over: drag?.over ?? null, wasDrag }
}
