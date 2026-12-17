import { useState } from 'react'
import ReactSelect from 'react-select'

export type Option<T = string> = { value: T; label: string; hint?: string }

type Props<T> = {
  options: Option<T>[]
  value: T | null
  onChange: (value: T) => void
  placeholder?: string
  disabled?: boolean
  /** Si se pasa, se puede vaciar */
  onClear?: () => void
  label?: string
}

/** Autocompletado con búsqueda (sin tildes ni mayúsculas) para listas que crecen */
export function Select<T extends string | number>({ options, value, onChange, placeholder, disabled, onClear, label }: Props<T>) {
  return (
    <ReactSelect<Option<T>>
      classNamePrefix="sel"
      aria-label={label}
      options={options}
      value={options.find((o) => o.value === value) ?? null}
      onChange={(option) => (option ? onChange(option.value) : onClear?.())}
      isClearable={!!onClear}
      isDisabled={disabled}
      placeholder={placeholder ?? 'Elegir…'}
      noOptionsMessage={() => 'Sin resultados'}
      formatOptionLabel={(option) => (
        <>
          {option.label}
          {option.hint && <small className="hint"> {option.hint}</small>}
        </>
      )}
    />
  )
}

type SearchProps<T> = {
  /** Opciones para lo escrito: la lista completa puede tener miles, así que se arma la que se muestra */
  search: (query: string) => Option<T>[]
  onPick: (value: T) => void
  placeholder?: string
}

/** Para elegir de a una cosa de una lista enorme: no queda nada seleccionado, solo avisa lo elegido */
export function SearchPick<T extends string | number>({ search, onPick, placeholder }: SearchProps<T>) {
  const [query, setQuery] = useState('')
  return (
    <ReactSelect<Option<T>>
      classNamePrefix="sel"
      value={null}
      inputValue={query}
      onInputChange={(text, meta) => meta.action === 'input-change' && setQuery(text)}
      options={search(query)}
      filterOption={null}
      onChange={(option) => {
        if (option) onPick(option.value)
        setQuery('')
      }}
      placeholder={placeholder}
      noOptionsMessage={() => (query ? 'Sin resultados' : 'Escribí para buscar')}
      formatOptionLabel={(option) => (
        <>
          {option.label}
          {option.hint && <small className="hint"> {option.hint}</small>}
        </>
      )}
    />
  )
}
