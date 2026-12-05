import { useState } from 'react'

/** Puntaje de la partida; cada cambio se muestra: lo perdido cae en rojo y lo ganado sube en verde */
export function Score({ value }: { value: number }) {
  const [shown, setShown] = useState(value)
  const [change, setChange] = useState<{ amount: number; key: number } | null>(null)

  // se compara durante el render para que el cambio salga junto con el número nuevo
  if (value !== shown) {
    setShown(value)
    setChange({ amount: value - shown, key: (change?.key ?? 0) + 1 })
  }

  const kind = change && change.amount > 0 ? 'gain' : 'loss'

  return (
    <div className="points" aria-live="polite">
      {/* la clave reinicia el golpe del número en cada cambio */}
      <span key={`score-${change?.key}`} data-testid="score" className={change ? `hit ${kind}` : ''}>
        Puntaje: <b>{value}</b>
      </span>
      {change && (
        <span key={`change-${change.key}`} data-testid="score-change" className={`change ${kind}`} onAnimationEnd={() => setChange(null)}>
          {change.amount > 0 ? '+' : '−'}
          {Math.abs(change.amount)}
        </span>
      )}
    </div>
  )
}
