---
name: armar-puzzle
description: Use when the user wants to add or create a puzzle for the Pistas game from a song ("agregá un puzzle", "armá un puzzle con tal canción", "sumá esta canción").
---

# Armar un puzzle

El usuario elige la canción, los 4 clips y los hints. Los 3 desafíos los sortea el script.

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

   Si el usuario pidió una fecha, agregar `--date AAAA-MM-DD`; si no, el script usa el primer día libre desde hoy.
3. **Agregar:**
   ```bash
   python3 .claude/skills/armar-puzzle/puzzle.py add TRACK_ID --clip 22-23 --clip 22-25 --clip 22-28 --clip 15-30 \
     --hint "primero" --hint "segundo" --hint "tercero"
   ```
4. **Informar** el número del puzzle, la fecha programada, los 3 desafíos sorteados con sus respuestas, cada `AVISO` del script y el link para probarlo: `npm run dev` y `?n=NÚMERO&reset` (el número es el lugar de la fecha en el calendario) (`reset` borra el progreso guardado).

## Cosas a saber

| Situación | Qué hacer |
|---|---|
| El usuario quiere otro sorteo | Borrar el puzzle recién agregado de `public/puzzles.json` y su fecha de `public/schedule.json`, y repetir el paso 3 (`--dry-run` muestra sin escribir) |
| AVISO de año de iTunes | Confirmar el año original con el usuario y volver a agregar con `--year` |
| La canción solo aparece como `otro` | Advertir que puede ser un compilado o un vivo: disco y año serían los de esa edición |
| Banda fuera de `catalog.json` | El puzzle funciona; para el autocompletado hay que sumarla en `tools/catalogo.py` |

La app muestra el puzzle que `public/schedule.json` asigna a la fecha de hoy. Para verlo publicado hay que commitear y pushear, solo si el usuario lo pide.

Pruebas del script: `python3 -B -m unittest discover .claude/skills/armar-puzzle`
