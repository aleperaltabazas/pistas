import { useEffect, useRef, useState } from 'react'
import { LIGHTNING_PAUSE_MS, LIGHTNING_SECONDS, type LightningQuestion } from '../lib/game'
import { shuffle } from '../lib/order'
import { HintText } from './HintText'

type Props = { questions: LightningQuestion[]; onDone: (hits: number) => void }

/** Preguntas binarias una tras otra, cada una con su cuenta regresiva. Tocar una opción responde de una */
export function Lightning({ questions, onDone }: Props) {
  const [index, setIndex] = useState(0)
  const [hits, setHits] = useState(0)

  function next(ok: boolean) {
    const total = hits + (ok ? 1 : 0)
    if (index + 1 < questions.length) {
      setHits(total)
      setIndex(index + 1)
    } else onDone(total)
  }

  return <Round key={index} question={questions[index]} number={index + 1} count={questions.length} onNext={next} />
}

type RoundProps = { question: LightningQuestion; number: number; count: number; onNext: (ok: boolean) => void }
/** picked: lo que se tocó, o null si se acabó el tiempo */
type Settled = { picked: number | null; ok: boolean }

function Round({ question, number, count, onNext }: RoundProps) {
  // el orden se sortea una sola vez por pregunta
  const [shown] = useState(() => shuffle(question.options.map((text, index) => ({ text, index }))))
  const [left, setLeft] = useState(LIGHTNING_SECONDS)
  const [settled, setSettled] = useState<Settled | null>(null)

  const settle = (picked: number | null) => setSettled((prev) => prev ?? { picked, ok: picked === question.answer })

  useEffect(() => {
    if (settled) return
    const tick = setInterval(() => setLeft((seconds) => Math.max(0, seconds - 1)), 1000)
    const out = setTimeout(() => setSettled((prev) => prev ?? { picked: null, ok: false }), LIGHTNING_SECONDS * 1000)
    return () => {
      clearInterval(tick)
      clearTimeout(out)
    }
  }, [settled])

  const latest = useRef(onNext)
  useEffect(() => {
    latest.current = onNext
  })
  useEffect(() => {
    if (!settled) return
    const id = setTimeout(() => latest.current(settled.ok), LIGHTNING_PAUSE_MS)
    return () => clearTimeout(id)
  }, [settled])

  const result = (index: number) => {
    if (!settled) return undefined
    if (index === question.answer) return 'right'
    return index === settled.picked ? 'wrong' : undefined
  }

  return (
    <>
      <p className="lightning-count">
        <span>{number} / {count}</span>
        <b data-testid="countdown" aria-label="Segundos que quedan">{left}</b>
      </p>
      <div className={`lightning-bar${settled ? ' stopped' : ''}`} style={{ ['--seconds' as string]: `${LIGHTNING_SECONDS}s` }} aria-hidden="true"><i /></div>
      <h2><HintText text={question.question} /></h2>
      <div className="choices lightning">
        {shown.map(({ text, index }) => (
          <button key={index} data-result={result(index)} disabled={!!settled} onClick={() => settle(index)}>
            {text}
          </button>
        ))}
      </div>
    </>
  )
}
