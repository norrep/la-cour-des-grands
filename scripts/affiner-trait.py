"""
Affine un trait resté trop épais (DG.24) : le Grand ver gardait le trait plus gras de son dessin
d'origine (`decoupe.charger` ajoute le trait égalisé à l'encre existante, il ne la retire pas).
Chaque pixel prend la couleur la plus claire de son voisinage (rayon 1) : l'encre recule d'un
pixel de chaque côté, les aplats avancent d'autant, l'anticrénelage est conservé. Le fond
transparent ne compte pas : la silhouette (alpha) ne bouge pas.

Usage : python3 scripts/affiner-trait.py [--passes N] <texture.png> [...]   (réécrit les fichiers)
"""

import sys

import cv2
import numpy as np


def affiner(chemin, passes=1):
    im = cv2.imread(chemin, cv2.IMREAD_UNCHANGED)
    plein = im[..., 3] > 0
    croix = cv2.getStructuringElement(cv2.MORPH_CROSS, (3, 3))
    for _ in range(passes):
        rgb = im[..., :3].copy()
        rgb[~plein] = 0  # le vide ne déborde pas sur le trait extérieur
        lum = rgb.astype(int).sum(2)
        # Pour chaque pixel, le voisin le plus clair (et sa couleur entière, pas canal par canal).
        h, w = lum.shape
        meilleur = lum.copy()
        couleur = rgb.copy()
        for dy, dx in ((-1, 0), (1, 0), (0, -1), (0, 1)):
            l2 = np.roll(lum, (dy, dx), (0, 1))
            c2 = np.roll(rgb, (dy, dx), (0, 1))
            m = l2 > meilleur
            meilleur[m] = l2[m]
            couleur[m] = c2[m]
        im[..., :3] = np.where(plein[..., None], couleur, im[..., :3])
    cv2.imwrite(chemin, im)


if __name__ == '__main__':
    args = sys.argv[1:]
    n = 1
    if args and args[0] == '--passes':
        n, args = int(args[1]), args[2:]
    for c in args:
        affiner(c, n)
        print(c)
