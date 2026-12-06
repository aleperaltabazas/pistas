#!/usr/bin/env python3
"""Suma al catálogo los discos de estudio que surgen de una playlist exportada a CSV.

Uso:  python3 -I -B tools/importar_csv.py RUTA.csv [--cache DIR] [--informe ARCHIVO] [--sin-escribir]
      python3 tools/catalogo.py     # después, para regenerar public/catalog.json

Cada tema en español o inglés se busca en iTunes y se resuelve a su disco de estudio. La
selección queda en tools/discos_importados.json (artista, ID de disco, título y año), que
tools/catalogo.py lee solo: para regenerar el catálogo no hace falta el CSV. Volver a correrlo
con otro CSV suma discos sin borrar los anteriores. Las correcciones a mano van en
tools/importar_ajustes.json. El informe (qué entró, qué no y por qué) se guarda fuera del
proyecto. Del CSV solo se leen artista, tema, disco, fecha de lanzamiento, géneros e ISRC.
"""

import argparse
import csv
import json
import re
import sys
from collections import namedtuple
from pathlib import Path

AQUI = Path(__file__).resolve().parent
sys.path.insert(0, str(AQUI))  # para poder correrlo con python3 -I

import catalogo  # noqa: E402
from catalogo import sin_acentos  # noqa: E402

AJUSTES = AQUI / "importar_ajustes.json"

Tema = namedtuple("Tema", "artistas nombre disco fecha generos isrc")
Grupo = namedtuple("Grupo", "clave titulo fecha ediciones")  # ediciones de un mismo disco

COLUMNAS = ("Artist Name(s)", "Track Name", "Album Name", "Release Date", "Genres", "ISRC")

JAPONES = re.compile(r"[぀-ヿ㐀-鿿ｦ-ﾟ]")
GENERO_JAPONES = re.compile(r"j-rock|j-pop|japanese|anime|vocaloid|kayokyoku|visual kei|city pop")
GENERO_OTRO_IDIOMA = re.compile(r"laiko|entehno|k-pop|chinese|korean|french|italian|german|mpb")
GENERO_INSTRUMENTAL = re.compile(r"\bjazz\b|bebop|hard bop|classical|score|breakcore")
VIDEOJUEGO = re.compile(
    r"video ?game|\bgame\b.*soundtrack|\bvgm\b|\(from [\"“']|metal gear|devil may cry|pokemon")

EDICION = re.compile(
    r"remaster|deluxe|edition|edicion|expanded|anniversary|aniversario|version|bonus|reissue|"
    r"\bmix\b|special|collector|explicit|prospekt|stereo|\bmono\b|legacy")
NO_ESTUDIO = re.compile(
    r"\blive\b|\bvivo\b|en directo|unplugged|\bmtv\b|concert|greatest|\bhits\b|best of|exitos|"
    r"grandes|antolog|anthology|colecci|collection|essential|lo mejor|obras cumbres|recopil|"
    r"mejores|esencial|acapella|originals|soundtrack|karaoke|tribut|homenaje|remixes|\bmixes\b|\bsingles\b|b-sides|"
    r"rarities|the complete|\bbox\b|- single$|- ep$")
SUFIJO_TEMA = re.compile(
    r"\s+-\s+(?=[^-]*(?:remaster|\blive\b|en vivo|version|\bmix\b|unplugged|me veras volver|"
    r"\bedit\b|\bmono\b|\bstereo\b|including)).*$")


def leer_csv(ruta):
    with open(ruta, encoding="utf-8-sig", newline="") as f:
        lector = csv.DictReader(f)
        faltan = [c for c in COLUMNAS[:3] if c not in (lector.fieldnames or [])]
        if faltan:
            raise SystemExit(f"Al CSV le faltan las columnas: {', '.join(faltan)}")
        temas = []
        for fila in lector:
            artistas, nombre, disco, fecha, generos, isrc = ((fila.get(c) or "").strip() for c in COLUMNAS)
            artistas = tuple(a.strip() for a in artistas.split(";") if a.strip())
            if artistas and nombre:
                temas.append(Tema(artistas, nombre, disco, fecha, generos, isrc))
    return temas


def plano(texto):
    """Minúsculas, sin tildes, sin puntuación ni espacios; para comparar nombres."""
    texto = sin_acentos(texto).replace("&", " and ")
    return "".join(c for c in texto if c.isalnum())


def clave_artista(nombre):
    return re.sub(r"^the(?=.)", "", plano(re.sub(r"^\s*the\s+", "", nombre, flags=re.IGNORECASE)))


def limpiar_disco(titulo):
    """Quita los sufijos de reedición: (Remastered), (Deluxe Edition), - 2011 Remaster..."""
    def quitar(m):
        return "" if EDICION.search(sin_acentos(m.group())) else m.group()
    titulo = re.sub(r"\s*[\(\[][^()\[\]]*[\)\]]", quitar, titulo)
    titulo = re.sub(r"\s+-\s+[^-]*(?:remaster|deluxe|edition)[^-]*$", "", titulo, flags=re.IGNORECASE)
    return " ".join(titulo.split())


def clave_disco(titulo):
    return plano(limpiar_disco(titulo)) or sin_acentos(titulo).strip()


def clave_tema(nombre):
    base = sin_acentos(nombre)
    base = SUFIJO_TEMA.sub("", base)
    sin_parentesis = re.sub(r"\s*[\(\[][^()\[\]]*[\)\]]", "", base)
    return plano(sin_parentesis) or plano(base) or base.strip()


def claves_tema(nombre):
    """Formas de comparar un tema: sin paréntesis, con ellos ("(En) El Séptimo Día") y, si es un
    enganchado ("A / B"), la de su primera parte."""
    claves = [clave_tema(nombre)]
    con_parentesis = plano(SUFIJO_TEMA.sub("", sin_acentos(nombre)))
    if con_parentesis and con_parentesis not in claves:
        claves.append(con_parentesis)
    if " / " in nombre:
        claves.append(clave_tema(nombre.split(" / ")[0]))
    return claves


def es_estudio(titulo):
    return not NO_ESTUDIO.search(sin_acentos(titulo))


def motivo_exclusion(tema, ajustes):
    """None si el tema se importa; si no, el motivo por el que queda afuera."""
    for artista in tema.artistas:
        for nombre, motivo in ajustes.get("excluir_artistas", {}).items():
            if clave_artista(artista) == clave_artista(nombre):
                return motivo
    for nombre, motivo in ajustes.get("excluir_temas", {}).items():
        artista, titulo = nombre.split("|", 1)
        if clave_artista(artista) == clave_artista(tema.artistas[0]) and clave_tema(titulo) == clave_tema(tema.nombre):
            return motivo
    generos, disco = sin_acentos(tema.generos), sin_acentos(tema.disco)
    nombre = sin_acentos(tema.nombre)
    if "japanese vgm" in generos or VIDEOJUEGO.search(disco) or VIDEOJUEGO.search(nombre):
        return "videojuegos"
    if (GENERO_JAPONES.search(generos) or tema.isrc.upper().startswith("JP")
            or JAPONES.search(tema.nombre + tema.disco + "".join(tema.artistas))):
        return "japonés / J-rock / anime"
    if "soundtrack" in generos or re.search(r"soundtrack|\bost\b|original sound", disco):
        return "banda sonora"
    if GENERO_OTRO_IDIOMA.search(generos):
        return "otro idioma"
    if GENERO_INSTRUMENTAL.search(generos) or re.search(r"\binstrumental\b", nombre):
        return "instrumental"
    return None


def agrupar_discos(colecciones, artistas, descartados=()):
    """Arma un grupo por disco de estudio del artista, con las ediciones de la mejor a la peor."""
    grupos = {}
    for c in colecciones:
        if (c.get("wrapperType") != "collection" or c.get("artistId") not in artistas
                or c["collectionId"] in descartados or not es_estudio(c["collectionName"])):
            continue
        grupos.setdefault(clave_disco(c["collectionName"]), []).append(c)
    salida = []
    for clave, ediciones in grupos.items():
        # La edición estándar: sin marca de reedición, con menos temas y sin censura.
        ediciones.sort(key=lambda c: (limpiar_disco(c["collectionName"]) != c["collectionName"],
                                      c.get("trackCount", 0),
                                      c.get("collectionExplicitness") == "cleaned",
                                      c.get("releaseDate", "9"), c["collectionId"]))
        fecha = min(c.get("releaseDate", "9999") for c in ediciones)
        salida.append(Grupo(clave, limpiar_disco(ediciones[0]["collectionName"]), fecha, ediciones))
    return sorted(salida, key=lambda g: (g.fecha, g.clave))


def elegir_disco(tema, grupos, canciones):
    """El grupo al que pertenece el tema: el del disco del CSV si lo trae; si no, el más antiguo.

    `canciones` es {clave de grupo: claves de sus temas}. Devuelve None si no está en ninguno.
    """
    buscadas = claves_tema(tema.nombre)
    candidatos = [g for g in grupos if any(k in canciones.get(g.clave, ()) for k in buscadas)]
    if not candidatos:
        return None
    del_csv = clave_disco(tema.disco)
    return min(candidatos, key=lambda g: (g.clave != del_csv, g.fecha, len(canciones[g.clave])))


def parece_recopilacion(grupo, grupos, canciones):
    """Si un tercio o más de sus temas (al menos 3) ya estaba en discos anteriores del artista."""
    previos = set()
    for g in sorted(grupos, key=lambda g: (g.fecha, g.clave)):
        if g.clave == grupo.clave:
            break
        previos |= canciones.get(g.clave, set())
    propios = canciones.get(grupo.clave, set())
    repetidos = len(propios & previos)
    return repetidos >= 3 and repetidos * 3 >= len(propios)


def anio_disco(grupo, temas_del_disco):
    """El año más antiguo entre iTunes y el CSV, cuando el CSV trae ese mismo disco."""
    anios = [int(grupo.fecha[:4])]
    anios += [int(t.fecha[:4]) for t in temas_del_disco
              if clave_disco(t.disco) == grupo.clave and re.match(r"(19|20)\d\d", t.fecha)]
    return min(anios)


def cubierto(tema, catalogo_actual):
    """Si alguno de sus artistas ya tiene en el catálogo el disco o el tema."""
    for artista in tema.artistas:
        for album in catalogo_actual.get(clave_artista(artista), []):
            if es_estudio(tema.disco) and clave_disco(tema.disco) == clave_disco(album["title"]):
                return True
            canciones = {k for c in album["songs"] for k in claves_tema(c)}
            if any(k in canciones for k in claves_tema(tema.nombre)):
                return True
    return False


def indice_catalogo(bandas, ids_vigentes):
    """{artista: discos} del catálogo generado, solo con los discos que siguen seleccionados."""
    return {clave_artista(b["band"]): [a for a in b["albums"] if a["itunesId"] in ids_vigentes]
            for b in bandas}


def fusionar(anterior, nuevos, discografias, ajustes):
    """Suma `nuevos` a la selección anterior sin borrar ni repetir, y aplica los ajustes."""
    manuales = {clave_artista(b): lista for b, (_, lista, *_) in discografias.items()}
    bandas = {}
    for entrada in list(anterior) + list(nuevos):
        clave = clave_artista(entrada["band"])
        nombre = ajustes.get("nombres", {}).get(entrada["band"], entrada["band"])
        destino = bandas.setdefault(clave, {"band": nombre,
                                            "itunesArtistId": entrada["itunesArtistId"], "albums": []})
        for disco in entrada["albums"]:
            disco = dict(disco)
            i = str(disco["itunesId"])
            for campo, tabla in (("title", "titulos"), ("year", "anios"), ("tracks", "recortes")):
                if i in ajustes.get(tabla, {}):
                    disco[campo] = ajustes[tabla][i]
            ya = [(a["itunesId"], a["title"]) for a in destino["albums"]]
            ya += [(d[0], d[1]) for d in manuales.get(clave, [])]
            if disco["itunesId"] in ajustes.get("descartar_discos", []) or any(
                    disco["itunesId"] == j or clave_disco(disco["title"]) == clave_disco(t) for j, t in ya):
                continue
            destino["albums"].append(disco)
    for b in bandas.values():
        b["albums"].sort(key=lambda d: (d["year"], sin_acentos(d["title"]), d["itunesId"]))
    return sorted((b for b in bandas.values() if b["albums"]), key=lambda b: sin_acentos(b["band"]))


def formatear(seleccion):
    """JSON con un disco por línea, para que los cambios se lean bien en un diff."""
    def compacto(x):
        return json.dumps(x, ensure_ascii=False)
    bloques = []
    for b in seleccion:
        discos = ",\n".join("    " + compacto(d) for d in b["albums"])
        bloques.append(f'  {{"band": {compacto(b["band"])}, "itunesArtistId": {b["itunesArtistId"]}, '
                       f'"albums": [\n{discos}\n  ]}}')
    return "[\n" + ",\n".join(bloques) + "\n]\n"


def artistas_fijados(nombre, ajustes):
    """{artistId: nombre del CSV} si el artista está fijado a mano en los ajustes."""
    for fijo, ids in ajustes.get("artistas", {}).items():
        if clave_artista(fijo) == clave_artista(nombre):
            return {i: fijo for i in ids}
    return {}


def buscar_artista(api, temas, ajustes):
    """IDs de iTunes cuyo nombre coincide exactamente (sin tildes ni mayúsculas) con el del CSV."""
    nombre = temas[0].artistas[0]
    clave = clave_artista(nombre)
    fijos = artistas_fijados(nombre, ajustes)
    if fijos:
        return fijos
    hallados = {r["artistId"]: r["artistName"] for r in api.buscar(nombre, "musicArtist")
                if clave_artista(r.get("artistName", "")) == clave and "artistId" in r}
    if not hallados:
        for t in temas[:3]:
            for r in api.buscar(f"{nombre} {SUFIJO_TEMA.sub('', t.nombre)}", "song"):
                if clave_artista(r.get("artistName", "")) == clave:
                    hallados[r["artistId"]] = r["artistName"]
            if hallados:
                break
    return hallados


def canciones_de(api, grupos):
    """Temas de la mejor edición completa de cada grupo: {clave: (edición, [nombres])}."""
    salida, pendientes, nivel = {}, list(grupos), 0
    while pendientes:
        discos, temas = catalogo.descargar(api, [g.ediciones[nivel]["collectionId"] for g in pendientes])
        siguientes = []
        for g in pendientes:
            i = g.ediciones[nivel]["collectionId"]
            if catalogo.completo(i, discos, temas):
                salida[g.clave] = (g.ediciones[nivel], [temas[i][k] for k in sorted(temas[i])])
            elif nivel + 1 < min(len(g.ediciones), 3):
                siguientes.append(g)
        pendientes, nivel = siguientes, nivel + 1
    return salida


def fijado(tema, ajustes):
    """ID fijado a mano para "artista|disco del CSV" o, más preciso, "artista|disco|tema"."""
    elegido = None
    for nombre, i in ajustes.get("fijar", {}).items():
        artista, disco, *solo = nombre.split("|")
        if clave_artista(artista) != clave_artista(tema.artistas[0]) or clave_disco(disco) != clave_disco(tema.disco):
            continue
        if not solo:
            elegido = elegido or i
        elif clave_tema(solo[0]) == clave_tema(tema.nombre):
            return i
    return elegido


def resolver_artista(api, temas, conocidos, ajustes):
    """Devuelve ([entradas de selección], [(tema, disco elegido)], [(tema, motivo)])."""
    nombre = temas[0].artistas[0]
    fijos = artistas_fijados(nombre, ajustes)
    ids = fijos or conocidos or buscar_artista(api, temas, ajustes)
    if not ids:
        return [], [], [(t, "artista no encontrado en iTunes") for t in temas]
    colecciones = []
    for i in sorted(ids):
        colecciones += api.lookup([i], "album")
    descartados = set(ajustes.get("descartar_discos", []))
    grupos = agrupar_discos(colecciones, set(ids), descartados)

    elegidos, faltan, resueltos = {}, [], []  # elegidos: {itunesId: (artistId, Grupo, edición, temas)}

    def anotar(tema, grupo, edicion):
        i = edicion["collectionId"]
        elegidos.setdefault(i, (edicion["artistId"], grupo, edicion, []))[3].append(tema)
        resueltos.append((tema, i))

    libres = []
    for t in temas:
        i = fijado(t, ajustes)
        if i is None:
            libres.append(t)
            continue
        discos, _ = catalogo.descargar(api, [i])
        edicion = discos.get(i)
        if edicion is None or edicion.get("artistId") not in ids:
            faltan.append((t, f"el disco fijado {i} no está disponible o es de otro artista"))
            continue
        titulo = limpiar_disco(edicion["collectionName"])
        anotar(t, Grupo(clave_disco(titulo), titulo, edicion["releaseDate"], [edicion]), edicion)

    def probar(pendientes, candidatos, solo_su_disco):
        pistas = canciones_de(api, candidatos)
        claves = {k: {clave_tema(c) for c in v[1]} for k, v in pistas.items()}
        if not solo_su_disco:
            # Lo que no viene del disco que nombra el CSV no puede salir de un recopilatorio.
            candidatos = [g for g in candidatos if not parece_recopilacion(g, candidatos, claves)]
        claves = {k: {x for c in v[1] for x in claves_tema(c)} for k, v in pistas.items()}
        sin_resolver = []
        for t in pendientes:
            g = elegir_disco(t, candidatos, claves)
            if g is None or (solo_su_disco and g.clave != clave_disco(t.disco)):
                sin_resolver.append(t)
            else:
                anotar(t, g, pistas[g.clave][0])
        return sin_resolver

    # Primero solo los discos que nombra el CSV; el resto de la obra, si algo queda suelto.
    nombrados = {clave_disco(t.disco) for t in libres if es_estudio(t.disco)}
    directos = [g for g in grupos if g.clave in nombrados]
    if directos:
        libres = probar(libres, directos, True)
    if libres:
        completos = [g for g in grupos if len(g.ediciones) and max(c.get("trackCount", 0) for c in g.ediciones) > 3]
        libres = probar(libres, completos, False)
    faltan += [(t, "no figura en ningún disco de estudio disponible") for t in libres]

    artistas = {artista for artista, *_ in elegidos.values()}
    if len(artistas) > 1 and not conocidos and not fijos:
        homonimos = f"hay homónimos en iTunes ({', '.join(map(str, sorted(artistas)))}); fijar en 'artistas'"
        return [], [], faltan + [(t, homonimos) for t, _ in resueltos]
    entradas = {}
    for i, (artista, grupo, edicion, suyos) in elegidos.items():
        banda = next(iter(conocidos.values())) if conocidos else ids.get(artista, nombre)
        e = entradas.setdefault(banda, {"band": banda, "itunesArtistId": artista, "albums": []})
        e["albums"].append({"itunesId": i, "title": grupo.titulo, "year": anio_disco(grupo, suyos)})
    return list(entradas.values()), resueltos, faltan


def artistas_conocidos(discografias, seleccion):
    """{clave: {artistId: nombre}} de las bandas que ya están, para no volver a buscarlas."""
    salida = {}
    for banda, (artista, _, *extra) in discografias.items():
        salida[clave_artista(banda)] = {i: banda for i in {artista} | (extra[0] if extra else set())}
    for b in seleccion:
        salida.setdefault(clave_artista(b["band"]), {b["itunesArtistId"]: b["band"]})
    return salida


def describir(t):
    return f"{'; '.join(t.artistas)} | {t.nombre} | {t.disco} ({t.fecha[:4]})"


def escribir_informe(ruta, total, excluidos, cubiertos, incluidos, faltan, titulos):
    lineas = [f"Temas leídos: {total}", f"Ya en el catálogo: {len(cubiertos)}",
              f"Resueltos a un disco nuevo o seleccionado: {len(incluidos)}",
              f"Excluidos: {len(excluidos)}", f"No encontrados o dudosos: {len(faltan)}", ""]
    for motivo in sorted({m for _, m in excluidos}):
        grupo = [t for t, m in excluidos if m == motivo]
        lineas += [f"== EXCLUIDOS: {motivo} ({len(grupo)})"] + [describir(t) for t in grupo] + [""]
    lineas += [f"== NO ENCONTRADOS O DUDOSOS ({len(faltan)})"]
    lineas += [f"{describir(t)} -> {m}" for t, m in faltan] + [""]
    lineas += [f"== INCLUIDOS ({len(incluidos)})"]
    lineas += [f"{describir(t)} -> {titulos[i]} [{i}]" for t, i in incluidos] + [""]
    lineas += [f"== YA EN EL CATÁLOGO ({len(cubiertos)})"] + [describir(t) for t in cubiertos]
    ruta.parent.mkdir(parents=True, exist_ok=True)
    ruta.write_text("\n".join(lineas) + "\n", encoding="utf-8")


def importar(api, temas, bandas_catalogo, anterior, discografias, ajustes):
    """Núcleo del script: devuelve (selección nueva, excluidos, cubiertos, incluidos, faltan)."""
    vigentes = {d[0] for _, lista, *_ in discografias.values() for d in lista}
    vigentes |= {d["itunesId"] for b in anterior for d in b["albums"]}
    indice = indice_catalogo(bandas_catalogo, vigentes)
    excluidos, cubiertos, por_artista = [], [], {}
    for t in temas:
        motivo = motivo_exclusion(t, ajustes)
        if motivo:
            excluidos.append((t, motivo))
        elif fijado(t, ajustes) is None and cubierto(t, indice):
            cubiertos.append(t)
        else:
            por_artista.setdefault(clave_artista(t.artistas[0]), []).append(t)
    conocidos = artistas_conocidos(discografias, anterior)
    nuevos, incluidos, faltan = [], [], []
    for n, (clave, suyos) in enumerate(sorted(por_artista.items()), 1):
        print(f"[{n}/{len(por_artista)}] {suyos[0].artistas[0]}", file=sys.stderr, flush=True)
        entradas, si, no = resolver_artista(api, suyos, conocidos.get(clave), ajustes)
        nuevos += entradas
        incluidos += si
        faltan += no
    seleccion = fusionar(anterior, nuevos, discografias, ajustes)
    return seleccion, excluidos, cubiertos, incluidos, faltan, nuevos


def main():
    parser = argparse.ArgumentParser(description=__doc__.splitlines()[0])
    parser.add_argument("csv", type=Path)
    parser.add_argument("--cache", type=Path, default=catalogo.cache_por_defecto())
    parser.add_argument("--refresh", action="store_true", help="ignorar la caché")
    parser.add_argument("--informe", type=Path, help="por defecto, en el directorio de caché")
    parser.add_argument("--sin-escribir", action="store_true", help="solo generar el informe")
    args = parser.parse_args()

    temas = leer_csv(args.csv)
    ajustes = json.loads(AJUSTES.read_text(encoding="utf-8")) if AJUSTES.exists() else {}
    bandas = json.loads(catalogo.SALIDA.read_text(encoding="utf-8"))
    anterior = catalogo.leer_importados()
    api = catalogo.ITunes(args.cache, args.refresh)
    seleccion, excluidos, cubiertos, incluidos, faltan, nuevos = importar(
        api, temas, bandas, anterior, catalogo.DISCOGRAFIAS, ajustes)

    titulos = {d["itunesId"]: f'{d["title"]} ({d["year"]})' for b in nuevos + seleccion for d in b["albums"]}
    informe = args.informe or args.cache / "informe-importacion.txt"
    escribir_informe(informe, len(temas), excluidos, cubiertos, incluidos, faltan, titulos)
    if not args.sin_escribir:
        catalogo.IMPORTADOS.write_text(formatear(seleccion), encoding="utf-8")
    discos = sum(len(b["albums"]) for b in seleccion)
    print(f"{len(temas)} temas: {len(cubiertos)} ya estaban, {len(incluidos)} resueltos, "
          f"{len(excluidos)} excluidos, {len(faltan)} no encontrados o dudosos")
    print(f"Selección: {len(seleccion)} artistas, {discos} discos. Informe: {informe}")


if __name__ == "__main__":
    main()
