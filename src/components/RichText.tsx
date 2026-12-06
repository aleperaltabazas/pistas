import type { Rich } from '../lib/text'

export function RichText({ parts }: { parts: Rich }) {
  return parts.map((part, i) => (typeof part === 'string' ? part : <b key={i}>{part.strong}</b>))
}
