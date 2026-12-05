import type { Feedback } from '../lib/progress'
import type { Album } from '../lib/source'
import { Sleeve } from './Sleeve'

type Props = Feedback & { album: Album | null; onContinue: () => void }

export function Answer({ stamp, detail, album, onContinue }: Props) {
  return (
    <>
      {album && <Sleeve album={album} />}
      <div className="stamp">{stamp}</div>
      <p className="soft">{detail}</p>
      <div className="foot actions">
        <button className="primary" autoFocus onClick={onContinue}>Continuar</button>
      </div>
    </>
  )
}
