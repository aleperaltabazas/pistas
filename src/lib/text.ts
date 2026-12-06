/** Texto con partes resaltadas */
export type Rich = (string | { strong: string })[]

export const strong = (value: string | number) => ({ strong: String(value) })
