export function move<T>(items: T[], from: number, to: number) {
  const next = [...items]
  next.splice(to, 0, ...next.splice(from, 1))
  return next
}

export function swap<T>(items: T[], a: number, b: number) {
  const next = [...items]
  ;[next[a], next[b]] = [next[b], next[a]]
  return next
}

export function shuffle<T>(items: T[]) {
  const next = [...items]
  for (let i = next.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1))
    ;[next[i], next[j]] = [next[j], next[i]]
  }
  return next
}

/** Desordena garantizando que no quede como estaba */
export function shuffleAway<T>(items: T[]) {
  let next = shuffle(items)
  while (items.length > 1 && next.every((item, i) => item === items[i])) next = shuffle(items)
  return next
}
