import { CHALLENGE_MAX, SLOT_COST, SLOT_COUNT, SLOT_EMOJI, SONG_MAX } from '../lib/game'

export function Rules({ onClose }: { onClose: () => void }) {
  return (
    // tocar fuera del cuadro también cierra
    <div className="overlay" onClick={(event) => event.target === event.currentTarget && onClose()} onKeyDown={(event) => event.key === 'Escape' && onClose()}>
      <div className="rules" role="dialog" aria-modal="true" aria-labelledby="rules-title">
        <h2 id="rules-title">Cómo se juega</h2>
        <p>
          Escuchá el clip y adiviná <b>canción y banda</b>. Acertar de una vale <b>{SONG_MAX} puntos</b>.
        </p>
        <p>Tenés {SLOT_COUNT} oportunidades y un intento final. Cada oportunidad se gasta así:</p>
        <ul>
          <li><span>{SLOT_EMOJI.miss}</span> Arriesgar y errar <b>−{SLOT_COST.miss}</b></li>
          <li><span>💡</span> Revelar una pista <b>−{SLOT_COST.text}</b></li>
          <li><span>{SLOT_EMOJI.audio}</span> Escuchar otro clip <b>−{SLOT_COST.audio}</b></li>
        </ul>
        <p>
          Después vienen los desafíos sobre el disco, con una sola chance cada uno: suman hasta <b>{CHALLENGE_MAX} puntos</b> cada uno.
        </p>
        <button className="primary" autoFocus onClick={onClose}>¡A jugar!</button>
      </div>
    </div>
  )
}
