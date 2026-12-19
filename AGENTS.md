# Pistas

Juego diario de adivinar música. React + Vite + TypeScript, corre entero en el navegador y está pensado para GitHub Pages. La interfaz y los textos van en español rioplatense.

## Comandos

- `npm run dev`: servidor local
- `npm test`: pruebas (Vitest)
- `npm run build`: chequeo de tipos y compilación a `dist/`
- `npm run lint`: oxlint
- `npm run backoffice`: editor local de puzzles y calendario (ver [Backoffice](#backoffice))

## Estructura

- `public/puzzles.json`: los puzzles
- `public/schedule.json`: qué puzzle se juega cada día
- `src/lib/game.ts`: tipos, reglas y puntaje (funciones puras)
- `src/lib/source.ts`: fuentes de audio (hoy solo iTunes)
- `src/lib/load.ts`: carga del puzzle y audio (Web Audio)
- `public/catalog.json`: bandas, discos de estudio y canciones para autocompletar; se regenera con `tools/catalogo.py`
- `src/lib/catalog.ts`: opciones y búsqueda del autocompletado
- `tools/importar_csv.py`: suma al catálogo los discos que salen de un CSV de playlist (`python3 -I -B tools/importar_csv.py ruta.csv`, después `python3 tools/catalogo.py`). La selección queda en `tools/discos_importados.json` y las correcciones a mano en `tools/importar_ajustes.json`
- `src/Game.tsx`: flujo de la partida
- `src/components/`: pantallas y controles
- `.github/workflows/deploy.yml`: deploy a Pages en cada push a `main`

## Backoffice

`npm run backoffice` levanta un editor en `http://127.0.0.1:5174` (`backoffice/`, aparte del juego: no se publica en Pages). Lee y escribe directo `public/puzzles.json` y `public/schedule.json` con el mismo formato de a mano (`backoffice/src/format.ts`: un campo por línea y un desafío por línea), así que los diffs de git quedan chicos. El servidor (`backoffice/server.ts`) solo expone esos dos archivos y exige el header `X-Backoffice`.

- **Puzzles:** se elige la canción del catálogo (busca el `trackId` en iTunes y muestra el link al preview), 4 clips con ▶ para probarlos, 3 hints, 3 desafíos con un editor por tipo (`editors.tsx`) y el extra opcional. El id sale de canción-banda (`makeId`) hasta que se lo edita a mano. Las reglas para poder guardar están en `validate.ts`; si se suma un tipo de desafío, agregarlo también ahí, en `challenges.ts` y en `editors.tsx`. La lista va por `#N` (sin fecha al final, `list.ts`) y se puede ocultar los asignados o mostrar los pasados (por defecto, de hoy en adelante).
- **Calendario:** vista mensual con el puzzle de cada fecha y su `#N`; asignar o quitar guarda de inmediato. Renombrar un id actualiza sus fechas; borrar un puzzle quita las suyas.

## Reglas del juego

**Fase 1:** adivinar banda y canción. Vale 40 puntos (`SONG_MAX`). Hay 3 oportunidades más un intento final; cada oportunidad se gasta en arriesgar y errar (−1, no revela nada), pedir una pista de texto (−2) o pedir un clip más (−5), y ocupa en orden uno de los 3 lugares de pista: ahí se ve la respuesta errada, el texto o el clip. La pista de texto es la de ese lugar; las de lugares ocupados por otra cosa se pierden. Revelar (💡) y pedir clip (🔊) están al lado de Responder y llenan el lugar que sigue; en el intento final los reemplaza "Rendirse". El botón de arriba reproduce siempre el clip original; cada clip pedido se escucha tocando su lugar. En el intento final solo se puede responder o rendirse; si falla, suma 0 y se pasa igual a la fase 2. **Revelar al artista** (botón "Revelar artista" al lado del campo Banda; se ve desde el inicio, deshabilitado hasta poder usarlo) resta la mitad del máximo (`BAND_COST` = 20); como lo máximo que se gasta es 35 (3 clips y la banda), acertar siempre suma al menos 5. Se habilita tras gastar 2 oportunidades (`BAND_UNLOCK`), también vale en el intento final, no ocupa lugar de pista y se usa una sola vez: completa el campo Banda y lo deja fijo, solo queda adivinar la canción. Se guarda en `Progress.bandAsked`. Si se arriesga con la banda correcta y la canción errada, la banda también queda fija y el campo se deshabilita, sin costo extra (solo el −1 del error, sin 🎸 en el resultado) y sin poder revelarla después; se guarda en `Progress.bandFound`.

El resultado compartible muestra el camino: ❌ error, 🟨 error con la banda correcta (queda en amarillo naranja en pantalla), 📝 pista, 🔊 clip, 🎸 banda pedida (justo antes del final), ✅ acierto (`📝❌🔊🎸✅`).

**Fase 2:** una sola oportunidad por desafío. Cada puzzle elige cuáles usa y en qué orden (`puzzles[]`).

Cada desafío suma hasta 20 puntos (`CHALLENGE_MAX`); con 3 desafíos el puzzle vale 100.

| `type` | Puntos |
|---|---|
| `disc` | 20 o 0; `answer` y `options` son IDs de disco de iTunes (`collectionId`), se eligen por tapa |
| `year` | 20 exacto y baja parejo hasta 0 en `margin` (por defecto 5: −4 por año) |
| `trackNumber` | exacto 20, a uno de distancia 10; se ubica la canción en la lista del disco |
| `arrange` | hasta 20, parejo por disco en su lugar; `answer` son IDs de disco, del más viejo al más nuevo |
| `anotherSong` | 20 o 0; con `answers: []` se toman los temas del disco desde iTunes. La respuesta nombra 3 al azar. Se elige de un desplegable con todas las canciones de la banda según el catálogo (sin catálogo, texto libre) |
| `key` | 20 si acierta la tonalidad o su relativo (mismas notas: Do mayor = La menor, se calcula con `relative`); 10 si es la misma nota con el otro modo. `tonic` es la nota (`"La"`, `"Sib"`, `"Fa#"`; bemol y sostenido valen igual) y `mode` es `major` o `minor`. La tapa reproduce y pausa la vista previa; las 12 notas van en una escala vertical, de Do arriba a Si abajo, con los sostenidos como teclas negras (más cortas y oscuras); tocar una nota la selecciona y toca su acorde (fundamental, tercera y quinta) en el modo elegido, Mayor al empezar, con osciladores de Web Audio (`useTones.ts`). Se confirma con Responder. La tonalidad se carga a mano |
| `sameScale` | hasta 20: cada correcta elegida suma su parte (20 ÷ `answer.length`) y cada elegida de más resta una, sin bajar de 0. `options` y `answer` son IDs de canción de iTunes (`trackId`); la que se juega va siempre de referencia y no va en `options`. Cada canción muestra tapa y nombre, y se escucha su vista previa de a una (`usePreview.ts`); la tapa de la que se juega no se ve mientras falte un `disc`. Si iTunes no devuelve alguna, se saltea y no cuenta. La escala se carga a mano |
| `lyrics` | hasta 20, parejo por verso en su lugar; `verses` son los versos consecutivos en orden correcto y se muestran desordenados (se arrastran o se tocan de a dos). Lo que va entre `[corchetes]` se ve borroso (`parseVerse`): `"Tus ropas [caen lentamente]"`. El borroso es solo visual: el texto está en `puzzles.json`, que es público. Al errar se muestra el orden correcto con todo a la vista |
| `verse` | 20 o 0; muestra `before` + hueco + `after` y se escribe la palabra (`answer`, sin importar tildes ni mayúsculas). Un solo verso con una palabra tapada: no se guarda más letra que eso |
| `bpm` | 20 hasta 3 BPM de diferencia (`BPM_TOLERANCE`); pasado eso baja en parábola hasta 0 a `margin` BPM (por defecto 30): `20 × (1 − (diff−3)/(margin−3))²`, o sea ±4 da 19, ±5 da 17, ±10 da 11, ±20 da 3. Con 100 de respuesta, 70 no suma. En el resultado compartido el amarillo lleva por cuánto se fue, con signo (`🥁 🟨+5`, `🥁 🟨-12`); el acierto y el sin crédito van solos. Se ve la tapa (reproduce la vista previa, oculta mientras falte un `disc`), un metrónomo que se enciende al tocarlo (`useMetronome.ts`), con un dibujo SVG propio (`MetronomeIcon.tsx`) cuya varilla se mueve medio vaivén por golpe, a ritmo del slider (sin animar con "reducir movimiento") y un slider de `BPM_MIN` a `BPM_MAX` (40 a 220) que arranca en 120 y cambia el tempo del metrónomo en vivo; −/+ mueven de a uno. El dato va a mano en `answer` |
| `firstSong` | 20 o 0; elige cuál de dos canciones de la banda salió primero. Los años salen del catálogo (hace falta la banda); `songs` es opcional y, sin ella, se sortean dos de años distintos. Si no hay datos, se saltea y no cuenta |
| `singer` | 20 o 0; `answer` y `options` son nombres (texto); pregunta quién canta la canción del puzzle. Pensado para bandas con más de un cantante |
| `lightning` | hasta 20, parejo por pregunta (20 ÷ cantidad); `questions` son entre 3 y 5 de `{ question, options: [a, b], answer: 0 \| 1 }` (`question` admite Markdown en línea). Cada una tiene `LIGHTNING_SECONDS` (8) segundos, iguales para todos los relámpagos: no se configura por desafío. Tocar una opción responde de una (sin Responder), se ve si estuvo bien (`LIGHTNING_PAUSE_MS`) y pasa a la siguiente; si se acaba el tiempo cuenta como error. Las opciones salen en orden al azar. Lo contestado sin terminar no se guarda (`Lightning.tsx`) |
| `trivia` | 20 o 0; `question` (Markdown en línea), `options` (texto, se muestran en orden al azar), `answer` (posición en `options`) y `note` opcional que se agrega al aclarar |

El resultado compartible termina con el link al juego (tomado de la dirección del navegador, sin parámetros) y muestra `puntos/máximo` y una línea por fase o desafío. La diferencia de años (`±N`) se muestra durante el juego, nunca en el texto compartido.

**Fase extra:** un puzzle puede traer `bonus`, una trivia (mismo formato que `trivia`, de algo bien de nicho) que solo se juega si todo lo anterior valió su máximo (`isPerfect`, o sea 100/100 con 3 desafíos). Viene después del último desafío, se ve como "Extra" en lugar de "N de M", no suma ni resta puntos y en el resultado compartido va como `⭐ ✅` o `⭐ ❌`. Sin `bonus`, o sin el máximo, el juego termina como siempre.

Al errar en `arrange` se muestran las tapas en el orden correcto (`Timeline.tsx`): un disco por fila en el celular, hasta cinco en pantallas anchas.

## Diseño

Estilo "Vinilo" (`src/index.css`): papel crema, disco que gira y púa que baja mientras suena. Pensado primero para celular.

La tapa y el nombre del disco de la canción no se muestran mientras quede un desafío `disc` sin responder. Las tapas salen de iTunes; no se guardan imágenes en el repo.

## Transiciones

Cada cambio de pantalla tiene salida (120 ms) y entrada (240 ms). El efecto de cada pantalla se define en `src/lib/transitions.ts`; las animaciones, en `src/index.css`. Con "reducir movimiento" activado no se anima.

En "ordenar", el disco arrastrado sigue al puntero y el resto se corre (`src/components/useSortable.ts`); el orden cambia al terminar el acomodo. En "número de tema" la canción arranca suelta (Responder desactivado) y el lugar sobre el que se la suelta la absorbe; tocar un lugar también la ubica (`useDropOnSlot.ts`).

## Autocompletado

La canción se pide antes que la banda. Sin banda elegida se listan todas las canciones. Si la canción es de una sola banda del catálogo, la banda se completa sola; si es de varias, la lista de bandas se limita a ellas. Una banda autocompletada se descarta al cambiar de canción.

Las listas dibujan las opciones de a 100 y traen más al desplazarse (`Combobox.tsx`).

## Audio

- Cada puzzle declara `source`. Hoy: `{ "type": "itunes", "itunesId": 123 }`, el preview de 30 s (`country=AR`).
- Para sumar una fuente: agregar la variante a `Source` en `game.ts` y resolverla en `source.ts`.
- `clips` son 4 tramos `{ start, end }` en segundos dentro del audio de la fuente: el inicial y los 3 que se pueden pedir. Los habilitados se pueden volver a escuchar. Sin `clips` suena entero.
- Mientras suena, el mismo botón pausa. Volver a escuchar arranca siempre desde el inicio del clip.

## Puzzles

Los `hints` admiten Markdown dentro de la línea (negrita, cursiva, tachado, código, links e imágenes); el HTML crudo se ignora (`HintText.tsx`).

Para agregar uno desde una canción está la skill `armar-puzzle` (`.claude/skills/armar-puzzle/`).

`public/schedule.json` mapea fecha (`AAAA-MM-DD`) a `id` de puzzle. Se juega el de la fecha local del jugador; si ese día no tiene, el último anterior (nunca uno futuro). El número del puzzle (`#N`) no se guarda en `puzzles.json`: es su posición en `schedule.json`, contando las fechas de más vieja a más nueva (si un puzzle se repite vale su primer lugar), así que mover una fecha renumera. `?n=<N>` pide por ese número, también uno futuro; `?id=<id>` abre cualquier puzzle, tenga fecha o no, y manda sobre `?n=`. Un puzzle sin fecha no tiene número (ni en la cabecera ni en el resultado compartido) y solo se abre por `?id=`. Ordenar los desafíos de modo que uno no revele la respuesta de otro (por ejemplo, `arrange` después de `disc`).

## Convenciones

- Los cambios de comportamiento se escriben con la prueba primero.
- Las pruebas de pantalla (`src/App.test.tsx`) simulan `fetch` y `AudioContext`; el audio real se verifica a mano.
- Rutas relativas (`base: './'`): usar `import.meta.env.BASE_URL` para archivos de `public/`.
- La configuración del repositorio remoto y de GitHub la maneja el dueño del proyecto; trabajar solo en local salvo pedido explícito.

## Reglas para quien juega

La primera visita abre un cuadro "Cómo se juega" (`src/components/Rules.tsx`); el `?` antes del número lo vuelve a abrir. Los puntos que muestra salen de las constantes de `game.ts`; si cambian las reglas, revisar también el texto.

## Puntaje

Debajo de la cabecera, alineado a la derecha, se muestra "Puntaje: N" durante toda la partida (`src/components/Score.tsx`): mientras la canción está en juego es lo que todavía vale; después, lo acumulado. Cada baja muestra lo descontado en rojo, cayendo; cada suma, lo ganado en verde, subiendo. Los dos se desvanecen.

## Puzzles anteriores

El ícono de calendario (`Calendar.tsx`) lista lo publicado hasta la fecha del jugador, con su estado según el progreso guardado. No muestra canción ni banda. Cada entrada abre `?n=<N>`.

## Progreso

Se guarda por puzzle en `localStorage` (`src/lib/progress.ts`): oportunidades gastadas, puntos y pantalla actual. Se descarta si cambian la fuente o los desafíos de ese puzzle. En desarrollo, `?reset` vuelve a empezar (por ejemplo `?n=2&reset`). Los órdenes aleatorios y lo escrito sin enviar no se guardan.

## Pendiente conocido

- Sin probar en Safari, Firefox ni celulares.
