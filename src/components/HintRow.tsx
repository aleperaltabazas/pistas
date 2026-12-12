import { SLOT_EMOJI, slotEmoji, type Slot } from '../lib/game'
import { HintText } from './HintText'

type Props = {
  number: number
  /** Con qué se llenó este lugar, si ya se usó */
  slot?: Slot
  hint: string
  /** Es el lugar que toca llenar ahora */
  next: boolean
  clip: { number: number; playing: boolean; onToggle: () => void }
}

export function HintRow({ number, slot, hint, next, clip }: Props) {
  if (slot?.type === 'text')
    return (
      <div className="hint">
        {/* un solo hijo: la caja es flex y separaría cada tramo con formato */}
        <span>
          <HintText text={hint} />
        </span>
      </div>
    )
  if (slot?.type === 'miss') return <div className={slot.band ? 'hint wrong near' : 'hint wrong'}>{`${slotEmoji(slot)} ${slot.guess}`}</div>
  if (slot?.type === 'audio')
    return (
      <button type="button" className="hint extra" aria-label={`${clip.playing ? 'Pausar' : 'Escuchar'} clip ${clip.number}`} onClick={clip.onToggle}>
        {SLOT_EMOJI.audio} Clip {clip.number}
        <span>{clip.playing ? '⏸' : '▶'}</span>
      </button>
    )
  // no se nombra como pista: ese lugar también se puede gastar arriesgando
  return (
    <div className={next ? 'hint next' : 'hint locked'} aria-label={`Lugar ${number} sin usar`}>
      ?????
    </div>
  )
}
