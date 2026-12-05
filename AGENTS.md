# Pistas

Juego diario de adivinar música. React + Vite + TypeScript, corre entero en el navegador y está pensado para GitHub Pages. La interfaz y los textos van en español rioplatense.

## Comandos

- `npm run dev`: servidor local
- `npm test`: pruebas (Vitest)
- `npm run build`: chequeo de tipos y compilación a `dist/`
- `npm run lint`: oxlint

## Estructura

- `public/puzzles.json`: los puzzles
- `public/schedule.json`: qué puzzle se juega cada día
- `src/lib/game.ts`: tipos, reglas y puntaje (funciones puras)
- `src/lib/source.ts`: fuentes de audio (hoy solo iTunes)
- `src/lib/load.ts`: carga del puzzle y audio (Web Audio)
- `public/catalog.json`: bandas, discos de estudio y canciones para autocompletar; se regenera con `tools/catalogo.py`
- `src/lib/catalog.ts`: opciones y búsqueda del autocompletado
- `src/Game.tsx`: flujo de la partida
- `src/components/`: pantallas y controles
- `.github/workflows/deploy.yml`: deploy a Pages en cada push a `main`

## Reglas del juego

**Fase 1:** adivinar banda y canción en 4 intentos (5, 3, 2, 1 puntos). Cada error o "Pasar" revela un hint. Si no se adivina, se muestra la respuesta, suma 0 y se pasa igual a la fase 2.

**Fase 2:** una sola oportunidad por desafío. Cada puzzle elige cuáles usa y en qué orden (`puzzles[]`).

| `type` | Puntos |
|---|---|
| `disc` | 1; `answer` y `options` son IDs de disco de iTunes (`collectionId`), se eligen por tapa |
| `year` | `max(0, margin - diferencia)`, `margin` por defecto 5 |
| `trackNumber` | exacto 3, a uno de distancia 1; se ubica la canción en la lista del disco |
| `arrange` | 2, todo o nada; `answer` son IDs de disco, del más viejo al más nuevo |
| `anotherSong` | 2; con `answers: []` se toman los temas del disco desde iTunes |

El resultado compartible muestra `puntos/máximo` y una línea por fase o desafío. La diferencia de años (`±N`) se muestra durante el juego, nunca en el texto compartido.

## Diseño

Estilo "Vinilo" (`src/index.css`): papel crema, disco que gira y púa que baja mientras suena. Pensado primero para celular.

La tapa y el nombre del disco de la canción no se muestran mientras quede un desafío `disc` sin responder. Las tapas salen de iTunes; no se guardan imágenes en el repo.

## Transiciones

Cada cambio de pantalla tiene salida (120 ms) y entrada (240 ms). El efecto de cada pantalla se define en `src/lib/transitions.ts`; las animaciones, en `src/index.css`. Con "reducir movimiento" activado no se anima.

En "ordenar" y en "número de tema", lo arrastrado sigue al puntero y el resto se corre (`src/components/useSortable.ts`); el orden cambia al terminar el acomodo.

## Autocompletado

La canción se pide antes que la banda. Sin banda elegida se listan todas las canciones. Si la canción es de una sola banda del catálogo, la banda se completa sola; si es de varias, la lista de bandas se limita a ellas. Una banda autocompletada se descarta al cambiar de canción.

## Audio

- Cada puzzle declara `source`. Hoy: `{ "type": "itunes", "itunesId": 123 }`, el preview de 30 s (`country=AR`).
- Para sumar una fuente: agregar la variante a `Source` en `game.ts` y resolverla en `source.ts`.
- `clip.start` y `clip.end` son segundos dentro del audio de la fuente; sin `clip` suena entero.
- Mientras suena, el botón pausa. Volver a escuchar arranca siempre desde `clip.start`.

## Puzzles

Para agregar uno desde una canción está la skill `armar-puzzle` (`.claude/skills/armar-puzzle/`).

`public/schedule.json` mapea fecha (`AAAA-MM-DD`) a `id` de puzzle. Se juega el de la fecha local del jugador; si ese día no tiene, el último anterior (nunca uno futuro). `?n=<number>` pide uno puntual. Ordenar los desafíos de modo que uno no revele la respuesta de otro (por ejemplo, `arrange` después de `disc`).

## Convenciones

- Los cambios de comportamiento se escriben con la prueba primero.
- Las pruebas de pantalla (`src/App.test.tsx`) simulan `fetch` y `AudioContext`; el audio real se verifica a mano.
- Rutas relativas (`base: './'`): usar `import.meta.env.BASE_URL` para archivos de `public/`.
- La configuración del repositorio remoto y de GitHub la maneja el dueño del proyecto; trabajar solo en local salvo pedido explícito.

## Progreso

Se guarda por puzzle en `localStorage` (`src/lib/progress.ts`): intentos gastados, puntos y pantalla actual. Se descarta si cambian la fuente o los desafíos de ese puzzle. En desarrollo, `?reset` vuelve a empezar (por ejemplo `?n=2&reset`). Los órdenes aleatorios y lo escrito sin enviar no se guardan.

## Pendiente conocido

- Sin probar en Safari, Firefox ni celulares.
