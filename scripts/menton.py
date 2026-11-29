"""
Le menton suit la tête (marionnettes dodues, rig.ts).

La découpe d'origine coupait la tête droit au-dessus du menton : le bas du visage restait
collé au tronc. Quand la tête tourne, les coins de cette coupe dépassent du contour (une
« pointe » à côté de la joue) et le menton ne suit pas. Ce script, pour chaque élève :

1. relève dans le tronc, colonne par colonne, ce qui prolonge la tête sous la coupe
   (peau, puis trait du menton), jusqu'à PROFONDEUR pixels au plus ;
2. recolle ce morceau sous la tête, l'allonge vers le bas à la même place dans la texture
   et garde le même point d'attache (le pivot ne bouge pas dans le monde) ;
3. dans le tronc, peint la place laissée en couleur de cou (on la voit quand la tête penche) ;
4. efface le liseré clair (reste du fond blanc) autour de la tête.

Usage : python3 scripts/menton.py <nom> [<nom> ...]   (réécrit la texture et l'entrée de rig.ts)
"""

import re
import sys

import cv2
import numpy as np

RIG = 'src/game/skins/cartoon/rig.ts'
PROFONDEUR = 70
TRAIT = 9


def encre(px):
    return (px[..., :3].max(-1) < 90) & (px[..., 3] > 128)


def lire(src, nom):
    m = re.search(r"  '" + re.escape(nom) + r"': \{.*?\n  \},\n", src, re.S)
    bloc = m.group(0)
    f = lambda s: [float(v) for v in s.split(',')]
    p = {}
    for n, c, pv, pos in re.findall(
        r"(\w+): \{ cadre: \[([^\]]+)\], pivot: \[([^\]]+)\], pos: \[([^\]]+)\]", bloc
    ):
        p[n] = (f(c), f(pv), f(pos))
    return m, p


def liseré(piece):
    """Efface les pixels clairs et ternes reliés à l'extérieur (reste du fond blanc)."""
    rgb = piece[..., :3].astype(int)
    clair = (rgb.min(-1) > 170) & (rgb.max(-1) - rgb.min(-1) < 40) & (piece[..., 3] > 0)
    dehors = piece[..., 3] == 0
    zone = (clair | dehors).astype(np.uint8)
    n, lab = cv2.connectedComponents(zone, connectivity=4)
    exterieur = set(np.unique(lab[dehors]))
    efface = clair & np.isin(lab, list(exterieur))
    piece[efface, 3] = 0
    return int(efface.sum())


def traiter(nom, src):
    m, p = lire(src, nom)
    tex = cv2.imread(f'public/skins/dodu/{nom}.png', cv2.IMREAD_UNCHANGED)
    (tx, ty, tw, th), tpv, tpos = [list(map(int, p['tete'][0])), p['tete'][1], p['tete'][2]]
    (rx, ry, rw, rh), rpv, rpos = [list(map(int, p['tronc'][0])), p['tronc'][1], p['tronc'][2]]
    tete = tex[ty:ty + th, tx:tx + tw].copy()
    tronc = tex[ry:ry + rh, rx:rx + rw].copy()
    efface = liseré(tete)
    # Repère du monde : coin haut-gauche de chaque pièce.
    tete_x0 = tpos[0] - tpv[0]
    coupe = tpos[1] - tpv[1] + th  # bas de la pièce tête, dans le monde
    tronc_x0, tronc_y0 = rpos[0] - rpv[0], rpos[1] - rpv[1]
    dy = int(round(coupe - tronc_y0))  # rangée du tronc au niveau de la coupe
    dx = int(round(tete_x0 - tronc_x0))  # colonne du tronc sous la colonne 0 de la tête
    bas = tete[-1]
    cols = np.nonzero(bas[:, 3] >= 128)[0]
    # Bas du trait du menton, colonne par colonne : peau, puis un trait, puis autre chose.
    xs, ys = [], []
    for c in cols:
        x = c + dx
        if not 0 <= x < rw:
            continue
        col = tronc[dy:dy + PROFONDEUR, x]
        ink = encre(col)
        y = 0
        while y < len(col) and col[y, 3] >= 128 and not ink[y]:
            y += 1
        debut = y
        while y < len(col) and ink[y]:
            y += 1
        if y < len(col) and 3 <= y - debut <= 2 * TRAIT:
            xs.append(c)
            ys.append(y)
    if len(xs) < 10:
        return f'{nom} : rien sous la coupe'
    # Une courbe lisse (parabole) passe par ces points ; les traits du col sont écartés.
    xs, ys = np.array(xs, float), np.array(ys, float)
    garde = np.ones(len(xs), bool)
    for _ in range(5):
        k = np.polyfit(xs[garde], ys[garde], 2)
        ecart = np.abs(np.polyval(k, xs) - ys)
        garde = ecart < max(2.5, np.percentile(ecart[garde], 70))
    lim = np.clip(np.round(np.polyval(k, np.arange(tw))), 0, PROFONDEUR).astype(int)
    lim[bas[:, 3] < 128] = 0
    d = int(lim.max())
    # Nouvelle tête : la tête + le menton pris au tronc.
    neuve = np.zeros((th + d, tw, 4), np.uint8)
    neuve[:th] = tete
    peau = np.median(tronc[dy:dy + 3, dx + cols[len(cols) // 2]].reshape(-1, 4), 0)
    for c in cols:
        x = c + dx
        if 0 <= x < rw and lim[c] > 0:
            neuve[th:th + lim[c], c] = tronc[dy:dy + lim[c], x]
    # Dans le tronc, tout ce qui est au-dessus du menton est caché sous la tête au repos.
    # On le remplace par du cou, pas plus large que le corps juste sous le menton : quand la
    # tête penche, on voit un bout de cou propre au lieu de l'ancien menton.
    ref = min(rh - 1, dy + d + 3)
    corps = np.nonzero(tronc[ref, :, 3] >= 128)[0]
    g, dr = int(corps.min()), int(corps.max())

    def haut(x):
        c = x - dx
        return dy + (lim[c] if 0 <= c < tw else 0)

    # Le haut des épaules : une ligne droite entre les deux bords du corps, encrée.
    epaules = max(0, min(haut(g), haut(dr)))
    for x in range(rw):
        for y in range(0, ref):
            if x < g or x > dr or y < epaules:
                if y < haut(x) or x < g or x > dr:
                    tronc[y, x, 3] = 0
            elif y < haut(x):
                bord = y < epaules + TRAIT or x < g + TRAIT or x > dr - TRAIT
                tronc[y, x] = (25, 25, 25, 255) if bord else peau
    # Ranger.
    tex[ry:ry + rh, rx:rx + rw] = tronc
    tex[ty:ty + th, tx:tx + tw] = 0
    # Même colonne : la tête ne fait que s'allonger vers le bas, où rien n'est rangé.
    nx = tx
    assert not tex[th:th + d, nx:nx + tw, 3].any() and th + d <= tex.shape[0], 'pas de place'
    tex[0:th + d, nx:nx + tw] = neuve
    cv2.imwrite(f'public/skins/dodu/{nom}.png', tex)
    vieux = re.search(r"tete: \{ cadre: \[[^\]]+\], pivot: \[([^\]]+)\],", m.group(0))
    px, py = [v.strip() for v in vieux.group(1).split(',')]
    ligne = f"tete: {{ cadre: [{nx}, 0, {tw}, {th + d}], pivot: [{px}, {py}],"
    bloc = re.sub(r"tete: \{ cadre: \[[^\]]+\], pivot: \[[^\]]+\],", ligne, m.group(0))
    return src.replace(m.group(0), bloc), f'{nom} : menton de {d} px, liseré {efface} px'


if __name__ == '__main__':
    src = open(RIG).read()
    for nom in sys.argv[1:]:
        r = traiter(nom, src)
        if isinstance(r, str):
            print(r)
            continue
        src, msg = r
        print(msg)
    open(RIG, 'w').write(src)
