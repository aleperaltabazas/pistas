"""Pruebas del importador de playlists (sin red)."""

import json
import sys
import tempfile
import unittest
from pathlib import Path

sys.path.insert(0, str(Path(__file__).resolve().parent))

import catalogo  # noqa: E402
import importar_csv as imp  # noqa: E402


def tema(artista="Banda", nombre="Tema", disco="Disco", fecha="1990-01-01", generos="rock", isrc="GBAAA0000001"):
    return imp.Tema(tuple(artista.split(";")), nombre, disco, fecha, generos, isrc)


def coleccion(i, titulo, anio, temas=10, artista=1, **extra):
    return {"wrapperType": "collection", "collectionId": i, "collectionName": titulo,
            "releaseDate": f"{anio}-01-01T00:00:00Z", "trackCount": temas, "artistId": artista,
            "artistName": "Banda", **extra}


def cancion(disco, numero, nombre):
    return {"wrapperType": "track", "kind": "song", "collectionId": disco, "discNumber": 1,
            "trackNumber": numero, "trackName": nombre}


class ITunesFalso:
    def __init__(self, artistas, colecciones, canciones):
        self.artistas, self.colecciones, self.canciones = artistas, colecciones, canciones

    def buscar(self, termino, entidad):
        return self.artistas if entidad == "musicArtist" else []

    def lookup(self, ids, entidad="song"):
        if entidad == "album":
            return [c for c in self.colecciones if c["artistId"] in ids]
        return ([c for c in self.colecciones if c["collectionId"] in ids]
                + [t for t in self.canciones if t["collectionId"] in ids])


class Parseo(unittest.TestCase):
    def test_lee_solo_las_columnas_necesarias(self):
        with tempfile.TemporaryDirectory() as d:
            ruta = Path(d) / "p.csv"
            ruta.write_text('﻿Track Name,Album Name,Artist Name(s),Release Date,Added By,Genres,ISRC\n'
                            '"Uno, dos",Disco,A;B,1990-05-01,alguien,"rock,pop",GB1\n'
                            ',Vacío,A,1990,alguien,,\n', encoding="utf-8")
            temas = imp.leer_csv(ruta)
        self.assertEqual(temas, [imp.Tema(("A", "B"), "Uno, dos", "Disco", "1990-05-01", "rock,pop", "GB1")])
        self.assertNotIn("alguien", repr(temas))

    def test_avisa_si_faltan_columnas(self):
        with tempfile.TemporaryDirectory() as d:
            ruta = Path(d) / "p.csv"
            ruta.write_text("a,b\n1,2\n", encoding="utf-8")
            with self.assertRaises(SystemExit):
                imp.leer_csv(ruta)

    def test_limpia_sufijos_de_reedicion(self):
        self.assertEqual(imp.limpiar_disco("Fragile (Deluxe Edition)"), "Fragile")
        self.assertEqual(imp.limpiar_disco("Brothers In Arms (Remastered 1996)"), "Brothers In Arms")
        self.assertEqual(imp.limpiar_disco("Hotel California - 2013 Remaster"), "Hotel California")
        self.assertEqual(imp.limpiar_disco("(What's the Story) Morning Glory?"), "(What's the Story) Morning Glory?")

    def test_clave_de_tema(self):
        self.assertEqual(imp.clave_tema("Té Para 3 - Remasterizado 2007"), imp.clave_tema("Te para 3"))
        self.assertEqual(imp.clave_tema("Smooth (feat. Rob Thomas)"), "smooth")
        self.assertEqual(imp.clave_tema("Calling Elvis - Live Version"), "callingelvis")
        self.assertEqual(imp.clave_tema("Dusk - Remastered 2008"), "dusk")

    def test_artista_sin_tildes_ni_mayusculas(self):
        self.assertEqual(imp.clave_artista("Fito Páez"), imp.clave_artista("FITO PAEZ"))
        self.assertEqual(imp.clave_artista("The Police"), imp.clave_artista("Police"))
        self.assertNotEqual(imp.clave_artista("Queen"), imp.clave_artista("Queen Tribute Band"))


class Filtrado(unittest.TestCase):
    def motivo(self, ajustes=None, **campos):
        return imp.motivo_exclusion(tema(**campos), ajustes or {})

    def test_incluye_ingles_y_espanol(self):
        self.assertIsNone(self.motivo())
        self.assertIsNone(self.motivo(generos="cumbia,cuarteto"))

    def test_japones(self):
        for campos in ({"generos": "j-rock,anime"}, {"nombre": "花火", "generos": ""},
                       {"isrc": "JPU900000001", "generos": ""}):
            self.assertEqual(self.motivo(**campos), "japonés / J-rock / anime")

    def test_videojuegos_y_bandas_sonoras(self):
        self.assertEqual(self.motivo(generos="japanese vgm,soundtrack"), "videojuegos")
        self.assertEqual(self.motivo(nombre='Surf (From "Pokemon")', generos=""), "videojuegos")
        self.assertEqual(self.motivo(disco="Juego (Original Game Soundtrack)"), "videojuegos")
        self.assertEqual(self.motivo(disco="Película (Original Soundtrack)"), "banda sonora")

    def test_otro_idioma_e_instrumental(self):
        self.assertEqual(self.motivo(generos="laïko,entehno"), "otro idioma")
        self.assertEqual(self.motivo(generos="jazz,cool jazz"), "instrumental")

    def test_ajustes_por_artista_y_tema(self):
        ajustes = {"excluir_artistas": {"Otro": "videojuegos"}, "excluir_temas": {"Banda|Solo": "instrumental"}}
        self.assertEqual(self.motivo(ajustes, artista="Banda;Otro"), "videojuegos")
        self.assertEqual(self.motivo(ajustes, nombre="Solo - Remastered 2001"), "instrumental")
        self.assertIsNone(self.motivo(ajustes))

    def test_discos_que_no_son_de_estudio(self):
        for titulo in ("Greatest Hits", "En Vivo", "Alchemy: Live", "Antología", "Tema - Single", "X - EP"):
            self.assertFalse(imp.es_estudio(titulo), titulo)
        for titulo in ("The Best Damn Thing", "Alive and Well", "Oktubre"):
            self.assertTrue(imp.es_estudio(titulo), titulo)

    def test_cubierto_por_el_catalogo(self):
        indice = {"banda": [{"title": "Disco", "songs": ["Tema"]}]}
        self.assertTrue(imp.cubierto(tema(disco="Grandes Éxitos"), indice))
        self.assertTrue(imp.cubierto(tema(nombre="Otro", disco="Disco (Remastered)"), indice))
        self.assertFalse(imp.cubierto(tema(nombre="Otro", disco="Segundo"), indice))
        self.assertFalse(imp.cubierto(tema(artista="Homónima"), indice))


class Eleccion(unittest.TestCase):
    def test_agrupa_ediciones_y_prefiere_la_estandar(self):
        grupos = imp.agrupar_discos([
            coleccion(1, "Disco (Deluxe Edition)", 1980, 20), coleccion(2, "Disco", 2005, 10),
            coleccion(3, "Greatest Hits", 1990), coleccion(4, "Tributo", 1991),
            coleccion(5, "Ajeno", 1970, artista=9)], {1})
        self.assertEqual([g.titulo for g in grupos], ["Disco"])
        self.assertEqual([c["collectionId"] for c in grupos[0].ediciones], [2, 1])
        self.assertTrue(grupos[0].fecha.startswith("1980"))

    def test_prefiere_el_disco_del_csv_y_si_no_el_mas_antiguo(self):
        grupos = imp.agrupar_discos([coleccion(1, "Viejo", 1970), coleccion(2, "Nuevo", 1980)], {1})
        canciones = {"viejo": {"tema"}, "nuevo": {"tema"}}
        self.assertEqual(imp.elegir_disco(tema(disco="Nuevo (Remastered)"), grupos, canciones).titulo, "Nuevo")
        self.assertEqual(imp.elegir_disco(tema(disco="En Vivo"), grupos, canciones).titulo, "Viejo")
        self.assertIsNone(imp.elegir_disco(tema(nombre="Inexistente"), grupos, canciones))

    def test_detecta_recopilatorios_sin_nombre_que_los_delate(self):
        grupos = imp.agrupar_discos([coleccion(1, "Original", 1970), coleccion(2, "Zig-Zag", 1999)], {1})
        canciones = {"original": {"a", "b", "c", "d"}, "zigzag": {"a", "b", "c", "x"}}
        self.assertTrue(imp.parece_recopilacion(grupos[1], grupos, canciones))
        self.assertFalse(imp.parece_recopilacion(grupos[0], grupos, canciones))

    def test_artista_fijado_a_mano(self):
        entradas, _, _ = self.resolver([tema(artista="Banda")], artistas=[], ajustes={"artistas": {"Banda": [1]}})
        self.assertEqual(entradas[0]["itunesArtistId"], 1)

    def test_disco_fijado_por_disco_o_por_tema(self):
        ajustes = {"fijar": {"Banda|Disco": 1, "Banda|Disco|Otro": 2}}
        self.assertEqual(imp.fijado(tema(disco="Disco (Remastered)"), ajustes), 1)
        self.assertEqual(imp.fijado(tema(nombre="Otro"), ajustes), 2)
        self.assertIsNone(imp.fijado(tema(disco="Ajeno"), ajustes))

    def test_anio(self):
        grupo = imp.Grupo("disco", "Disco", "2004-01-01", [])
        self.assertEqual(imp.anio_disco(grupo, [tema(fecha="1986-02-01")]), 1986)
        self.assertEqual(imp.anio_disco(grupo, [tema(disco="Antología", fecha="1986")]), 2004)

    def resolver(self, temas, artistas=None, ajustes=None):
        api = ITunesFalso(
            artistas or [{"artistId": 1, "artistName": "Banda"}, {"artistId": 7, "artistName": "Banda Karaoke"}],
            [coleccion(10, "Disco (Remastered)", 2010, 4), coleccion(11, "En Vivo", 1985, 4),
             coleccion(70, "Disco", 1980, 4, artista=7)],
            [cancion(i, n, t) for i in (10, 11, 70) for n, t in enumerate(("Tema", "B", "C", "D"), 1)])
        return imp.resolver_artista(api, temas, None, ajustes or {})

    def test_del_vivo_va_al_de_estudio(self):
        entradas, resueltos, faltan = self.resolver([tema(nombre="Tema - Live", disco="En Vivo", fecha="1985")])
        self.assertEqual(entradas, [{"band": "Banda", "itunesArtistId": 1,
                                     "albums": [{"itunesId": 10, "title": "Disco", "year": 2010}]}])
        self.assertEqual((len(resueltos), faltan), (1, []))

    def test_homonimos_quedan_como_dudosos(self):
        artistas = [{"artistId": 1, "artistName": "Banda"}, {"artistId": 7, "artistName": "BANDA"}]
        api_temas = [tema(disco="Disco")]
        api = ITunesFalso(artistas, [coleccion(10, "Disco", 1980, 4), coleccion(70, "Otro", 1990, 4, artista=7)],
                          [cancion(10, n, t) for n, t in enumerate(("Tema", "B", "C", "D"), 1)]
                          + [cancion(70, n, t) for n, t in enumerate(("Aparte", "F", "G", "H"), 1)])
        entradas, _, faltan = imp.resolver_artista(api, api_temas + [tema(nombre="Aparte", disco="Otro")], None, {})
        self.assertEqual(entradas, [])
        self.assertEqual(len(faltan), 2)

    def test_artista_que_no_coincide(self):
        entradas, _, faltan = self.resolver([tema()], artistas=[{"artistId": 7, "artistName": "Banda Karaoke"}])
        self.assertEqual(entradas, [])
        self.assertEqual(faltan[0][1], "artista no encontrado en iTunes")

    def test_disco_incompleto_no_se_agrega(self):
        api = ITunesFalso([{"artistId": 1, "artistName": "Banda"}], [coleccion(10, "Disco", 1980, 9)],
                          [cancion(10, 1, "Tema")])
        entradas, _, faltan = imp.resolver_artista(api, [tema()], None, {})
        self.assertEqual((entradas, len(faltan)), ([], 1))


class Seleccion(unittest.TestCase):
    def entrada(self, banda, *discos, artista=1):
        return {"band": banda, "itunesArtistId": artista,
                "albums": [{"itunesId": i, "title": t, "year": a} for i, t, a in discos]}

    def test_fusionar_suma_sin_borrar_ni_repetir(self):
        anterior = [self.entrada("Zeta", (1, "Uno", 1990))]
        nuevos = [self.entrada("Zeta", (1, "Uno", 1990), (2, "Cero", 1980), (3, "UNO", 1991)),
                  self.entrada("Árbol", (4, "Disco", 2000)),
                  self.entrada("Manual", (5, "Ya Está", 2000), (6, "Falta", 2001))]
        salida = imp.fusionar(anterior, nuevos, {"Manual": (1, [(5, "Ya Está", 2000)])}, {})
        self.assertEqual([(b["band"], [d["itunesId"] for d in b["albums"]]) for b in salida],
                         [("Árbol", [4]), ("Manual", [6]), ("Zeta", [2, 1])])
        self.assertEqual(json.loads(imp.formatear(salida)), salida)

    def test_ajustes_sobre_la_seleccion(self):
        salida = imp.fusionar([self.entrada("Zeta", (1, "Uno", 2004), (2, "Dos", 1990))], [], {},
                              {"anios": {"1": 1984}, "recortes": {"1": 8}, "descartar_discos": [2]})
        self.assertEqual(salida[0]["albums"], [{"itunesId": 1, "title": "Uno", "year": 1984, "tracks": 8}])
        renombrada = imp.fusionar([self.entrada("ZETA", (3, "Tres", 2000))], [], {}, {"nombres": {"ZETA": "Zeta"}})
        self.assertEqual(renombrada[0]["band"], "Zeta")

    def test_catalogo_combina_manual_e_importado(self):
        manual = {"Fito Páez": (1, [(5, "Giros", 1985)])}
        importados = [self.entrada("Fito Paez", (5, "Giros", 1985), (6, "Euforia", 1996)),
                      self.entrada("AAA", (7, "X", 2000), artista=9)]
        importados[0]["albums"][1]["tracks"] = 3
        salida = catalogo.combinar(manual, importados)
        self.assertEqual([b[0] for b in salida], ["AAA", "Fito Páez"])
        self.assertEqual(salida[1][2:4], ([(5, "Giros", 1985)], [(6, "Euforia", 1996)]))
        self.assertEqual(salida[1][5], {6: 3})


if __name__ == "__main__":
    unittest.main()
