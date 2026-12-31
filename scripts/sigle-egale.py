"""Emblemele mărcilor la aceeași mărime optică: python3 scripts/sigle-egale.py

Din public/branduri în public/vitrina/sigle. Fișierele primite au margini goale diferite, deci puse în căsuțe egale ieșeau unele mari și
altele mici. Aici fiecare e tăiată la desen, adusă la aceeași suprafață și centrată pe o
planșă 3:2. Se rulează din nou după ce se adaugă o emblemă.
"""
import math
from pathlib import Path

from PIL import Image

PLANSA = (480, 320)
LATURA = 236  # latura unei embleme pătrate; celelalte primesc aceeași suprafață
LAT_MAX, INALT_MAX = 408, 256
# Reglaj din ochi: cele cu linii subțiri par mai mici decât sunt, cele pline mai mari.
REGLAJ = {"mercedes-benz": 1.24, "peugeot": 1.12, "opel": 1.1, "citroen": 1.08, "rover": 0.9}
IESIRE = Path("public/vitrina/sigle")

for fisier in sorted(Path("public/branduri").glob("*.png")):
    poza = Image.open(fisier).convert("RGBA")
    desen = poza.crop(poza.getchannel("A").point(lambda a: 255 if a > 16 else 0).getbbox())
    raport = desen.width / desen.height
    lat = min(LATURA * REGLAJ.get(fisier.stem, 1) * math.sqrt(raport), LAT_MAX, INALT_MAX * raport)
    marime = (round(lat), round(lat / raport))
    plansa = Image.new("RGBA", PLANSA)
    # Micșorarea cu alfa înmulțit nu lasă contur închis pe margini.
    plansa.paste(desen.convert("RGBa").resize(marime, Image.Resampling.LANCZOS).convert("RGBA"),
                 ((PLANSA[0] - marime[0]) // 2, (PLANSA[1] - marime[1]) // 2))
    plansa.save(IESIRE / f"{fisier.stem}.webp", quality=90, method=6)
    print(f"{fisier.name:20} raport {raport:.2f} -> {marime[0]}x{marime[1]}")
