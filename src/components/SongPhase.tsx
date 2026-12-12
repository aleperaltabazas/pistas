import { useMemo, useState } from 'react'
import { bandOptions, bandsPlaying, songOptions, type Catalog } from '../lib/catalog'
import { BAND_COST, BAND_UNLOCK, isSame, SLOT_COUNT, SLOT_EMOJI, songLine, type Line, type Puzzle, type Slot } from '../lib/game'
import type { Player } from '../lib/load'
import type { Feedback } from '../lib/progress'
import { strong } from '../lib/text'
import { Combobox } from './Combobox'
import { HintRow } from './HintRow'
import { Turntable } from './Turntable'
import { useClips } from './useClips'

type Props = {
  puzzle: Puzzle
  catalog: Catalog
  player: Player
  /** Oportunidades ya gastadas */
  slots: Slot[]
  /** Se pidió la banda */
  bandAsked: boolean
  /** Se acertó la banda al errar la canción */
  bandFound: boolean
  /** found: la banda arriesgada era la correcta y queda fija */
  onSpend: (slot: Slot, found?: boolean) => void
  onAskBand: () => void
  onDone: (line: Line, feedback: Feedback) => void
}

export function SongPhase({ puzzle, catalog, player, slots, bandAsked, bandFound, onSpend, onAskBand, onDone }: Props) {
  const unlocked = Math.min(1 + slots.filter((slot) => slot.type === 'audio').length, player.clips)
  const audio = useClips(player)
  const full = slots.length >= SLOT_COUNT
  const [missed, setMissed] = useState(false)
  const locked = slots.length < BAND_UNLOCK
  const left = SLOT_COUNT + 1 - slots.length
  const [song, setSong] = useState('')
  // auto: la completó el juego a partir de la canción, no la eligió la persona
  const [band, setBand] = useState({ name: '', auto: false })
  // una banda autocompletada no limita las canciones: si no, no se podría cambiar de tema
  // pedida o acertada, la banda queda fija
  const bandSet = bandAsked || bandFound
  const bandName = bandSet ? puzzle.band : band.name
  const filter = band.auto ? '' : bandName
  const songs = useMemo(() => songOptions(catalog, filter), [catalog, filter])
  const performers = useMemo(() => bandsPlaying(catalog, song), [catalog, song])
  const bands = performers.length ? performers : bandOptions(catalog)

  function chooseSong(value: string) {
    setSong(value)
    if (bandSet || band.name && !band.auto) return
    const playing = bandsPlaying(catalog, value)
    setBand(playing.length === 1 ? { name: playing[0], auto: true } : { name: '', auto: false })
  }

  function finish(guessed: boolean) {
    const line = songLine(slots, guessed, bandAsked)
    const answer = [strong(puzzle.song), ', de ', strong(puzzle.band)]
    onDone(
      line,
      guessed ? { stamp: `¡Bien! +${line.points}`, detail: answer } : { stamp: 'No salió', detail: ['Era ', ...answer] },
    )
  }

  // arriesgar y errar gasta una oportunidad sin revelar nada; en la última, se acabó
  function miss() {
    const guess = `${song} · ${bandName}`
    // enviando con Enter el foco queda en un campo y su lista taparía el aviso
    if (document.activeElement instanceof HTMLInputElement) document.activeElement.blur()
    // errar la canción con la banda correcta la fija, sin costo extra
    const found = !bandSet && isSame(bandName, puzzle.band)
    if (!bandSet) setBand({ name: '', auto: false })
    setSong('')
    if (full) return finish(false)
    setMissed(true)
    onSpend({ type: 'miss', guess, band: found || undefined }, found)
  }

  // pedir una pista conserva lo que se estaba escribiendo
  function ask(type: 'text' | 'audio') {
    setMissed(false)
    onSpend({ type })
    if (type === 'audio') audio.play(unlocked)
  }

  return (
    <>
      <Turntable spinning={audio.playing !== null} playing={audio.playing === 0} onToggle={() => audio.toggle(0)} />
      {puzzle.hints.map((hint, i) => {
        // cada oportunidad ocupa el lugar de la pista que le toca en orden: si no se pidió texto, esa pista se pierde
        const clip = slots.slice(0, i + 1).filter((slot) => slot.type === 'audio').length
        return (
          <HintRow key={i} number={i + 1} hint={hint} slot={slots[i]} next={i === slots.length}
            clip={{ number: clip + 1, playing: audio.playing === clip, onToggle: () => audio.toggle(clip) }} />
        )
      })}
      {missed && (
        // la clave reinicia la sacudida en cada error
        <p key={slots.length} role="status" className="miss">
          No es. {left === 1 ? 'Te queda 1 intento.' : `Te quedan ${left} intentos.`}
        </p>
      )}
      <form
        onSubmit={(event) => {
          event.preventDefault()
          if (isSame(bandName, puzzle.band) && isSame(song, puzzle.song)) finish(true)
          else miss()
        }}
      >
        <div className="fields foot">
          <Combobox label="Canción" options={songs} value={song} onChange={chooseSong} />
          <div className="band-row">
            <Combobox label="Banda" options={bands} value={bandName} disabled={bandSet} onChange={(name) => setBand({ name, auto: false })} />
            {/* el tooltip va en el contenedor: un botón deshabilitado se ve tenue y no recibe el hover */}
            <span className="tipped" data-tip={bandSet ? undefined : locked ? 'Se desbloquea en el segundo intento' : `Resta ${BAND_COST} puntos`}>
              <button type="button" className="reveal" disabled={bandSet || locked} onClick={onAskBand}>
                Revelar artista
              </button>
            </span>
          </div>
        </div>
        {/* las tres formas de gastar un turno, juntas */}
        <div className="turn">
          <button className="primary">Responder</button>
          {full ? (
            <button type="button" onClick={() => finish(false)}>Rendirse</button>
          ) : (
            <>
              <button type="button" className="ask" aria-label="Revelar pista" data-tip="Revelar una pista" onClick={() => ask('text')}>
                💡
              </button>
              <button type="button" className="ask primary" aria-label="Pedir clip" data-tip="Escuchar otro clip" disabled={unlocked >= player.clips} onClick={() => ask('audio')}>
                {SLOT_EMOJI.audio}
              </button>
            </>
          )}
        </div>
      </form>
    </>
  )
}
