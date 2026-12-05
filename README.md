# Pistas

- `npm run dev`: servidor local
- `npm test`: pruebas
- `npm run build`: genera `dist/`

Los puzzles están en `public/puzzles.json`. Qué se juega cada día lo define `public/schedule.json`; `?n=1` pide uno puntual.
`source` indica de dónde sale el audio y `clips` marca inicio y fin de cada tramo, en segundos.

Deploy: push a `main` con Settings → Pages → Source en "GitHub Actions".
