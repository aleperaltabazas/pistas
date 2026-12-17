import { useState } from 'react'
import { Answer } from './components/Answer'
import { Calendar } from './components/Calendar'
import { CalendarIcon } from './components/CalendarIcon'
import { ChallengeView } from './components/ChallengeView'
import { Result } from './components/Result'
import { Rules } from './components/Rules'
import { Score } from './components/Score'
import { SongPhase } from './components/SongPhase'
import { BONUS_EMOJI, isPerfect, songValue, type Line, type Slot } from './lib/game'
import type { Loaded } from './lib/load'
import { hasSeenRules, loadProgress, markRulesSeen, saveProgress, type Feedback, type Progress } from './lib/progress'
import { effectFor, type ScreenType } from './lib/transitions'
import { useTransition } from './components/useTransition'

export function Game(game: Loaded) {
  const { puzzle, number, player, album } = game
  const [progress, setProgress] = useState(() => loadProgress(puzzle))
  const { step, slots, bandAsked, bandFound, lines, feedback } = progress
  const [showRules, setShowRules] = useState(() => !hasSeenRules())
  const [showCalendar, setShowCalendar] = useState(false)

  function closeRules() {
    markRulesSeen()
    setShowRules(false)
  }
  // la extra viene después de los desafíos y solo si se sacó todo
  const bonus = step === puzzle.puzzles.length + 1 && isPerfect(lines) ? puzzle.bonus : undefined
  const challenge = puzzle.puzzles[step - 1] ?? bonus
  // mientras la canción sigue en juego, cuenta lo que todavía vale
  const score = lines.length ? lines.reduce((sum, line) => sum + line.points, 0) : songValue(slots, bandAsked)
  const { leaving, leaveThen } = useTransition()
  const screen: ScreenType = feedback ? 'answer' : step === 0 ? 'song' : (challenge?.type ?? 'result')
  // La tapa recién se muestra cuando no queda ningún desafío de disco por responder
  const pending = puzzle.puzzles.slice(feedback ? step : Math.max(step - 1, 0))
  const revealAlbum = !pending.some((c) => c.type === 'disc')

  // se guarda en el momento, antes de la transición: recargar no permite responder de nuevo
  function advance(next: Progress) {
    saveProgress(puzzle, next)
    leaveThen(() => setProgress(next))
  }

  function done(line: Line | null, answer: Feedback) {
    // un segundo click durante la salida no debe contar
    if (!leaving) advance({ ...progress, lines: line ? [...lines, line] : lines, feedback: answer })
  }

  const next = () => {
    if (!leaving) advance({ ...progress, step: step + 1, feedback: null })
  }

  // pedir una pista no cambia de pantalla
  function spend(slot: Slot, found = false) {
    const spent = { ...progress, slots: [...slots, slot], bandFound: bandFound || found }
    saveProgress(puzzle, spent)
    setProgress(spent)
  }

  function askBand() {
    const asked = { ...progress, bandAsked: true }
    saveProgress(puzzle, asked)
    setProgress(asked)
  }

  function view() {
    if (feedback) return <Answer {...feedback} album={step > 0 && revealAlbum ? album : null} albums={game.albums} onContinue={next} />
    if (step === 0) return <SongPhase puzzle={puzzle} catalog={game.catalog} player={player} slots={slots} bandAsked={bandAsked} bandFound={bandFound} onSpend={spend} onAskBand={askBand} onDone={done} />
    if (!challenge) return <Result number={number} lines={lines} album={album} song={puzzle.song} band={puzzle.band} />
    // la extra no suma ni resta: queda en el resultado solo como ⭐ con su marca
    const onDone = bonus ? (line: Line | null, answer: Feedback) => done(line && { emoji: BONUS_EMOJI, mark: line.mark, points: 0, max: 0 }, answer) : done
    return <ChallengeView {...game} challenge={challenge} revealAlbum={revealAlbum} onDone={onDone} />
  }

  return (
    <>
      <main className="app" inert={showRules || showCalendar}>
        <header>
          <h1>Pistas</h1>
          <div className="meta">
            <button className="help" aria-label="Puzzles anteriores" onClick={() => setShowCalendar(true)}>
              <CalendarIcon />
            </button>
            <button className="help" aria-label="Cómo se juega" onClick={() => setShowRules(true)}>?</button>
            {number && <span className="soft">#{number}</span>}
          </div>
        </header>
        <Score value={score} />
        <div
          key={`${step}-${screen}`}
          data-testid="screen"
          className={`screen fx-${effectFor({ type: screen })}${leaving ? ' leaving' : ''}`}
          inert={leaving}
        >
          {step > 0 && challenge && (
          <p className="step">
            {bonus ? 'Extra' : `${step} de ${puzzle.puzzles.length}`} · <b>{puzzle.song}</b>
          </p>
        )}
          {view()}
        </div>
      </main>
      {showRules && <Rules onClose={closeRules} />}
      {showCalendar && <Calendar entries={game.archive} current={number} today={game.today} onClose={() => setShowCalendar(false)} />}
    </>
  )
}
