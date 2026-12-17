import { describe, expect, test } from 'vitest'
import { pickSongs, sameAlbumDetail, isOtherSong, isSame, resolveClips, songLine, parseVerse, plainVerse, scoreArrange, scoreBpm, scoreLightning, isPerfect, scoreLyrics, scoreSameScale, scoreTrack, scoreYear, shareText } from './game'

describe('isSame', () => {
  test('ignora tildes, mayúsculas y puntuación', () => {
    expect(isSame('cancion animal!', 'Canción Animal')).toBe(true)
  })
  test('ignora aclaraciones entre paréntesis', () => {
    expect(isSame('Persiana Americana', 'Persiana Americana (Remasterizado 2007)')).toBe(true)
  })
  test('distingue textos distintos', () => {
    expect(isSame('Signos', 'Dynamo')).toBe(false)
  })
  test('una respuesta sin letras ni números nunca coincide', () => {
    expect(isSame('???', '!!!')).toBe(false)
  })
})

describe('songLine', () => {
  test('acertar de una suma 40', () => {
    expect(songLine([], true)).toEqual({ emoji: '🎵', mark: '✅', points: 40, max: 40 })
  })
  test('errar resta 1, una pista 2 y un clip 5', () => {
    expect(songLine([{ type: 'text' }, { type: 'miss', guess: 'x' }, { type: 'audio' }], true)).toMatchObject({ mark: '📝❌🔊✅', points: 32 })
    expect(songLine([{ type: 'miss', guess: 'x' }, { type: 'miss', guess: 'x' }, { type: 'miss', guess: 'x' }], true).points).toBe(37)
    expect(songLine([{ type: 'audio' }, { type: 'audio' }, { type: 'audio' }], true).points).toBe(25)
    // errar con la banda correcta se marca en amarillo y cuesta igual
    expect(songLine([{ type: 'miss', guess: 'x', band: true }, { type: 'miss', guess: 'x' }], true)).toMatchObject({ mark: '🟨❌✅', points: 38 })
  })
  test('pedir la banda resta la mitad del máximo, y se marca con 🎸 antes del resultado', () => {
    expect(songLine([{ type: 'miss', guess: 'x' }, { type: 'text' }], true, true)).toMatchObject({ mark: '❌📝🎸✅', points: 17 })
    expect(songLine([{ type: 'audio' }, { type: 'audio' }, { type: 'audio' }], true, true).points).toBe(5)
    expect(songLine([{ type: 'miss', guess: 'x' }, { type: 'text' }], false, true)).toMatchObject({ mark: '❌📝🎸❌', points: 0 })
  })
  test('sin adivinar suma 0', () => {
    expect(songLine([{ type: 'text' }, { type: 'miss', guess: 'x' }, { type: 'audio' }], false)).toMatchObject({ mark: '📝❌🔊❌', points: 0, max: 40 })
  })
})

describe('scoreYear', () => {
  test('año exacto vale 20', () => {
    expect(scoreYear(1986, 1986)).toEqual({ points: 20, max: 20, mark: '✅', diff: 0 })
  })
  test('cada año de error resta 4, para cualquier lado', () => {
    expect(scoreYear(1988, 1986)).toEqual({ points: 12, max: 20, mark: '🟨', diff: 2 })
    expect([1985, 1982].map((y) => scoreYear(y, 1986).points)).toEqual([16, 4])
  })
  test('fuera del margen', () => {
    expect([1991, 1999].map((y) => scoreYear(y, 1986).points)).toEqual([0, 0])
    expect(scoreYear(1999, 1986).mark).toBe('❌')
  })
  test('un margen propio reparte los mismos 20 puntos', () => {
    expect(scoreYear(1991, 1986, 10)).toMatchObject({ points: 10, max: 20 })
    expect(scoreYear(1987, 1986, 3)).toMatchObject({ points: 13, max: 20 })
  })
})

describe('scoreBpm', () => {
  test('hasta 3 BPM de diferencia vale todo, para cualquier lado', () => {
    expect([120, 121, 123, 117].map((n) => scoreBpm(n, 120))).toEqual([
      { points: 20, max: 20, mark: '✅', diff: 0 },
      { points: 20, max: 20, mark: '✅', diff: 1 },
      { points: 20, max: 20, mark: '✅', diff: 3 },
      { points: 20, max: 20, mark: '✅', diff: 3 },
    ])
  })
  test('pasada la tolerancia baja rápido y se va aplanando', () => {
    expect([4, 5, 10, 20, 25].map((d) => scoreBpm(120 + d, 120).points)).toEqual([19, 17, 11, 3, 1])
    expect(scoreBpm(124, 120).mark).toBe('🟨')
    expect(scoreBpm(116, 120).points).toBe(19)
  })
  test('a 30 BPM o más no hay crédito', () => {
    expect([90, 150, 75, 200].map((n) => scoreBpm(n, 120))).toEqual([
      { points: 0, max: 20, mark: '❌', diff: 30 },
      { points: 0, max: 20, mark: '❌', diff: 30 },
      { points: 0, max: 20, mark: '❌', diff: 45 },
      { points: 0, max: 20, mark: '❌', diff: 80 },
    ])
  })
  test('un margen propio cambia el límite', () => {
    expect(scoreBpm(113, 120, 10).points).toBe(4)
    expect(scoreBpm(130, 120, 10).points).toBe(0)
  })
})

test('scoreTrack da 20 exacto, 10 por uno de diferencia, 0 si no', () => {
  expect([5, 6, 4, 7].map((n) => scoreTrack(n, 5).points)).toEqual([20, 10, 10, 0])
  expect([5, 6, 7].map((n) => scoreTrack(n, 5).mark)).toEqual(['✅', '🟨', '❌'])
  expect(scoreTrack(1, 5).max).toBe(20)
})

test('isOtherSong acepta temas de la lista pero no el que se está jugando', () => {
  const valid = ['Signos', 'Persiana Americana']
  expect(isOtherSong('signos', valid, 'Persiana Americana')).toBe(true)
  expect(isOtherSong('persiana americana', valid, 'Persiana Americana')).toBe(false)
  expect(isOtherSong('De música ligera', valid, 'Persiana Americana')).toBe(false)
})

test('shareText arma el resultado con puntaje sobre máximo y el link al juego', () => {
  const lines = [
    { emoji: '🎵', mark: '📝✅', points: 18, max: 20 },
    { emoji: '🗓️', mark: '🟨', points: 6, max: 10 },
  ]
  expect(shareText(1, lines, 'https://x.io/pistas/')).toBe('Pistas #1 — 24/30\n🎵 📝✅\n🗓️ 🟨\n\nhttps://x.io/pistas/')
})

describe('resolveClips', () => {
  test('sin clips usa el preview entero', () => {
    expect(resolveClips(undefined, 30)).toEqual([{ start: 0, end: 30 }])
  })
  test('respeta inicio y fin de cada uno, en orden', () => {
    const clips = [{ start: 22, end: 23 }, { start: 2, end: 7.5 }]
    expect(resolveClips(clips, 30)).toEqual(clips)
  })
  test('rechaza rangos imposibles, diciendo cuál', () => {
    expect(() => resolveClips([{ start: 0, end: 1 }, { start: 8, end: 4 }], 30)).toThrow('clip 2 inválido')
    expect(() => resolveClips([{ start: 31, end: 40 }], 30)).toThrow('clip 1 inválido')
  })
})

describe('canciones del mismo disco', () => {
  const songs = ['Signos', 'Prófugos', 'El Rito', 'No Existes', 'Persiana Americana', 'Sobredosis de T.V. (Remasterizado)']

  test('elige hasta 3 al azar, sin la que se está jugando ni la que se respondió', () => {
    const seen = new Set<string>()
    for (let i = 0; i < 200; i++) {
      const picked = pickSongs(songs, ['Persiana Americana', 'profugos'])
      expect(new Set(picked).size).toBe(3)
      picked.forEach((song) => seen.add(song))
    }
    expect([...seen].sort()).toEqual(['El Rito', 'No Existes', 'Signos', 'Sobredosis de T.V.'])
  })
  test('no repite un tema que viene escrito de dos formas', () => {
    expect(pickSongs(['Signos', 'Signos (En Vivo)'], [])).toEqual(['Signos'])
  })
  const text = (list: string[]) => sameAlbumDetail(list).map((p) => (typeof p === 'string' ? p : `*${p.strong}*`)).join('')
  test('arma la frase según cuántas haya', () => {
    expect(text(['A', 'B', 'C'])).toBe('En el mismo disco estaban *A*, *B* y *C*.')
    expect(text(['A', 'B'])).toBe('En el mismo disco estaban *A* y *B*.')
    expect(text(['A'])).toBe('En el mismo disco estaba *A*.')
    expect(text([])).toBe('No hay otras canciones para mostrar de ese disco.')
  })
})

describe('versos', () => {
  test('parseVerse separa lo que va borroso, marcado entre corchetes', () => {
    expect(parseVerse('Tus ropas [caen lentamente]')).toEqual([
      { text: 'Tus ropas ', blurred: false },
      { text: 'caen lentamente', blurred: true },
    ])
    expect(parseVerse('[Nada] pasa [nunca] más')).toEqual([
      { text: 'Nada', blurred: true },
      { text: ' pasa ', blurred: false },
      { text: 'nunca', blurred: true },
      { text: ' más', blurred: false },
    ])
  })
  test('sin corchetes, o con uno suelto, queda todo a la vista', () => {
    expect(parseVerse('Sin nada')).toEqual([{ text: 'Sin nada', blurred: false }])
    expect(parseVerse('Uno [abierto')).toEqual([{ text: 'Uno [abierto', blurred: false }])
  })
  test('plainVerse saca los corchetes', () => {
    expect(plainVerse('Tus ropas [caen lentamente]')).toBe('Tus ropas caen lentamente')
  })
  test('scoreLyrics reparte los puntos por verso en su lugar', () => {
    const verses = ['a', 'b', 'c', 'd']
    expect(scoreLyrics(['a', 'b', 'c', 'd'], verses)).toEqual({ points: 20, max: 20, mark: '✅' })
    expect(scoreLyrics(['a', 'b', 'd', 'c'], verses)).toEqual({ points: 10, max: 20, mark: '🟨' })
    expect(scoreLyrics(['b', 'a', 'd', 'c'], verses)).toEqual({ points: 0, max: 20, mark: '❌' })
  })
  test('scoreLyrics ignora los corchetes y no distingue versos repetidos', () => {
    expect(scoreLyrics(['x [y]', 'z', 'x y'], ['x y', 'z', 'x [y]']).mark).toBe('✅')
  })
})

test('scoreArrange reparte los puntos por disco en su lugar', () => {
  const answer = [1, 2, 3, 4]
  expect(scoreArrange([1, 2, 3, 4], answer)).toEqual({ points: 20, max: 20, mark: '✅' })
  expect(scoreArrange([1, 2, 4, 3], answer)).toEqual({ points: 10, max: 20, mark: '🟨' })
  expect(scoreArrange([2, 3, 4, 1], answer)).toEqual({ points: 0, max: 20, mark: '❌' })
  expect(scoreArrange([1, 3, 2], [1, 2, 3])).toEqual({ points: 7, max: 20, mark: '🟨' })
})

describe('scoreSameScale', () => {
  const answer = [1, 2]
  test('elegir justo las correctas vale todo', () => {
    expect(scoreSameScale([2, 1], answer)).toEqual({ points: 20, max: 20, mark: '✅' })
  })
  test('cada acierto suma su parte y cada error resta una', () => {
    expect(scoreSameScale([1], answer)).toEqual({ points: 10, max: 20, mark: '🟨' })
    expect(scoreSameScale([1, 3], answer)).toEqual({ points: 0, max: 20, mark: '❌' })
    expect(scoreSameScale([1, 2, 3], answer)).toEqual({ points: 10, max: 20, mark: '🟨' })
  })
  test('no baja de 0, y no elegir nada tampoco suma', () => {
    expect(scoreSameScale([3, 4, 5], answer).points).toBe(0)
    expect(scoreSameScale([], answer)).toEqual({ points: 0, max: 20, mark: '❌' })
  })
})

describe('scoreLightning', () => {
  test('cada acierto vale lo mismo y suman 20', () => {
    expect(scoreLightning(4, 4)).toEqual({ points: 20, max: 20, mark: '✅' })
    expect(scoreLightning(2, 4)).toEqual({ points: 10, max: 20, mark: '🟨' })
    expect(scoreLightning(1, 3)).toEqual({ points: 7, max: 20, mark: '🟨' })
    expect(scoreLightning(0, 3)).toEqual({ points: 0, max: 20, mark: '❌' })
  })
})

describe('isPerfect', () => {
  const line = (points: number, max: number) => ({ emoji: 'x', mark: '', points, max })
  test('solo si todas las líneas valen su máximo', () => {
    expect(isPerfect([line(40, 40), line(20, 20)])).toBe(true)
    expect(isPerfect([line(40, 40), line(19, 20)])).toBe(false)
  })
  test('sin líneas no es perfecto', () => {
    expect(isPerfect([])).toBe(false)
  })
})
