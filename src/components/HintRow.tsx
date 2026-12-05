import { SLOT_EMOJI, type Slot } from '../lib/game'

type Props = {
  number: number
  /** Con qué se llenó este lugar, si ya se usó */
  slot?: Slot
  hint: string
  /** Es el lugar que toca llenar ahora */
  next: boolean
  clip: { number: number; playing: boolean; onToggle: () => void }
  canAskClip: boolean
  onAsk: (type: 'text' | 'audio') => void
}

export function HintRow({ number, slot, hint, next, clip, canAskClip, onAsk }: Props) {
  if (slot?.type === 'text') return <div className="hint">{hint}</div>
  if (slot?.type === 'miss') return <div className="hint wrong">{`${SLOT_EMOJI.miss} ${slot.guess}`}</div>
  if (slot?.type === 'audio')
    return (
      <button type="button" className="hint extra" aria-label={`${clip.playing ? 'Pausar' : 'Escuchar'} clip ${clip.number}`} onClick={clip.onToggle}>
        {SLOT_EMOJI.audio} Clip {clip.number}
        <span>{clip.playing ? '⏸' : '▶'}</span>
      </button>
    )
  if (!next) return <div className="hint locked">Pista {number}</div>
  return (
    <div className="hint-row">
      <div className="hint next">Pista {number}</div>
      <button type="button" aria-label="Revelar pista" data-tip="Revelar una pista" onClick={() => onAsk('text')}>
        💡
      </button>
      <button type="button" className="primary" aria-label="Pedir clip" data-tip="Escuchar otro clip" disabled={!canAskClip} onClick={() => onAsk('audio')}>
        {SLOT_EMOJI.audio}
      </button>
    </div>
  )
}
