import { useState } from 'react'

export function Result({ text }: { text: string }) {
  const [status, setStatus] = useState('Copiar resultado')
  const copy = () =>
    navigator.clipboard.writeText(text).then(
      () => setStatus('Copiado'),
      () => setStatus('No se pudo copiar'),
    )
  return (
    <>
      <pre data-testid="share">{text}</pre>
      <button onClick={copy}>{status}</button>
    </>
  )
}
