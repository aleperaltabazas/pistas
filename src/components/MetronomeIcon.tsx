import type { CSSProperties } from 'react'

type Props = {
  swinging: boolean
  bpm: number
}

/** Un metrónomo dibujado: la varilla va de un lado al otro, medio vaivén por golpe, así que sigue el tempo */
export function MetronomeIcon({ swinging, bpm }: Props) {
  const style = { '--beat': `${(60 / bpm).toFixed(3)}s` } as CSSProperties
  return (
    <svg className="metronome-icon" viewBox="0 0 60 80" width="30" height="40" aria-hidden="true" focusable="false" data-swinging={swinging} style={style}>
      <polygon points="8,76 52,76 40,6 20,6" fill="currentColor" opacity="0.12" stroke="currentColor" strokeWidth="3" strokeLinejoin="round" />
      <g className="rod">
        <line x1="30" y1="70" x2="30" y2="12" stroke="currentColor" strokeWidth="3" strokeLinecap="round" />
        <rect x="24" y="24" width="12" height="9" rx="2" fill="currentColor" />
      </g>
      <circle cx="30" cy="70" r="4" fill="currentColor" />
    </svg>
  )
}
