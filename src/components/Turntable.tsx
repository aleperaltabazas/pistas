type Props = {
  /** El disco gira con cualquier clip */
  spinning: boolean
  /** Si lo que suena es el clip original, que maneja este botón */
  playing: boolean
  onToggle: () => void
}

export function Turntable({ spinning, playing, onToggle }: Props) {
  return (
    <div className={spinning ? 'turntable playing' : 'turntable'} data-testid="turntable">
      <div className="deck" aria-hidden="true">
        <div className="disc" />
        <div className="arm" />
      </div>
      <button type="button" className="primary play" onClick={onToggle}>
        {playing ? '⏸ Pausar' : '▶ Escuchar'}
      </button>
    </div>
  )
}
