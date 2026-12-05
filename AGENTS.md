# Pistas

Juego diario de adivinar música. React + Vite + TypeScript, corre entero en el navegador y está pensado para GitHub Pages. La interfaz y los textos van en español rioplatense.

## Comandos

- `npm run dev`: servidor local
- `npm test`: pruebas (Vitest)
- `npm run build`: chequeo de tipos y compilación a `dist/`
- `npm run lint`: oxlint

## Estructura

- `public/puzzles.json`: los puzzles
- `src/lib/game.ts`: tipos, reglas y puntaje (funciones puras)
- `src/lib/source.ts`: fuentes de audio (hoy solo iTunes)
- `src/lib/load.ts`: carga del puzzle y audio (Web Audio)
- `src/Game.tsx`: flujo de la partida
- `src/components/`: pantallas y controles
- `.github/workflows/deploy.yml`: deploy a Pages en cada push a `main`

## Reglas del juego

**Fase 1:** adivinar banda y canción en 4 intentos (5, 3, 2, 1 puntos). Cada error o "Pasar" revela un hint. Si no se adivina, se muestra la respuesta, suma 0 y se pasa igual a la fase 2.

**Fase 2:** una sola oportunidad por desafío. Cada puzzle elige cuáles usa y en qué orden (`puzzles[]`).

| `type` | Puntos |
|---|---|
| `disc` | 1 |
| `year` | `max(0, margin - diferencia)`, `margin` por defecto 5 |
| `trackNumber` | exacto 3, a uno de distancia 1 |
| `arrange` | 2, todo o nada; `answer` va del más viejo al más nuevo |
| `anotherSong` | 2; con `answers: []` se toman los temas del disco desde iTunes |

El resultado compartible muestra `puntos/máximo` y una línea por fase o desafío. La diferencia de años (`±N`) se muestra durante el juego, nunca en el texto compartido.

## Audio

- Cada puzzle declara `source`. Hoy: `{ "type": "itunes", "itunesId": 123 }`, el preview de 30 s (`country=AR`).
- Para sumar una fuente: agregar la variante a `Source` en `game.ts` y resolverla en `source.ts`.
- `clip.start` y `clip.end` son segundos dentro del audio de la fuente; sin `clip` suena entero.
- Mientras suena, el botón pausa. Volver a escuchar arranca siempre desde `clip.start`.

## Puzzles

Se juega el último de la lista, o uno puntual con `?n=<number>`. Ordenar los desafíos de modo que uno no revele la respuesta de otro (por ejemplo, `arrange` después de `disc`).

## Convenciones

- Los cambios de comportamiento se escriben con la prueba primero.
- Las pruebas de pantalla (`src/App.test.tsx`) simulan `fetch` y `AudioContext`; el audio real se verifica a mano.
- Rutas relativas (`base: './'`): usar `import.meta.env.BASE_URL` para archivos de `public/`.
- La configuración del repositorio remoto y de GitHub la maneja el dueño del proyecto; trabajar solo en local salvo pedido explícito.

## Pendiente conocido

- El progreso no se guarda: recargar permite reintentar.
- Sin probar en Safari, Firefox ni celulares.
