import type { Album } from '../lib/source'
import type { usePreview } from './usePreview'

type Props = {
  /** Su tapa; null mientras falte adivinar el disco */
  album: Album | null
  previewUrl: string
  preview: ReturnType<typeof usePreview>
}

/** La tapa de la canción que se juega: tocarla reproduce y pausa la vista previa */
export function PreviewCover({ album, previewUrl, preview }: Props) {
  const playing = preview.playing === previewUrl
  return (
    <button type="button" className="cover" aria-label={playing ? 'Pausar la canción' : 'Escuchar la canción'} onClick={() => preview.toggle(previewUrl)}>
      {album ? <img src={album.cover} alt="" /> : <span className="unknown" aria-hidden="true">?</span>}
      <span className="state" aria-hidden="true">{playing ? '⏸' : '▶'}</span>
    </button>
  )
}
