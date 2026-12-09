#!/usr/bin/env python3
"""Imprime la URL de la vista previa de una canción de iTunes.

Uso: python3 tools/preview.py <trackId>
"""
import json
import sys
from urllib.request import urlopen


def main():
    if len(sys.argv) != 2 or not sys.argv[1].isdigit():
        sys.exit("Uso: python3 tools/preview.py <trackId>")
    track_id = sys.argv[1]
    # country=AR: la misma tienda que usa el juego
    with urlopen(f"https://itunes.apple.com/lookup?id={track_id}&country=AR", timeout=10) as response:
        results = json.load(response)["results"]
    if not results or not results[0].get("previewUrl"):
        sys.exit(f"iTunes no tiene preview para {track_id}")
    print(results[0]["previewUrl"])


if __name__ == "__main__":
    main()
