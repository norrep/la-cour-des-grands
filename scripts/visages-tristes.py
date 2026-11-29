"""
Visages tristes de l'écran « PERDU… » (DW.9). Les têtes du Petit et du Grand de chaque clan ont été
redessinées tristes (nano_banana_2, jobs 1400–1405), à partir d'un recadrage de la tête (tête
centrée sur un carré blanc de côté max(l, h) + 60, agrandi en 1024). Ici, on ne reprend du dessin
généré QUE ce qui a changé (yeux, sourcils, bouche, larme), recalé au pixel près, et collé dans une
copie de la texture : `<tenue>-<rôle>-triste.png` (planche de pièces) ou
`vers-<rôle>-triste-corps.png`. La silhouette et le trait du contour ne bougent pas.

Usage : python3 scripts/visages-tristes.py <dossier des images générées <clan>-<rôle>.png>
"""

import os
import sys

import cv2
import numpy as np

D = 'public/skins/dodu/'
# Cadre de la tête dans la texture (x, y, l, h), d'après rig.ts / rigEquipes.ts ; vers : haut du corps.
TETES = {
    'rouge-grand': (993, 0, 308, 276),
    'rouge-petit': (749, 0, 317, 334),
    'bleu-grand': (991, 0, 307, 276),
    'bleu-petit': (747, 0, 317, 334),
    'aliens-grand': (1074, 0, 235, 288),
    'aliens-petit': (658, 0, 219, 270),
    'aliens2-grand': (1074, 0, 235, 288),
    'aliens2-petit': (658, 0, 219, 270),
    'vers-grand': (0, 0, 240, 300),
    'vers-petit': (0, 0, 382, 300),
    'vers2-grand': (0, 0, 240, 300),
    'vers2-petit': (0, 0, 382, 300),
}
SOURCE = {'bleu': 'rouge', 'aliens2': 'aliens', 'vers2': 'vers'}


def fichier(tenue, role, triste=False):
    t = '-triste' if triste else ''
    return f'{D}{tenue}-{role}{t}-corps.png' if tenue.startswith('vers') else f'{D}{tenue}-{role}{t}.png'


def tete(tenue, role):
    im = cv2.imread(fichier(tenue, role), cv2.IMREAD_UNCHANGED)
    x, y, w, h = TETES[f'{tenue}-{role}']
    return im, im[y : y + h, x : x + w].copy(), (x, y, w, h)


def sur_blanc(c):
    a = c[..., 3:4].astype(float) / 255
    return (c[..., :3] * a + 255 * (1 - a)).astype(np.uint8)


def main():
    gen_dir = sys.argv[1]
    for tenue in ['rouge', 'bleu', 'aliens', 'aliens2', 'vers', 'vers2']:
        clan = SOURCE.get(tenue, tenue)
        for role in ['petit', 'grand']:
            # Tête d'origine du clan, telle qu'envoyée à la génération.
            _, src, (_, _, w, h) = tete(clan, role)
            W = max(w, h) + 60
            ox, oy = (W - w) // 2, (W - h) // 2
            gen = cv2.imread(os.path.join(gen_dir, f'{clan}-{role}.png'))
            gen = cv2.resize(gen, (W, W), interpolation=cv2.INTER_AREA)
            orig = np.full((W, W, 3), 255, np.uint8)
            orig[oy : oy + h, ox : ox + w] = sur_blanc(src)
            # Recalage (translation) de l'image générée sur l'originale.
            g1 = cv2.cvtColor(orig, cv2.COLOR_BGR2GRAY).astype(np.float32)
            g2 = cv2.cvtColor(gen, cv2.COLOR_BGR2GRAY).astype(np.float32)
            (dx, dy), _ = cv2.phaseCorrelate(g1, g2)
            M = np.float32([[1, 0, -dx], [0, 1, -dy]])
            gen = cv2.warpAffine(gen, M, (W, W), borderValue=(255, 255, 255))
            gen = gen[oy : oy + h, ox : ox + w]
            ori = orig[oy : oy + h, ox : ox + w]
            # Ce qui a changé : les traits du visage. Masque adouci, sans le contour de la tête.
            diff = np.abs(gen.astype(int) - ori.astype(int)).sum(2)
            m = (diff > 90).astype(np.uint8)
            m = cv2.morphologyEx(m, cv2.MORPH_OPEN, np.ones((3, 3), np.uint8))
            n, lab, st, _ = cv2.connectedComponentsWithStats(m)
            garde = np.zeros_like(m)
            for i in range(1, n):
                if st[i, cv2.CC_STAT_AREA] >= 25:
                    garde[lab == i] = 1
            plein = (src[..., 3] > 128).astype(np.uint8)
            interieur = cv2.erode(plein, np.ones((15, 15), np.uint8))
            garde = cv2.dilate(garde, cv2.getStructuringElement(cv2.MORPH_ELLIPSE, (9, 9))) & interieur
            alpha = cv2.GaussianBlur(garde.astype(np.float32), (5, 5), 0)[..., None]
            # Collage dans la texture de la tenue (la tête de la 2e couleur est recalée sur la 1re).
            im, cible, (x, y, cw, ch) = tete(tenue, role)
            if tenue != clan:
                (ex, ey), _ = cv2.phaseCorrelate(
                    cv2.cvtColor(sur_blanc(src), cv2.COLOR_BGR2GRAY).astype(np.float32)[:ch, :cw],
                    cv2.cvtColor(sur_blanc(cible), cv2.COLOR_BGR2GRAY).astype(np.float32)[: h, : w][:ch, :cw],
                )
                M = np.float32([[1, 0, ex], [0, 1, ey]])
                gen = cv2.warpAffine(gen, M, (w, h), borderValue=(255, 255, 255))
                alpha = cv2.warpAffine(alpha, M, (w, h))[..., None]
            hh, ww = min(h, ch), min(w, cw)
            zone = im[y : y + hh, x : x + ww, :3].astype(np.float32)
            a = alpha[:hh, :ww] * (cible[:hh, :ww, 3:4] > 128)
            im[y : y + hh, x : x + ww, :3] = (gen[:hh, :ww] * a + zone * (1 - a)).astype(np.uint8)
            cv2.imwrite(fichier(tenue, role, True), im)
            print(tenue, role, 'décalage', round(dx, 1), round(dy, 1), 'pixels', int(garde.sum()))


if __name__ == '__main__':
    main()
