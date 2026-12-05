import { useEffect, useRef, useState } from 'react'

/** Duración de la salida; tiene que coincidir con --salida en index.css */
const LEAVE_MS = 120

/** Deja ver la salida de la pantalla actual antes de aplicar el cambio */
export function useTransition() {
  const [leaving, setLeaving] = useState(false)
  const timer = useRef<number>(undefined)
  useEffect(() => () => window.clearTimeout(timer.current), [])

  function leaveThen(change: () => void) {
    // un segundo click durante la salida no debe contar dos veces
    if (timer.current !== undefined) return
    setLeaving(true)
    timer.current = window.setTimeout(() => {
      timer.current = undefined
      setLeaving(false)
      change()
    }, LEAVE_MS)
  }

  return { leaving, leaveThen }
}
