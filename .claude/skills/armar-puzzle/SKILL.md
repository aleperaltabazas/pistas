---
name: armar-puzzle
description: Use when the user wants to add or create a puzzle for the Pistas game from a song ("agregá un puzzle", "armá un puzzle con tal canción", "sumá esta canción").
---

# Armar un puzzle

El usuario elige la canción, los 4 clips y los hints. Los 3 desafíos se arman así: los que el usuario trae con sus datos (`--challenge`) entran tal cual y el script sortea el resto entre los que puede armar solo. Un tipo que el usuario trae no se sortea de nuevo.

Los que arma solo el script: `year`, `trackNumber`, `disc`, `arrange`, `anotherSong` y `firstSong` (este último si el catálogo tiene canciones de la banda con dos años distintos). Los demás necesitan datos; ver la tabla más abajo. De esos:

- `bpm` y `key`: **solo si el usuario los pide explícitamente.** No forman parte del sorteo: no proponerlos ni sumarlos por iniciativa propia, aunque se puedan encontrar los datos.
- `sameScale`: se puede sumar sin que el usuario lo pida, si se cumple lo de [sameScale por cuenta propia](#samescale-por-cuenta-propia).

Los comandos se corren desde la raíz del proyecto.

## Pasos

1. **Buscar** la canción:
   ```bash
   python3 .claude/skills/armar-puzzle/puzzle.py search "banda canción"
   ```
2. **Mostrar el preview y frenar.** Responder con la versión recomendada (la marcada `ESTUDIO`), su link de preview completo y el disco y año. Si hay más de una candidata razonable, listarlas. En el mismo mensaje pedir:
   - 4 clips (inicio y fin en segundos dentro del preview, 0 a 30): el que suena de entrada y los 3 que el jugador puede pedir, en ese orden;
   - los 3 hints, del más difícil al más fácil (admiten Markdown: `**negrita**`, `*cursiva*`, links e imágenes). Se pueden proponer, pero se usan solo si el usuario los aprueba.

   Esperar la respuesta: los clips solo los puede elegir quien escucha.

   Preguntar también si quiere traer algún desafío propio (hasta 3) y con qué datos; si no, se sortean (con o sin un `sameScale` propio).

   Si el usuario pidió una fecha, agregar `--date AAAA-MM-DD`; si no, el script usa el primer día libre desde hoy.
3. **Agregar:**
   ```bash
   python3 .claude/skills/armar-puzzle/puzzle.py add TRACK_ID --clip 22-23 --clip 22-25 --clip 22-28 --clip 15-30 \
     --hint "primero" --hint "segundo" --hint "tercero" \
     --challenge '{"type":"bpm","answer":128}'   # opcional, repetible hasta 3
   ```
4. **Informar** el número del puzzle, la fecha programada, los 3 desafíos (propios y sorteados) con sus respuestas, cada `AVISO` del script y el link para probarlo: `npm run dev` y `?n=NÚMERO&reset` (el número es el lugar de la fecha en el calendario) (`reset` borra el progreso guardado).

## Desafíos con datos del usuario

Cada uno se pasa como JSON en `--challenge`. El script lo valida y falla con un mensaje si algo no cuadra.

| `type` | Datos | Ejemplo |
|---|---|---|
| `trivia` | `question` (admite Markdown en línea), `options` (2 o más), `answer` (posición en `options`, desde 0), `note` opcional | `{"type":"trivia","question":"La canción surgió de...","options":["a","b"],"answer":1,"note":"..."}` |
| `singer` | `options` (nombres) y `answer` (uno de ellos): quién canta | `{"type":"singer","answer":"Gustavo Cerati","options":["Gustavo Cerati","Zeta Bosio"]}` |
| `bpm` | `answer` en BPM, entre 40 y 220 (el rango del slider); `margin` opcional (BPM de diferencia a los que ya no suma, 30 por defecto) | `{"type":"bpm","answer":128}` |
| `verse` | `before`, `answer` (una sola palabra), `after`; alguno de los extremos puede ser `""` | `{"type":"verse","before":"Sueles dejarme","answer":"solo","after":"en la oscuridad"}` |
| `lyrics` | `verses`, 3 o más (conviene 5 o 6), en orden correcto; lo que va en `[corchetes]` se ve borroso | `{"type":"lyrics","verses":["Uno","Tus ropas [caen lentamente]","Tres"]}` |
| `sameScale` | `options` y `answer`: IDs de canción de iTunes (`search` los muestra); `answer` dentro de `options` y sin la canción del puzzle, que va de referencia | `{"type":"sameScale","options":[101,102,103],"answer":[101,103]}` |
| `key` | `tonic` (`La`, `Sib`, `Fa#`) y `mode` (`major` o `minor`); el relativo también vale | `{"type":"key","tonic":"La","mode":"minor"}` |
| `firstSong` | opcional `songs` (2 canciones); sin eso se sortean del catálogo | `{"type":"firstSong"}` |

Sobre los datos:
- **No inventarlos.** BPM, tonalidad y trivia los aporta el usuario; si no los tiene, dejar que se sorteen otros. Los de `sameScale` los puede aportar el usuario o salir de fuentes, como se explica abajo.
- **Letras:** pedir pocos versos y no copiarlos de memoria; los versos los escribe el usuario.
- Los IDs de `sameScale` se buscan con `search`; ninguno puede ser la canción del puzzle.

## sameScale por cuenta propia

Si quedan lugares libres, se puede armar un `sameScale` y pasarlo con `--challenge`; el resto lo sortea el script. Solo si:

- la tonalidad de la canción del puzzle está **confirmada**: se buscó en la web (la memoria no alcanza) y las fuentes coinciden, con al menos dos;
- **cada** canción de `options`, correcta o no, es de la misma banda y tiene la tonalidad confirmada igual (una opción "incorrecta" sin confirmar puede ser correcta);
- el relativo cuenta como la misma escala (Do mayor = La menor);
- quedan al menos una correcta y una incorrecta.

Una canción con fuentes que no coinciden o con cambio de tonalidad se descarta. Si no alcanza, no usar `sameScale` y dejar que se sortee otro, sin preguntarle los datos al usuario.

Al informar, listar la tonalidad de cada canción y sus fuentes.

## Cosas a saber

| Situación | Qué hacer |
|---|---|
| El usuario quiere otro sorteo | Borrar el puzzle recién agregado de `public/puzzles.json` y su fecha de `public/schedule.json`, y repetir el paso 3 (`--dry-run` muestra sin escribir) |
| AVISO de año de iTunes | Confirmar el año original con el usuario y volver a agregar con `--year` |
| La canción solo aparece como `otro` | Advertir que puede ser un compilado o un vivo: disco y año serían los de esa edición |
| Banda fuera de `catalog.json` | El puzzle funciona; para el autocompletado hay que sumarla en `tools/catalogo.py` |

La app muestra el puzzle que `public/schedule.json` asigna a la fecha de hoy. Para verlo publicado hay que commitear y pushear, solo si el usuario lo pide.

Pruebas del script: `python3 -B -m unittest discover .claude/skills/armar-puzzle`
