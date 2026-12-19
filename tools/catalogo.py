#!/usr/bin/env python3
"""Regenera public/catalog.json (bandas, discos de estudio y canciones) desde la API de iTunes.

Uso:  python3 tools/catalogo.py [--cache DIR] [--refresh]

A la tabla DISCOGRAFIAS (manual) se le suman los discos de tools/discos_importados.json,
que escribe tools/importar_csv.py a partir de playlists exportadas.

Las respuestas se cachean fuera del proyecto (por defecto ~/.cache/pistas-web-catalogo).
iTunes no marca cuáles son discos de estudio: la selección es manual (tabla DISCOGRAFIAS),
con el título y el año originales de cada disco.
"""

import argparse
import gzip
import hashlib
import json
import os
import re
import sys
import time
import unicodedata
import urllib.error
import urllib.parse
import urllib.request
from pathlib import Path

SALIDA = Path(__file__).resolve().parent.parent / "public" / "catalog.json"
IMPORTADOS = Path(__file__).resolve().parent / "discos_importados.json"
PAUSA = 3.2  # segundos entre llamadas (límite documentado: ~20 por minuto)
LIMITE = 200

# banda: (itunesArtistId, [(itunesId del disco, título, año original)], {otros artistId válidos})
DISCOGRAFIAS = {
    "Soda Stereo": (302907, [
        (321883646, "Soda Stereo", 1984), (321883378, "Nada Personal", 1985),
        (321882453, "Signos", 1986), (321882524, "Doble Vida", 1988),
        (321882757, "Canción Animal", 1990), (321884222, "Dynamo", 1992),
        (309452426, "Sueño Stereo", 1995)]),
    "Gustavo Cerati": (6059320, [
        (1527328472, "Colores Santos", 1992), (325221745, "Amor Amarillo", 1993),
        (304792998, "Bocanada", 1999), (325223569, "Siempre Es Hoy", 2002),
        (157363880, "Ahí Vamos", 2006), (1358493163, "Fuerza Natural", 2009)]),
    "Charly García": (573925, [
        (1417536853, "Pubis Angelical / Yendo de la Cama al Living", 1982),
        (1443921010, "Clics Modernos", 1983), (1421884385, "Piano Bar", 1984),
        (321799872, "Parte de la Religión", 1987), (321702877, "Cómo Conseguir Chicas", 1989),
        (321704992, "Filosofía Barata y Zapatos de Goma", 1990), (321510188, "Tango 4", 1991),
        (321691800, "La Hija de la Lágrima", 1994), (321707191, "Say No More", 1996),
        (337600311, "El Aguante", 1998),
        # Los dos siguientes figuran en la tienda AR pero sin temas disponibles (genera aviso).
        (723859403, "Influencia", 2002),
        (721635341, "Rock and Roll Yo", 2003), (1204527614, "Random", 2017),
        (1760794196, "La Lógica del Escorpión", 2024)]),
    "Serú Girán": (430041996, [
        (1606808538, "Serú Girán", 1978), (1491467959, "La Grasa de las Capitales", 1979),
        (1444022554, "Bicicleta", 1980), (1420666042, "Peperina", 1981),
        (321763522, "Serú 92", 1992)]),
    "Sui Generis": (206668687, [
        (321615255, "Vida", 1972), (321729832, "Confesiones de Invierno", 1973),
        (321716229, "Pequeñas Anécdotas sobre las Instituciones", 1974),
        (1443658537, "Sinfonías para Adolescentes", 2000)]),
    "Luis Alberto Spinetta": (98337639, [
        (471641089, "Spinettalandia y Sus Amigos", 1971), (431059045, "A 18' del Sol", 1977),
        (1099342666, "Only Love Can Sustain", 1980), (1091405594, "Kamikaze", 1982),
        (1443333027, "Mondo di Cromo", 1983), (859237114, "La La La", 1986),
        (1443424151, "Privé", 1986), (430583777, "Téster de Violencia", 1988),
        (479463476, "Don Lucero", 1989), (723583622, "Pelusón of Milk", 1991),
        (1443338206, "Fuego Gris", 1993), (775750711, "Spinetta y los Socios del Desierto", 1997),
        (1443613748, "Los Ojos", 1999), (1442400966, "Silver Sorgo", 2001),
        (1443318952, "Para los Árboles", 2003), (1443308838, "Pan", 2005),
        (1442662470, "Un Mañana", 2008), (1494219686, "Ya No Mires Atrás", 2020)],
        {298849428, 269852763}),
    "Almendra": (120619236, [
        (1492113349, "Almendra", 1969), (534269748, "Almendra II", 1970),
        (1604279194, "El Valle Interior", 1980)]),
    "Pescado Rabioso": (321510101, [
        (321510069, "Desatormentándonos", 1972), (958034064, "Pescado 2", 1973),
        (321645242, "Artaud", 1973)]),
    "Fito Páez": (88939, [
        (724883572, "Del 63", 1984), (723789679, "Giros", 1985), (859237114, "La La La", 1986),
        (723797966, "Ciudad de Pobres Corazones", 1987), (713514813, "Ey!", 1988),
        (201533334, "Tercer Mundo", 1990), (201571360, "El Amor Después del Amor", 1992),
        (79035387, "Circo Beat", 1994), (6802514401, "Enemigos Íntimos", 1998),
        (79034301, "Abre", 1999), (201555867, "Rey Sol", 2000),
        (323094297, "Naturaleza Sangre", 2003), (337625502, "Moda y Pueblo", 2005),
        (323173529, "El Mundo Cabe en una Canción", 2006), (321883977, "Rodolfo", 2007),
        (358862802, "Confiá", 2010), (479618951, "Canciones para Aliens", 2011),
        (621274553, "El Sacrificio", 2013), (719110830, "Dreaming Rosario", 2013),
        (734844301, "Yo Te Amo", 2013), (910920756, "Rock and Roll Revolution", 2014),
        (1029080906, "Locura Total", 2015), (1311849549, "La Ciudad Liberada", 2017),
        (1501706381, "La Conquista del Espacio", 2020), (1594201949, "Los Años Salvajes", 2021),
        (1607929563, "Futurología Arlt", 2022), (1620574418, "The Golden Light", 2022),
        (1795988032, "Novela", 2025), (6766162826, "Shine", 2026)]),
    "Andrés Calamaro": (5657519, [
        (1442573305, "Hotel Calamaro", 1984), (1442593152, "Vida Cruel", 1985),
        (321553972, "Por Mirarte", 1988), (321709591, "Nadie Sale Vivo de Aquí", 1989),
        (101375497, "Alta Suciedad", 1997), (101053346, "Honestidad Brutal", 1999),
        (145257217, "El Salmón", 2000), (101256642, "El Cantante", 2004),
        (156874032, "Tinta Roja", 2006), (205565773, "El Palacio de las Flores", 2006),
        (263048621, "La Lengua Popular", 2007), (373158867, "On the Rock", 2010),
        (687059565, "Bohemio", 2013), (1083245975, "Romaphonic Sessions", 2016),
        (1178063930, "Volumen 11", 2016), (1439534004, "Cargar la Suerte", 2018),
        (1567216067, "Dios los Cría", 2021)]),
    "Los Fabulosos Cadillacs": (300251, [
        (1443722046, "Bares y Fondas", 1986), (297448804, "Yo Te Avisé!!", 1987),
        (297860433, "El Ritmo Mundial", 1988), (297723078, "El Satánico Dr. Cadillac", 1989),
        (297723079, "Volumen 5", 1990), (297762615, "El León", 1992),
        (298978549, "Rey Azúcar", 1995), (298978402, "Fabulosos Calavera", 1997),
        (298979026, "La Marcha del Golazo Solitario", 1999), (295872358, "La Luz del Ritmo", 2008),
        (338828298, "El Arte de la Elegancia de LFC", 2009),
        (1114137605, "La Salvación de Solo y Juan", 2016)]),
    "Patricio Rey y sus Redonditos de Ricota": (981946849, [
        (1722367046, "Gulp!", 1985), (1722345908, "Oktubre", 1986),
        (1722336096, "Un Baión para el Ojo Idiota", 1988),
        (1722339994, "¡Bang! ¡Bang!... Estás Liquidado", 1989),
        (1722348395, "La Mosca y la Sopa", 1991), (1722371220, "Lobo Suelto", 1993),
        (1722376490, "Cordero Atado", 1993), (1722376358, "Luzbelito", 1996),
        (1722506162, "Último Bondi a Finisterre", 1998), (1722550265, "Momo Sampler", 2000)]),
    "Sumo": (79339807, [
        (321550458, "Divididos por la Felicidad", 1985), (321858252, "Llegando los Monos", 1986),
        (321567831, "After Chabón", 1987)]),
    "Divididos": (1530120, [
        (401913664, "40 Dibujos Ahí en el Piso", 1989), (1443302863, "Acariciando lo Áspero", 1991),
        (1443428836, "La Era de la Boludez", 1993), (1443386845, "Otroletravaladna", 1995),
        (321837580, "Gol de Mujer", 1998),
        (321864763, "Narigón del Siglo", 2000), (321807724, "Vengo del Placard de Otro", 2002),
        (6783870343, "Amapola del 66", 2010), (6783478514, "Divididos", 2025)]),
    "Las Pelotas": (379761073, [
        (866065649, "Corderos en la Noche", 1991), (864883145, "Máscaras de Sal", 1994),
        (864763128, "Amor Seco", 1995), (864891301, "¿Para Qué?", 1998),
        (864806844, "Todo x un Polvo", 1999), (864484884, "Esperando el Milagro", 2003),
        (869687644, "Basta", 2007), (404303881, "Despierta", 2009),
        (547599380, "Cerca de las Nubes", 2012), (1087965983, "Brindando por Nada", 2016),
        (1498526124, "Es Así", 2020), (6803916301, "Sin la Piel", 2026)]),
    "La Renga": (1530160, [
        (1443997199, "Esquivando Charcos", 1991), (1443714074, "A Donde Me Lleva la Vida", 1994),
        (1442549689, "Despedazado por Mil Partes", 1996), (1443783593, "La Renga", 1998),
        (1443619611, "La Esquina del Infinito", 2000), (1881332773, "Detonador de Sueños", 2003),
        (1881584251, "TruenoTierra", 2006), (1881715909, "Algún Rayo", 2010),
        (1881745325, "Pesados Vestigios", 2014), (1881756196, "Alejado de la Red", 2022)]),
    "Los Piojos": (416927744, [
        (1603848137, "Chac Tu Chac", 1992), (1603833834, "Ay Ay Ay", 1994),
        (1613765846, "3er Arco", 1996), (1613767827, "Azul", 1998),
        (6784808484, "Verde Paisaje del Infierno", 2000), (6784757592, "Máquina de Sangre", 2003),
        (6784238425, "Civilización", 2007)]),
    "Babasónicos": (142116459, [
        (321752056, "Pasto", 1992), (321521189, "Trance Zomba", 1994),
        (321723741, "Dopádromo", 1996), (321741692, "Babasónica", 1997),
        (321601915, "Miami", 1999), (403461379, "Jessico", 2001), (403659432, "Infame", 2003),
        (1443485132, "Anoche", 2005), (1443195823, "Mucho", 2008),
        (1442976251, "A Propósito", 2011), (697183315, "Romantisísmico", 2013),
        (1437850031, "Discutible", 2018), (1619206665, "Trinchera", 2022),
        (1852749840, "Cuerpos, Vol. 1", 2025)]),
    "Virus": (1407747416, [
        (401859194, "Wadu-Wadu", 1981), (1443399318, "Recrudece", 1982),
        (1529309734, "Agujero Interior", 1983), (470516834, "Relax", 1984),
        (470515893, "Locura", 1985), (470518142, "Vivo", 1986),
        (401881446, "Superficies de Placer", 1987),
        (401537369, "Tierra del Fuego", 1989), (337610559, "9", 1998)]),
    "Los Abuelos de la Nada": (253024820, [
        (1767596479, "Los Abuelos de la Nada", 1982), (1838553572, "Vasos y Besos", 1983),
        (1443318293, "Himno de Mi Corazón", 1984), (1443351860, "Cosas Mías", 1986)]),
    "Los Enanitos Verdes": (132403, [
        (321742450, "Contrarreloj", 1986), (321598848, "Habitaciones Extrañas", 1987),
        (321643118, "Carrousel", 1988), (321606900, "Había una Vez", 1989),
        (723783261, "Igual Que Ayer", 1992), (721632150, "Big Bang", 1994),
        (722218103, "Guerra Gaucha", 1996), (713941111, "Planetario", 1997),
        (1443798456, "Néctar", 1999), (1443471521, "Amores Lejanos", 2002),
        (1443487742, "Pescado Original", 2006), (615614849, "Tic Tac", 2013)]),
    "Attaque 77": (159183044, [
        (1613773510, "El Cielo Puede Esperar", 1990), (337619421, "Ángeles Caídos", 1992),
        (337660542, "Todo Está al Revés", 1993), (471807749, "Amén!", 1995),
        (337608203, "Un Día Perfecto", 1997), (337602392, "Otras Canciones", 1998),
        (337609873, "Radio Insomnio", 2000), (337658990, "Antihumano", 2003),
        (337623484, "Karmagedon", 2007), (343875509, "Estallar", 2009),
        (1457384159, "Triángulo de Fuerza", 2019)]),
    "Miranda!": (589298876, [
        (1043376083, "Es Mentira", 2002), (1043847381, "Sin Restricciones", 2004),
        (1043848308, "El Disco de Tu Corazón", 2007), (1044479511, "Miranda Es Imposible!", 2009),
        (1072704987, "Magistral", 2011), (1043848894, "Safari", 2014),
        (1224336586, "Fuerte", 2017), (1490673750, "Precoz", 2019),
        (1566616711, "Souvenir", 2021), (1682352592, "Hotel Miranda!", 2023),
        (1809840732, "Nuevo Hotel Miranda!", 2025)]),
    "Illya Kuryaki & The Valderramas": (161873942, [
        (723837088, "Fabrico Cuero", 1991), (1651482616, "Horno para Calentar los Mares", 1993),
        (1443775419, "Chaco", 1995), (1444085682, "Versus", 1997), (1444047576, "Leche", 1999),
        (569890789, "Chances", 2012), (1093606977, "L.H.O.N.", 2016)]),
    "Catupecu Machu": (16283570, [
        (1563254188, "Dale!", 1997), (724573601, "Cuentos Decapitados", 2000),
        (724076274, "Cuadros Dentro de Cuadros", 2002), (722225843, "El Número Imperfecto", 2004),
        (713963401, "Simetría de Moebius", 2009), (721209869, "El Mezcal y la Cobra", 2011)]),
    "Bersuit Vergarabat": (478017627, [
        (1604367879, "Y Punto...", 1992), (1603839261, "Asquerosa Alegría", 1993),
        (1443718679, "Don Leopardo", 1996), (1417994297, "Libertinaje", 1998),
        (1443723633, "Hijos del Culo", 2000), (1480058123, "La Argentinidad al Palo", 2004),
        (1443518278, "Testosterona", 2005), (1442768655, "?", 2007),
        (503422550, "La Revuelta", 2012), (828856934, "El Baile Interior", 2014),
        (1079503171, "La Nube Rosa", 2016)]),
    "Rata Blanca": (220147921, [
        (1728299131, "Rata Blanca", 1988), (1728732426, "Magos, Espadas y Rosas", 1990),
        (1443273264, "Guerrero del Arco Iris", 1991), (477001908, "Entre el Cielo y el Infierno", 1994),
        (403430362, "Rata Blanca VII", 1997), (404594349, "El Camino del Fuego", 2002),
        (280159766, "La Llave de la Puerta Secreta", 2005), (403438852, "El Reino Olvidado", 2008),
        (1517788919, "Tormenta Eléctrica", 2015)]),
    "Ratones Paranoicos": (201447820, [
        (430564956, "Ratones Paranoicos", 1986), (471648530, "Los Chicos Quieren Rock", 1988),
        (430563389, "Furtivos", 1989), (471659832, "Tómalo o Déjalo", 1990),
        (431059711, "Fieras Lunáticas", 1991), (431061765, "Hecho en Memphis", 1993),
        (470840943, "Planeta Paranoico", 1996), (401827193, "Electroshock", 1999),
        (404151055, "Los Chicos Quieren Más", 2001), (280518104, "Girando", 2004),
        (404266746, "Ratones Paranoicos 09", 2009)]),
    "Intoxicados": (123440864, [
        (1442814259, "¡Buen Día!", 2001), (1443425137, "No Es Sólo Rock and Roll", 2003),
        (404307552, "Otro Día en el Planeta Tierra", 2005),
        (317247289, "El Exilio de las Especies", 2008)]),
    "Los Auténticos Decadentes": (180334665, [
        (321869144, "El Milagro Argentino", 1989), (321868892, "Supersónico", 1991),
        (477005385, "Fiesta Monstruo", 1993), (321837704, "Mi Vida Loca", 1995),
        (478019993, "Cualquiera Puede Cantar", 1997), (268480281, "Hoy Trasnoche", 2000),
        (267097451, "Sigue Tu Camino", 2003), (279597609, "Club Atlético Decadente", 2006),
        (403930493, "Irrompibles", 2010), (930969934, "Y la Banda Sigue", 2014),
        (1585879631, "ADN: Capítulo A", 2021), (1613569704, "ADN: Capítulo D", 2022),
        (1694793718, "ADN: Capítulo N", 2023)]),
    "Airbag": (457869742, [
        (201543884, "Airbag", 2004), (209685351, "Blanco y Negro", 2006),
        (1561809102, "Una Hora a Tokyo", 2008), (1755458319, "Vorágine", 2011),
        (1755430135, "Libertad", 2013), (1755610177, "Mentira la Verdad", 2016),
        (1586878468, "Al Parecer Todo Ha Sido una Trampa", 2021),
        (1816314866, "El Club de la Pelea I", 2025), (6842010139, "El Club de la Pelea II", 2026)]),
    "Turf": (206598274, [
        (1734498808, "Una Pila de Vida", 1997), (1457444291, "Siempre Libre", 1999),
        (267094479, "Turfshow", 2001), (267097385, "Para Mí Para Vos", 2004),
        (1269100192, "Odisea", 2017), (1672386064, "Renacimiento", 2023),
        (1825413963, "Polvo de Estrellas", 2025)]),
    "Él Mató a un Policía Motorizado": (477506590, [
        (1154177909, "Él Mató a un Policía Motorizado", 2004),
        (1441207237, "La Dinastía Scorpio", 2012), (1246459054, "La Síntesis O'Konor", 2017),
        (1692996616, "Súper Terror", 2023)]),
    "Los Pericos": (559050, [
        (724032241, "El Ritual de la Banana", 1987), (724096257, "King Kong", 1988),
        (723999096, "Rab a Dab Stail", 1990), (721632909, "Big Yuyo", 1992),
        (723547800, "Pampas Reggae", 1994), (723346809, "Yerba Buena", 1996),
        (724010854, "Mystic Love", 1998), (1443476148, "Desde Cero", 2002),
        (1443645694, "7", 2005), (296581978, "Pura Vida", 2008),
        (1163680380, "Soundamerica", 2016), (1622903103, "Viva Pericos!", 2022),
        (1884950821, "Inmortal", 2026)]),
    "Tan Biónica": (458826477, [
        (6811087307, "Canciones del Huracán", 2007), (1876306090, "Obsesionario", 2010),
        (1876246394, "Destinología", 2013), (1443796498, "Hola Mundo", 2015),
        (1849166103, "El Regreso", 2025)]),
    # Artistas sumados a partir de una playlist: solo los discos que surgen de ella.
    "AC/DC": (5040714, [(574050396, "Back in Black", 1980)]),
    "Avenged Sevenfold": (6766228, [
        (65621096, "City of Evil", 2005), (266612870, "Avenged Sevenfold", 2007),
        (378658663, "Nightmare", 2010), (672046408, "Hail to the King", 2013)]),
    "Deep Purple": (135532, [(696798568, "Deep Purple in Rock", 1970)]),
    "Dire Straits": (648427, [(1565391787, "Brothers in Arms", 1985)]),
    "Genesis": (95966, [(294810249, "Selling England by the Pound", 1973)]),
    "Green Day": (954266, [
        (210274067, "Kerplunk", 1991), (1160081985, "Dookie", 1994),
        (1159778204, "Nimrod", 1997), (1160081195, "Warning", 2000),
        (1161539183, "American Idiot", 2004), (1156547094, "¡Uno!", 2012),
        (1156548651, "¡Dos!", 2012), (1156539533, "¡Tré!", 2012),
        (1140560324, "Revolution Radio", 2016),
        (1478976850, "Father of All Motherfuckers", 2020)]),
    "Pink Floyd": (487143, [
        (1665303755, "The Dark Side of the Moon", 1973), (1065975633, "The Wall", 1979)]),
    "The Clash": (522000, [
        # "I Fought the Law" salió en este EP; la edición estadounidense de "The Clash" no está.
        (1606178446, "The Cost of Living", 1979), (684811762, "London Calling", 1979),
        (685585931, "Combat Rock", 1982)]),
    "The Doors": (1248588, [
        (1622467535, "Morrison Hotel", 1970), (1622471682, "L.A. Woman", 1971)]),
}

# Ediciones ampliadas de las que solo interesan los primeros N temas. "Black Night" fue un
# single suelto: es el octavo tema de la edición aniversario de "In Rock", antes de los extras.
RECORTES = {696798568: 8}

# Discos cuyo trackCount cuenta un ítem que no es una canción (están todos los temas).
CON_EXTRAS = {574050396, 1065975633, 1478976850}

# Discos en vivo: sus temas se listan sin la marca de versión, con el nombre de la canción.
EN_VIVO = {470518142}

# Erratas de acentuación recurrentes en los metadatos de la tienda.
ERRATAS = {
    "Vída": "Vida", "Víento": "Viento", "Víentito": "Vientito", "Airé": "Aire",
    "Divíno": "Divino", "Medíañoche": "Medianoche", "Sobrío": "Sobrio", "Perdída": "Perdida",
    "Veraño": "Verano", "Paisaño": "Paisano", "Llaño": "Llano", "Víolada": "Violada",
    "Lluvía": "Lluvia", "Díamante": "Diamante", "Interíor": "Interior", "Canciónes": "Canciones",
}

SUFIJO_EDICION = re.compile(
    r"\s*[\(\[][^()\[\]]*(?:remaster|stereo mix|instrumental version|\bblank\b)[^()\[\]]*[\)\]]"
    r"|\s+-\s+[^-]*remaster[^-]*$",
    re.IGNORECASE)
SUFIJO_EXTRA = re.compile(r"\s*[\(\[][^()\[\]]*(?:en vivo|\blive\b|\bdemo\b|bonus)[^()\[\]]*[\)\]]",
                          re.IGNORECASE)
SUFIJO_VERSION = re.compile(r"\s*[\(\[](?:live|en vivo|estudio versión)[\)\]]$", re.IGNORECASE)


def cache_por_defecto():
    base = Path(os.environ.get("XDG_CACHE_HOME") or Path.home() / ".cache")
    return base / "pistas-web-catalogo"


def leer_importados(archivo=IMPORTADOS):
    return json.loads(archivo.read_text(encoding="utf-8")) if archivo.exists() else []


def combinar(discografias, importados):
    """Une la tabla manual con los discos importados, sin repetir ID ni título dentro de una banda.

    Devuelve [(banda, artistId, discos manuales, discos importados, otros artistId, recortes)],
    en orden alfabético. Los discos son (itunesId, título, año).
    """
    bandas = {sin_acentos(b): (b, artista, list(lista), [], set(extra[0]) if extra else set(), {})
              for b, (artista, lista, *extra) in discografias.items()}
    for entrada in importados:
        clave = sin_acentos(entrada["band"])
        if clave not in bandas:
            bandas[clave] = (entrada["band"], entrada["itunesArtistId"], [], [], set(), {})
        _, artista, manuales, nuevos, otros, recortes = bandas[clave]
        if entrada["itunesArtistId"] != artista:
            otros.add(entrada["itunesArtistId"])
        for d in entrada["albums"]:
            if any(d["itunesId"] == i or sin_acentos(d["title"]) == sin_acentos(t)
                   for i, t, _ in manuales + nuevos):
                continue
            nuevos.append((d["itunesId"], d["title"], d["year"]))
            if d.get("tracks"):
                recortes[d["itunesId"]] = d["tracks"]
    return [bandas[c] for c in sorted(bandas)]


def sin_acentos(texto):
    return "".join(c for c in unicodedata.normalize("NFD", texto.casefold())
                   if not unicodedata.combining(c))


def limpiar(titulo):
    titulo = SUFIJO_EDICION.sub("", titulo)
    titulo = re.sub(r"\w+", lambda m: ERRATAS.get(m.group(), m.group()), titulo)
    return unicodedata.normalize("NFC", " ".join(titulo.split()))


def sin_marca_de_version(titulo):
    return SUFIJO_VERSION.sub("", titulo)


def depurar(canciones):
    """Quita repetidos y las tomas extra (vivo, demo, bonus) de temas que ya están en el disco."""
    base = {sin_acentos(c) for c in canciones if not SUFIJO_EXTRA.search(c)}
    vistas, salida = set(), []
    for c in canciones:
        clave = sin_acentos(c)
        if clave in vistas or (SUFIJO_EXTRA.search(c) and sin_acentos(SUFIJO_EXTRA.sub("", c)) in base):
            continue
        vistas.add(clave)
        salida.append(c)
    return salida


class ITunes:
    def __init__(self, cache, refrescar):
        self.cache, self.refrescar, self.ultima = cache, refrescar, 0.0
        cache.mkdir(parents=True, exist_ok=True)

    def lookup(self, ids, entidad="song"):
        return self.consultar("https://itunes.apple.com/lookup?" + urllib.parse.urlencode(
            {"id": ",".join(map(str, ids)), "entity": entidad, "limit": LIMITE, "country": "AR"},
            safe=","))

    def buscar(self, termino, entidad):
        return self.consultar("https://itunes.apple.com/search?" + urllib.parse.urlencode(
            {"term": termino, "media": "music", "entity": entidad, "limit": 50, "country": "AR"}))

    def consultar(self, url):
        archivo = self.cache / (hashlib.sha1(url.encode()).hexdigest() + ".json")
        if archivo.exists() and not self.refrescar:
            return json.loads(archivo.read_text(encoding="utf-8"))["results"]
        for intento in range(1, 7):
            time.sleep(max(0.0, self.ultima + PAUSA - time.monotonic()))
            self.ultima = time.monotonic()
            try:
                pedido = urllib.request.Request(url, headers={"User-Agent": "catalog-builder/1.0"})
                with urllib.request.urlopen(pedido, timeout=30) as r:
                    datos = json.load(r)
                archivo.write_text(json.dumps(datos), encoding="utf-8")
                return datos["results"]
            except urllib.error.HTTPError as e:
                if e.code not in (403, 429, 500, 502, 503):
                    raise
                error, espera = e, 30 * intento
            except (urllib.error.URLError, TimeoutError) as e:
                error, espera = e, 10 * intento
            print(f"  reintento en {espera}s: {error}", file=sys.stderr)
            time.sleep(espera)
        raise SystemExit(f"No se pudo consultar {url}")


def separar(resultados):
    discos, temas = {}, {}
    for r in resultados:
        if r.get("wrapperType") == "collection":
            discos[r["collectionId"]] = r
        elif r.get("wrapperType") == "track" and r.get("kind") == "song":
            temas.setdefault(r["collectionId"], {})[(r["discNumber"], r["trackNumber"])] = r["trackName"]
    return discos, temas


def completo(i, discos, temas):
    return i in discos and len(temas.get(i, {})) >= discos[i]["trackCount"]


def descargar(api, ids):
    """Trae discos y temas en lotes; los que lleguen truncados se piden de a uno."""
    discos, temas = {}, {}
    for n in range(0, len(ids), 8):
        d, t = separar(api.lookup(ids[n:n + 8]))
        discos.update(d)
        temas.update(t)
    for i in ids:
        if not completo(i, discos, temas):
            d, t = separar(api.lookup([i]))
            discos.update(d)
            temas.update(t)
    return discos, temas


def main():
    parser = argparse.ArgumentParser(description=__doc__.splitlines()[0])
    parser.add_argument("--cache", type=Path, default=cache_por_defecto())
    parser.add_argument("--refresh", action="store_true", help="ignorar la caché")
    args = parser.parse_args()
    api = ITunes(args.cache, args.refresh)

    catalogo, problemas = [], []
    for banda, artista, manuales, importados, otros, recortes in combinar(DISCOGRAFIAS, leer_importados()):
        print(banda, file=sys.stderr)
        # Se piden por separado para que importar discos no cambie los lotes (ni la caché) manuales.
        discos, temas = descargar(api, [d[0] for d in manuales])
        d_nuevos, t_nuevos = descargar(api, [d[0] for d in importados])
        discos.update(d_nuevos)
        temas.update(t_nuevos)
        lista = manuales + importados
        validos = {artista} | otros
        recortes = {**RECORTES, **recortes}
        albums = []
        for i, titulo, anio in sorted(lista, key=lambda d: d[2]):  # estable: respeta el orden de la tabla
            if i not in discos or not temas.get(i):
                problemas.append(f"{banda}: '{titulo}' ({i}) no está disponible")
                continue
            info = discos[i]
            # Los discos compartidos pueden figurar a nombre del otro artista.
            if info.get("artistId") not in validos and sin_acentos(banda) not in sin_acentos(info.get("artistName", "")):
                if i != 859237114:  # La La La (Páez & Spinetta)
                    problemas.append(f"{banda}: '{titulo}' figura como {info.get('artistName')}")
            if i not in CON_EXTRAS and i not in recortes and not completo(i, discos, temas):
                problemas.append(f"{banda}: '{titulo}' trae {len(temas[i])}/{info['trackCount']} temas")
            claves = sorted(temas[i])[:recortes.get(i)]
            nombres = [limpiar(temas[i][k]) for k in claves]
            if i in EN_VIVO:
                nombres = [sin_marca_de_version(n) for n in nombres]
            canciones = depurar(nombres)
            albums.append({"itunesId": i, "title": titulo, "year": anio, "songs": canciones})
            real = int(info.get("releaseDate", "0000")[:4])
            if real != anio:
                print(f"  año fijado: {titulo}: iTunes {real} -> {anio}", file=sys.stderr)
        catalogo.append({"band": banda, "itunesArtistId": artista, "albums": albums})

    datos = (json.dumps(catalogo, ensure_ascii=False, separators=(",", ":")) + "\n").encode("utf-8")
    SALIDA.parent.mkdir(parents=True, exist_ok=True)
    SALIDA.write_bytes(datos)
    n_discos = sum(len(b["albums"]) for b in catalogo)
    n_temas = sum(len(a["songs"]) for b in catalogo for a in b["albums"])
    print(f"{len(catalogo)} bandas, {n_discos} discos, {n_temas} canciones; "
          f"{len(datos)} bytes ({len(gzip.compress(datos, 9))} gzip)")
    for p in problemas:
        print("AVISO:", p)


if __name__ == "__main__":
    main()
