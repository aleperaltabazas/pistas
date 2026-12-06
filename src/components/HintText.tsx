import Markdown, { type Components } from 'react-markdown'
import remarkGfm from 'remark-gfm'

// solo formato dentro de la línea: los bloques se desarman y queda su contenido
const ALLOWED = ['strong', 'em', 'del', 'code', 'a', 'img', 'br']

const components: Components = {
  a: ({ href, children }) => (
    <a href={href} target="_blank" rel="noreferrer">
      {children}
    </a>
  ),
}

/** Un hint puede venir en Markdown; el HTML crudo se ignora */
export function HintText({ text }: { text: string }) {
  // "1986. Algo" sería una lista y perdería el año: se escapa el punto
  const line = text.replace(/^(\d+)\./, '$1\\.')
  return (
    <Markdown remarkPlugins={[remarkGfm]} allowedElements={ALLOWED} unwrapDisallowed skipHtml components={components}>
      {line}
    </Markdown>
  )
}
