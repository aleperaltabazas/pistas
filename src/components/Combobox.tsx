import { useId, useState, type KeyboardEvent } from 'react'
import { search } from '../lib/catalog'

/** Opciones que se dibujan de a una vez: miles de filas traban el celular */
const BATCH = 100

type Props = {
  label: string
  options: string[]
  value: string
  onChange: (value: string) => void
  disabled?: boolean
}

export function Combobox({ label, options, value, onChange, disabled }: Props) {
  const listId = useId()
  const [open, setOpen] = useState(false)
  const [active, setActive] = useState(-1)
  const [limit, setLimit] = useState(BATCH)
  // con una opción ya elegida se vuelve a mostrar todo, para poder cambiarla
  const found = open ? search(options, options.includes(value) ? '' : value) : []
  const matches = found.slice(0, limit)
  const more = () => setLimit((current) => current + BATCH)

  function pick(option: string) {
    onChange(option)
    setOpen(false)
    setActive(-1)
    setLimit(BATCH)
  }

  function onKeyDown(event: KeyboardEvent) {
    if (event.key === 'ArrowDown' || event.key === 'ArrowUp') {
      event.preventDefault()
      setOpen(true)
      const step = event.key === 'ArrowDown' ? 1 : -1
      const next = Math.min(Math.max(active + step, 0), found.length - 1)
      setActive(next)
      if (next >= limit) more()
    } else if (event.key === 'Enter' && matches[active]) {
      event.preventDefault()
      pick(matches[active])
    } else if (event.key === 'Escape') setOpen(false)
  }

  return (
    <div className="combobox">
      <input
        role="combobox"
        aria-label={label}
        aria-expanded={matches.length > 0}
        aria-controls={listId}
        aria-activedescendant={matches[active] ? `${listId}-${active}` : undefined}
        placeholder={label}
        autoComplete="off"
        spellCheck={false}
        required
        disabled={disabled}
        value={value}
        onChange={(event) => {
          onChange(event.target.value)
          setOpen(true)
          setActive(-1)
          setLimit(BATCH)
        }}
        onFocus={() => setOpen(true)}
        onClick={() => setOpen(true)}
        onBlur={() => setOpen(false)}
        onKeyDown={onKeyDown}
      />
      {matches.length > 0 && (
        // preventDefault: elegir una opción no debe sacar el foco antes del click
        // key: con otra búsqueda la lista arranca desde arriba
        <ul key={value} id={listId} role="listbox" aria-label={`Opciones de ${label}`} onMouseDown={(event) => event.preventDefault()}
          onScroll={(event) => {
            const { scrollTop, clientHeight, scrollHeight } = event.currentTarget
            if (matches.length < found.length && scrollTop + clientHeight >= scrollHeight - 200) more()
          }}>
          {matches.map((option, i) => (
            <li key={option} id={`${listId}-${i}`} role="option" aria-selected={i === active}
              ref={i === active ? (node) => node?.scrollIntoView?.({ block: 'nearest' }) : undefined}
              onClick={() => pick(option)}>
              {option}
            </li>
          ))}
        </ul>
      )}
    </div>
  )
}
