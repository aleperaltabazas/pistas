import json, random, tempfile, unittest
from datetime import date
from pathlib import Path
import puzzle

STUDIO = [{"itunesId": 100 + i, "title": f"Disco {i}", "year": 1980 + i, "songs": ["Uno", "Dos"]} for i in range(8)]
CATALOG = [{"band": "La Banda", "itunesArtistId": 1, "albums": STUDIO}]
TRACK = {"wrapperType": "track", "trackId": 7, "artistId": 1, "artistName": "La Banda", "trackName": "Tema (Remasterizado)",
         "collectionId": 103, "collectionName": "Disco 3 (Remastered)", "trackNumber": 5, "trackCount": 10, "discCount": 1,
         "releaseDate": "2007-01-01T00:00:00Z", "previewUrl": "https://preview"}


def build(track=TRACK, catalog=CATALOG, existing=(), seed=0, **kw):
    args = {"clips": [(2.0, 3.0), (2.0, 7.0), (0.0, 10.5), (12.0, 30.0)], "hints": ["a", "b", "c"], **kw}
    return puzzle.build(track, catalog, list(existing), rng=random.Random(seed), fetch_albums=lambda *_: [], **args)


class Build(unittest.TestCase):
    def test_estructura_basica(self):
        p, _ = build(existing=[{"source": {"type": "itunes", "itunesId": 1}}])
        self.assertNotIn("number", p)
        self.assertEqual((p["band"], p["song"], p["id"]), ("La Banda", "Tema", "tema-labanda"))
        self.assertEqual(p["source"], {"type": "itunes", "itunesId": 7})
        self.assertEqual(p["clips"], [{"start": 2, "end": 3}, {"start": 2, "end": 7}, {"start": 0, "end": 10.5}, {"start": 12, "end": 30}])

    def test_tres_desafios_distintos_con_disco_primero(self):
        vistos = set()
        for seed in range(80):
            tipos = [c["type"] for c in build(seed=seed)[0]["puzzles"]]
            self.assertEqual(len(set(tipos)), 3)
            if "disc" in tipos:
                self.assertEqual(tipos[0], "disc")
            vistos.update(tipos)
        self.assertEqual(vistos, {"disc", "year", "trackNumber", "arrange", "anotherSong"})  # sin años propios no hay firstSong

    def test_respuestas(self):
        todos = {}
        for seed in range(80):
            todos.update({c["type"]: c for c in build(seed=seed)[0]["puzzles"]})
        self.assertEqual(todos["year"]["answer"], 1983)  # el del catálogo, no el de la reedición
        self.assertEqual(todos["trackNumber"]["answer"], 5)
        self.assertEqual(todos["disc"]["answer"], 103)
        self.assertEqual(len(set(todos["disc"]["options"])), 6)
        self.assertIn(103, todos["disc"]["options"])
        orden = todos["arrange"]["answer"]
        self.assertEqual(len(orden), 4)
        self.assertIn(103, orden)
        self.assertEqual(orden, sorted(orden))
        self.assertEqual(todos["anotherSong"]["answers"], [])

    def test_con_pocos_discos_no_sortea_los_que_no_se_pueden(self):
        catalog = [{**CATALOG[0], "albums": STUDIO[3:5]}]
        for seed in range(20):
            tipos = {c["type"] for c in build(catalog=catalog, seed=seed)[0]["puzzles"]}
            self.assertEqual(tipos, {"year", "trackNumber", "anotherSong"})

    def test_disco_que_no_es_de_estudio_avisa(self):
        _, avisos = build(track={**TRACK, "collectionId": 999})
        self.assertTrue(any("estudio" in a for a in avisos))
        self.assertTrue(any("año" in a.lower() for a in avisos))

    def test_rechaza_clip_imposible_hints_y_repetidos(self):
        ok = [(0, 1)] * 3
        for kw in ({"clips": ok + [(5, 5)]}, {"clips": ok + [(0, 31)]}, {"clips": ok}, {"hints": ["a"]}):
            with self.assertRaises(ValueError):
                build(**kw)
        with self.assertRaises(ValueError):
            build(existing=[{"source": {"type": "itunes", "itunesId": 7}}])


class Schedule(unittest.TestCase):
    def test_toma_el_primer_dia_libre_desde_hoy(self):
        plan = {"2026-12-04": "a", "2026-12-05": "b", "2026-12-07": "c"}
        self.assertEqual(puzzle.next_free(plan, date(2026, 12, 5)), "2026-12-06")
        self.assertEqual(puzzle.next_free({}, date(2026, 12, 31)), "2026-12-31")

    def test_programa_ordenado_y_no_pisa_una_fecha_ocupada(self):
        with tempfile.TemporaryDirectory() as d:
            f = Path(d, "schedule.json")
            f.write_text('{"2026-12-07": "c"}\n', encoding="utf-8")
            puzzle.schedule(f, "2026-12-05", "n")
            self.assertEqual(list(json.loads(f.read_text()).items()), [("2026-12-05", "n"), ("2026-12-07", "c")])
            with self.assertRaises(ValueError):
                puzzle.schedule(f, "2026-12-07", "otro")
            with self.assertRaises(ValueError):
                puzzle.schedule(f, "7/12/2026", "otro")


class DiscosDeItunes(unittest.TestCase):
    def test_solo_discos_propios_sin_bandas_de_sonido_ni_ediciones_repetidas(self):
        def album(i, name, date, tracks, artist="Ella"):
            return {"wrapperType": "collection", "collectionId": i, "collectionName": name, "releaseDate": date, "trackCount": tracks, "artistName": artist}

        results = [
            {"wrapperType": "artist"},
            album(1, "SOUR", "2021-05-21", 11),
            album(2, "GUTS (spilled)", "2023-09-08", 20),
            album(3, "GUTS", "2023-09-08", 12),
            album(4, "La Peli (Music From the Motion Picture)", "2023-11-17", 17),
            album(5, "Serie (Original Soundtrack)", "2020-01-10", 41),
            album(6, "A Dúo", "2022-01-01", 10, artist="Ella, Otro & Banda"),
            album(7, "Nuevo (with a bonus track)", "2026-06-12", 14),
            album(8, "Nuevo", "2026-06-12", 13),
            album(9, "Algo - Single", "2022-01-01", 6),
            album(10, "Best of la Serie", "2021-02-01", 12),
        ]
        discos = puzzle.studio_like(results, "Ella")
        self.assertEqual([(d["itunesId"], d["title"], d["year"]) for d in discos], [(1, "SOUR", 2021), (3, "GUTS", 2023), (8, "Nuevo", 2026)])


# canciones con año propio: así hay dos años distintos para "cuál salió primero"
YEARS = [{"band": "La Banda", "itunesArtistId": 1, "albums": [
    {"itunesId": 100 + i, "title": f"Disco {i}", "year": 1980 + i, "songs": [f"Tema {i}"]} for i in range(8)]}]


class Desafios(unittest.TestCase):
    def test_cual_salio_primero_se_sortea_si_el_catalogo_alcanza(self):
        vistos = set()
        for seed in range(80):
            vistos.update(c["type"] for c in build(catalog=YEARS, seed=seed)[0]["puzzles"])
        self.assertIn("firstSong", vistos)
        for seed in range(30):
            self.assertNotIn("firstSong", [c["type"] for c in build(seed=seed)[0]["puzzles"]])  # todas con el mismo año

    def test_cual_salio_primero_necesita_la_banda_en_el_catalogo(self):
        for seed in range(30):
            tipos = [c["type"] for c in build(catalog=[], seed=seed)[0]["puzzles"]]
            self.assertNotIn("firstSong", tipos)

    def test_los_que_trae_el_usuario_entran_y_el_resto_se_sortea(self):
        extra = [{"type": "bpm", "answer": 128}]
        for seed in range(20):
            tipos = [c["type"] for c in build(extra=extra, seed=seed)[0]["puzzles"]]
            self.assertEqual(len(tipos), 3)
            self.assertEqual(tipos.count("bpm"), 1)
            self.assertEqual(len(set(tipos)), 3)

    def test_un_tipo_que_trae_el_usuario_no_se_sortea_de_nuevo(self):
        extra = [{"type": "year", "answer": 1990, "margin": 3}]
        for seed in range(30):
            años = [c for c in build(extra=extra, seed=seed)[0]["puzzles"] if c["type"] == "year"]
            self.assertEqual(años, extra)

    def test_con_tres_propios_no_se_sortea_nada(self):
        extra = [{"type": "bpm", "answer": 90}, {"type": "key", "tonic": "Sib", "mode": "major"}, {"type": "singer", "answer": "A", "options": ["A", "B"]}]
        self.assertEqual(build(extra=extra)[0]["puzzles"], extra)

    def test_disco_va_primero_aunque_el_usuario_lo_ponga_despues(self):
        extra = [{"type": "bpm", "answer": 90}, {"type": "disc", "answer": 103, "options": [103, 100]}]
        self.assertEqual(build(extra=extra)[0]["puzzles"][0]["type"], "disc")

    def test_mas_de_tres_se_rechaza(self):
        extra = [{"type": "bpm", "answer": 90}] * 4
        with self.assertRaises(ValueError):
            build(extra=extra)

    def test_validacion_de_cada_tipo(self):
        validos = [
            {"type": "trivia", "question": "¿De dónde surgió?", "options": ["a", "b"], "answer": 1},
            {"type": "trivia", "question": "q", "options": ["a", "b"], "answer": 0, "note": "n"},
            {"type": "singer", "answer": "A", "options": ["A", "B"]},
            {"type": "firstSong"},
            {"type": "firstSong", "songs": ["Uno", "Dos"]},
            {"type": "bpm", "answer": 128},
            {"type": "bpm", "answer": 128, "margin": 10},
            {"type": "verse", "before": "Sueles dejarme", "answer": "solo", "after": "en la oscuridad"},
            {"type": "verse", "before": "", "answer": "solo", "after": "x"},
            {"type": "lyrics", "verses": ["a", "b", "c [d]"]},
            {"type": "sameScale", "options": [101, 102, 103], "answer": [101]},
            {"type": "key", "tonic": "La", "mode": "minor"},
            {"type": "key", "tonic": "Sib", "mode": "major"},
        ]
        for challenge in validos:
            self.assertEqual(puzzle.check_challenge(challenge, 7), challenge)
        invalidos = [
            {"type": "inventado"},
            {"type": "trivia", "question": "q", "options": ["a"], "answer": 0},
            {"type": "trivia", "question": "q", "options": ["a", "b"], "answer": 2},
            {"type": "trivia", "options": ["a", "b"], "answer": 0},
            {"type": "singer", "answer": "C", "options": ["A", "B"]},
            {"type": "firstSong", "songs": ["Uno"]},
            {"type": "bpm", "answer": 0},
            {"type": "bpm", "answer": 39},
            {"type": "bpm", "answer": 221},
            {"type": "bpm", "answer": "rápido"},
            {"type": "verse", "before": "x", "answer": "", "after": "y"},
            {"type": "verse", "before": "x", "answer": "dos palabras", "after": "y"},
            {"type": "lyrics", "verses": ["a", "b"]},
            {"type": "lyrics", "verses": ["a", "", "c"]},
            {"type": "sameScale", "options": [101, 102], "answer": [103]},
            {"type": "sameScale", "options": [101, 102], "answer": []},
            {"type": "sameScale", "options": [7, 102], "answer": [102]},  # la que se juega va de referencia
            {"type": "key", "tonic": "Xi", "mode": "minor"},
            {"type": "key", "tonic": "La", "mode": "dorian"},
        ]
        for challenge in invalidos:
            with self.assertRaises(ValueError, msg=str(challenge)):
                puzzle.check_challenge(challenge, 7)


class Numero(unittest.TestCase):
    def test_es_el_lugar_en_el_calendario(self):
        plan = {"2026-12-05": "a", "2026-12-07": "c"}
        self.assertEqual(puzzle.number_of(plan, "2026-12-06", "b"), 2)
        self.assertEqual(puzzle.number_of(plan, "2026-12-08", "b"), 3)
        self.assertEqual(puzzle.number_of(plan, "2026-12-01", "b"), 1)
        self.assertEqual(puzzle.number_of({}, "2026-12-01", "b"), 1)


class Write(unittest.TestCase):
    def test_agrega_al_final_sin_reformatear_lo_anterior(self):
        original = '[\n  {\n    "number": 1,\n    "x": [1, 2]\n  }\n]\n'
        with tempfile.TemporaryDirectory() as d:
            f = Path(d, "puzzles.json")
            f.write_text(original, encoding="utf-8")
            puzzle.append(f, build()[0])
            texto = f.read_text(encoding="utf-8")
            self.assertTrue(texto.startswith(original.rstrip("\n]").rstrip()))
            self.assertEqual(len(json.loads(texto)), 2)


if __name__ == "__main__":
    unittest.main()
