#!/usr/bin/env python3
"""Busca canciones en iTunes y agrega puzzles a public/puzzles.json.

  python3 puzzle.py search "soda stereo persiana americana"
  python3 puzzle.py add TRACK_ID --clip 22-23 --clip 22-25 --clip 22-28 --clip 15-30 \
      --hint "..." --hint "..." --hint "..." [--date AAAA-MM-DD] [--dry-run]
"""
import argparse, json, random, re, sys, unicodedata, urllib.parse, urllib.request
from datetime import date, timedelta
from pathlib import Path

ROOT = Path(__file__).resolve().parents[3]
PUZZLES = ROOT / "public" / "puzzles.json"
CATALOG = ROOT / "public" / "catalog.json"
SCHEDULE = ROOT / "public" / "schedule.json"
PREVIEW_SECONDS = 30
CLIPS = 4  # el inicial y los tres que se pueden pedir
NOT_STUDIO = re.compile(r"\bbest of\b|soundtrack|music from|banda sonora|karaoke|tribute|en vivo|\blive\b|unplugged|grandes [eé]xitos|\bhits\b|antolog|colecci|esencial|cumbres|remix|- single|- ep", re.I)


def clean(title):
    return re.sub(r"\s*[(\[].*?[)\]]", "", title).strip() or title


def key(text):
    plain = unicodedata.normalize("NFKD", clean(text)).encode("ascii", "ignore").decode()
    return re.sub(r"[^a-z0-9]", "", plain.lower())


def kebab(text):
    plain = unicodedata.normalize("NFKD", text).encode("ascii", "ignore").decode()
    return re.sub(r"[^a-z0-9]+", "-", plain.lower()).strip("-")


def itunes(path, **params):
    url = f"https://itunes.apple.com/{path}?{urllib.parse.urlencode({**params, 'country': 'AR'})}"
    with urllib.request.urlopen(url, timeout=30) as response:
        return json.load(response)["results"]


def studio_like(results, artist_name):
    """De los discos que devuelve iTunes, los propios que parecen de estudio, uno por título."""
    albums = [r for r in results if r.get("wrapperType") == "collection" and r.get("trackCount", 0) >= 6
              and key(r["artistName"]) == key(artist_name) and not NOT_STUDIO.search(r["collectionName"])]
    editions = {}
    # entre ediciones del mismo disco queda la primera y más corta: la original
    for r in sorted(albums, key=lambda r: (r["releaseDate"], r["trackCount"])):
        editions.setdefault(key(r["collectionName"]), r)
    return [{"itunesId": r["collectionId"], "title": clean(r["collectionName"]), "year": int(r["releaseDate"][:4])}
            for r in editions.values()]


def itunes_albums(artist_id, artist_name):
    """Para bandas fuera del catálogo: no hay lista curada, se filtra lo que devuelve iTunes."""
    return studio_like(itunes("lookup", id=artist_id, entity="album", limit=200), artist_name)


def build(track, catalog, existing, clips, hints, rng=random, fetch_albums=itunes_albums, year=None):
    """Devuelve (puzzle, avisos). Lanza ValueError si los datos no sirven."""
    if len(clips) != CLIPS:
        raise ValueError(f"hacen falta exactamente {CLIPS} clips")
    for start, end in clips:
        if not 0 <= start < end <= PREVIEW_SECONDS:
            raise ValueError(f"clip inválido: {start}-{end}; el preview dura {PREVIEW_SECONDS} s")
    if len(hints) != 3:
        raise ValueError("hacen falta exactamente 3 hints")
    if not track.get("previewUrl"):
        raise ValueError("ese tema no tiene preview en iTunes")
    if any(p["source"].get("itunesId") == track["trackId"] for p in existing):
        raise ValueError("esa canción ya está en puzzles.json")

    warnings = []
    song = clean(track["trackName"])
    artist = next((a for a in catalog if a["itunesArtistId"] == track["artistId"] or key(a["band"]) == key(track["artistName"])), None)
    band = artist["band"] if artist else track["artistName"]
    albums = artist["albums"] if artist else fetch_albums(track["artistId"], track["artistName"])
    album = next((a for a in albums if a["itunesId"] == track["collectionId"]), None)
    studio = artist is not None and album is not None

    if not artist:
        warnings.append(f"{band} no está en catalog.json: los discos salen de iTunes, revisar que sean de estudio; el autocompletado no la sugiere")
    elif not album:
        warnings.append(f"'{track['collectionName']}' no es un disco de estudio del catálogo")
    elif not any(key(s) == key(song) for a in albums for s in a.get("songs", [])):
        warnings.append(f"'{song}' no figura en catalog.json: el autocompletado no la sugiere")

    release = year or (album["year"] if album else int(track["releaseDate"][:4]))
    if not (studio or year):
        warnings.append(f"año {release} tomado de iTunes: puede ser el de una reedición, verificar")
    album_id = track["collectionId"]
    others = [a for a in albums if a["itunesId"] != album_id and key(a["title"]) != key(track["collectionName"])]

    options = {
        "year": lambda: {"type": "year", "answer": release},
        "anotherSong": lambda: {"type": "anotherSong", "answers": []},
    }
    if track.get("discCount", 1) == 1:
        options["trackNumber"] = lambda: {"type": "trackNumber", "answer": track["trackNumber"]}
    if len(others) >= 2:
        def disc():
            ids = [album_id] + [a["itunesId"] for a in rng.sample(others, min(5, len(others)))]
            return {"type": "disc", "answer": album_id, "options": sorted(ids)}
        options["disc"] = disc
    # ordenar necesita años distintos, o habría más de una respuesta válida
    by_year = {a["year"]: a["itunesId"] for a in others if a["year"] != release}
    if len(by_year) >= 2:
        def arrange():
            chosen = rng.sample(sorted(by_year), min(3, len(by_year)))
            pairs = sorted([(release, album_id)] + [(y, by_year[y]) for y in chosen])
            return {"type": "arrange", "answer": [i for _, i in pairs]}
        options["arrange"] = arrange
    if len(options) < 3:
        raise ValueError("no hay datos para armar 3 desafíos")

    kinds = rng.sample(sorted(options), 3)
    kinds.sort(key=lambda kind: kind != "disc")  # disco primero: los otros muestran la tapa
    whole = lambda n: int(n) if n == int(n) else n
    return {
        "id": f"{kebab(song)}-{kebab(band).replace('-', '')}",
        "source": {"type": "itunes", "itunesId": track["trackId"]},
        "clips": [{"start": whole(start), "end": whole(end)} for start, end in clips],
        "band": band,
        "song": song,
        "hints": hints,
        "puzzles": [options[kind]() for kind in kinds],
    }, warnings


def number_of(plan, day, puzzle_id):
    """Número que tendrá en el juego: su lugar en el calendario (el primero si se repite)."""
    full = {**plan, day: puzzle_id}
    order = []
    for date in sorted(full):
        if full[date] not in order:
            order.append(full[date])
    return order.index(puzzle_id) + 1


def render(puzzle):
    """Mismo estilo que el archivo escrito a mano: un campo por línea y un desafío por línea."""
    line = lambda v: json.dumps(v, ensure_ascii=False)
    spaced = lambda v: re.sub(r"^\{(.*)\}$", r"{ \1 }", line(v))
    inline = lambda v: spaced(v) if isinstance(v, dict) else "[" + ", ".join(map(spaced, v)) + "]" if k_is_clips(v) else line(v)
    k_is_clips = lambda v: isinstance(v, list) and bool(v) and isinstance(v[0], dict)
    fields = [f'    "{k}": {inline(v)}' for k, v in puzzle.items() if k != "puzzles"]
    challenges = ",\n".join(f"      {spaced(c)}" for c in puzzle["puzzles"])
    fields.append(f'    "puzzles": [\n{challenges}\n    ]')
    return "  {\n" + ",\n".join(fields) + "\n  }"


def append(path, puzzle):
    text = path.read_text(encoding="utf-8").rstrip()
    if not text.endswith("]"):
        raise ValueError(f"{path} no termina en una lista")
    body = text[:-1].rstrip()
    result = f"{body}{'' if body.endswith('[') else ','}\n{render(puzzle)}\n]\n"
    json.loads(result)  # no escribir algo que la app no pueda leer
    path.write_text(result, encoding="utf-8")


def next_free(plan, today):
    day = today
    while day.isoformat() in plan:
        day += timedelta(days=1)
    return day.isoformat()


def schedule(path, day, puzzle_id):
    if date.fromisoformat(day).isoformat() != day:
        raise ValueError(f"fecha inválida: {day} (usar AAAA-MM-DD)")
    plan = json.loads(path.read_text(encoding="utf-8"))
    if day in plan:
        raise ValueError(f"el {day} ya tiene el puzzle {plan[day]}")
    plan[day] = puzzle_id
    path.write_text(json.dumps(dict(sorted(plan.items())), ensure_ascii=False, indent=2) + "\n", encoding="utf-8")


def clip_range(text):
    try:
        start, end = (float(part) for part in text.split("-"))
    except ValueError:
        raise argparse.ArgumentTypeError(f"clip mal escrito: {text} (usar inicio-fin, por ejemplo 22-23.5)")
    return start, end


def search(query):
    catalog = json.loads(CATALOG.read_text(encoding="utf-8"))
    studio = {a["itunesId"]: a["year"] for artist in catalog for a in artist["albums"]}
    results = [r for r in itunes("search", term=query, media="music", entity="song", limit=25) if r.get("previewUrl")]
    results.sort(key=lambda r: r["collectionId"] not in studio)
    if not results:
        sys.exit("sin resultados")
    for r in results[:8]:
        mark = f"ESTUDIO {studio[r['collectionId']]}" if r["collectionId"] in studio else f"otro {r['releaseDate'][:4]}"
        print(f"{r['trackId']} | {r['artistName']} - {r['trackName']} | {r['collectionName']} | {mark} | tema {r.get('trackNumber')}")
        print(f"    {r['previewUrl']}")


def main():
    parser = argparse.ArgumentParser(description=__doc__, formatter_class=argparse.RawDescriptionHelpFormatter)
    sub = parser.add_subparsers(dest="command", required=True)
    sub.add_parser("search").add_argument("query")
    add = sub.add_parser("add")
    add.add_argument("track_id", type=int)
    add.add_argument("--clip", type=clip_range, action="append", default=[], dest="clips", help="inicio-fin; repetir 4 veces")
    add.add_argument("--hint", action="append", default=[], dest="hints")
    add.add_argument("--year", type=int, help="año original del disco, si iTunes da el de una reedición")
    add.add_argument("--date", help="día en que se juega (AAAA-MM-DD); por defecto, el primero libre desde hoy")
    add.add_argument("--file", type=Path, default=PUZZLES)
    add.add_argument("--schedule", type=Path, default=SCHEDULE)
    add.add_argument("--dry-run", action="store_true")
    args = parser.parse_args()
    if args.command == "search":
        return search(args.query)
    track = next((r for r in itunes("lookup", id=args.track_id) if r.get("wrapperType") == "track"), None)
    if not track:
        sys.exit(f"iTunes no tiene el tema {args.track_id}")
    try:
        puzzle, warnings = build(track, json.loads(CATALOG.read_text(encoding="utf-8")),
                                 json.loads(args.file.read_text(encoding="utf-8")),
                                 clips=args.clips, hints=args.hints, year=args.year)
        plan = json.loads(args.schedule.read_text(encoding="utf-8"))
        day = args.date or next_free(plan, date.today())
        if date.fromisoformat(day).isoformat() != day or day in plan:
            raise ValueError(f"la fecha {day} es inválida o ya está ocupada")
        if not args.dry_run:
            append(args.file, puzzle)
            schedule(args.schedule, day, puzzle["id"])
    except ValueError as error:
        sys.exit(f"error: {error}")
    print(render(puzzle))
    for warning in warnings:
        print(f"AVISO: {warning}")
    print(f"(simulación: no se escribió; quedaría como #{number_of(plan, day, puzzle['id'])}, para el {day})" if args.dry_run else f"agregado como #{number_of(plan, day, puzzle['id'])}, programado para el {day}")


if __name__ == "__main__":
    main()
