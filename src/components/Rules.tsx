import { BAND_COST, BAND_UNLOCK, CHALLENGE_MAX, LIGHTNING_SECONDS, SLOT_COST, SLOT_COUNT, SLOT_EMOJI, SONG_MAX } from '../lib/game'
import { Modal } from './Modal'

export function Rules({ onClose }: { onClose: () => void }) {
  return (
    <Modal title="Cómo se juega" onClose={onClose}>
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
          Después de {BAND_UNLOCK} oportunidades también podés revelar al artista (<b>−{BAND_COST}</b>): no ocupa lugar y solo queda adivinar la canción. Si errás la canción pero la banda era la correcta, queda fija sin costo extra.
        </p>
        <p>
          Después vienen los desafíos sobre el disco, con una sola chance cada uno: suman hasta <b>{CHALLENGE_MAX} puntos</b> cada uno.
        </p>
        <p>
          El <b>relámpago</b> son preguntas de dos opciones, con {LIGHTNING_SECONDS} segundos cada una: si se acaba el tiempo, cuenta como error. Si sacás todo, te espera una <b>extra</b> de regalo, sin puntos.
        </p>
        <button className="primary" autoFocus onClick={onClose}>¡A jugar!</button>
    </Modal>
  )
}
