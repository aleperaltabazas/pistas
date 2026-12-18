import unittest

from catalogo import limpiar, sin_marca_de_version


class VersionesDeDiscoEnVivo(unittest.TestCase):
    def test_quita_la_marca_de_version(self):
        self.assertEqual(sin_marca_de_version("Wadu Wadu (Live)"), "Wadu Wadu")
        self.assertEqual(sin_marca_de_version("Imágenes Paganas (Estudio Versión)"), "Imágenes Paganas")

    def test_respeta_otros_parentesis(self):
        self.assertEqual(sin_marca_de_version("Ella (Usó Mi Cabeza)"), "Ella (Usó Mi Cabeza)")

    def test_corrige_la_errata_de_interior(self):
        self.assertEqual(limpiar("Agujero Interíor"), "Agujero Interior")


if __name__ == "__main__":
    unittest.main()
