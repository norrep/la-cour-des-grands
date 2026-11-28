"""
Découpe un élève dessiné en T-pose (fond blanc) en marionnette articulée de six pièces.

Usage : python3 scripts/decoupe.py <image source> <nom> <hauteur cible> <sortie.png> [--ver] [--tete-encre]
Écrit la texture (2048 × 512, pièces côte à côte) et affiche l'entrée de `rig.ts` en JSON.

- Le trait est égalisé à l'échelle finale : le squelette de l'encre est redessiné à TRAIT pixels.
- Humanoïde (aliens) : tête, tronc, deux bras, deux jambes, coupés droit aux attaches
  (cou, épaules, hanches) ; les bouts coupés passent derrière le tronc ou sous la tête.
- `--ver` (vers de terre, sans bras ni jambes) : la tête au-dessus de la chasuble, le tronc
  jusqu'au bas de la chasuble, la queue en guise de jambe gauche ; bras et jambe droite vides.
  L'attache du bras gauche est le haut de la tête : on attrape le ver par la tête.
"""

import json
import sys

import cv2
import numpy as np
from skimage.morphology import skeletonize

TRAIT = 9
# Grosse tête posée sur les épaules, menton dans la bande des bras (Aliens « grosse tête », DT.1).
TETE_ENCRE = '--tete-encre' in sys.argv
LARGEUR, HAUTEUR = 2048, 512
ECART = 16


def charger(src, hauteur):
    im = cv2.imread(src)
    rgb = im.astype(int)
    # Fond : remplissage depuis les bords sur le quasi-blanc.
    h, w = im.shape[:2]
    masque = np.zeros((h + 2, w + 2), np.uint8)
    fl = im.copy()
    for p in [(0, 0), (w - 1, 0), (0, h - 1), (w - 1, h - 1)]:
        cv2.floodFill(fl, masque, p, (255, 0, 255), (18,) * 3, (18,) * 3, flags=4 | cv2.FLOODFILL_FIXED_RANGE)
    alpha = np.where(masque[1:-1, 1:-1] > 0, 0, 255).astype(np.uint8)
    ys, xs = np.nonzero(alpha)
    y0, y1, x0, x1 = ys.min(), ys.max() + 1, xs.min(), xs.max() + 1
    im, alpha = im[y0:y1, x0:x1], alpha[y0:y1, x0:x1]
    k = hauteur / im.shape[0]
    taille = (round(im.shape[1] * k), round(im.shape[0] * k))
    im = cv2.resize(im, taille, interpolation=cv2.INTER_AREA)
    alpha = cv2.resize(alpha, taille, interpolation=cv2.INTER_AREA)
    # Trait égalisé : l'encre (sombre et peu saturée) est redessinée à TRAIT pixels.
    rgb = im.astype(int)
    encre = ((rgb.max(2) < 100) & ((rgb.max(2) - rgb.min(2)) < 45) & (alpha > 128)).astype(np.uint8)
    sq = skeletonize(encre > 0).astype(np.uint8)
    neuve = cv2.dilate(sq, cv2.getStructuringElement(cv2.MORPH_ELLIPSE, (TRAIT, TRAIT))) | encre
    im[neuve > 0] = (25, 25, 25)
    # Le contour extérieur aussi : un liseré d'encre autour de la silhouette.
    plein = (alpha > 128).astype(np.uint8)
    bord = plein - cv2.erode(plein, cv2.getStructuringElement(cv2.MORPH_ELLIPSE, (TRAIT, TRAIT)))
    im[bord > 0] = (25, 25, 25)
    rgba = cv2.cvtColor(im, cv2.COLOR_BGR2BGRA)
    rgba[..., 3] = np.where(alpha > 128, 255, 0)
    return rgba


def runs(ligne):
    """Plages [début, fin) des pixels pleins d'une ligne."""
    d = np.diff(np.concatenate([[0], ligne.astype(np.int8), [0]]))
    return list(zip(np.nonzero(d == 1)[0], np.nonzero(d == -1)[0]))


def humanoide(img):
    a = img[..., 3] > 0
    h, w = a.shape
    largeur = a.sum(1)
    # Bande des bras : les lignes les plus larges (T-pose).
    # (les lignes contiguës autour de la plus large : une jupe large n'en fait pas partie).
    lmax = largeur.max()
    yb = int(np.argmax(largeur))
    by0 = by1 = yb
    while by0 > 0 and largeur[by0 - 1] > lmax * 0.7:
        by0 -= 1
    while by1 < h - 1 and largeur[by1 + 1] > lmax * 0.7:
        by1 += 1
    by1 += 1
    # Tronc : les colonnes pleines juste sous les bras.
    # (on descend un peu, sous les mains qui pendent, et on garde la plage du milieu).
    centre = int(np.nonzero(a[by1:])[1].mean())
    y_t = min(h - 1, by1 + max(8, int(h * 0.07)))
    plages = runs(a[y_t])
    tx0, tx1 = min(plages, key=lambda r: 0 if r[0] <= centre < r[1] else abs((r[0] + r[1]) / 2 - centre))
    tx0, tx1 = int(tx0), int(tx1)
    # Cou : la ligne la plus étroite entre le haut et les bras (dans le tiers du bas de cette zone).
    haut = np.nonzero(a.any(1))[0].min()
    zone = range(haut + (by0 - haut) // 3, by0)
    cou = min(zone, key=lambda y: largeur[y] if largeur[y] > 0 else 10**9)
    # Sans vrai cou (grosse tête posée sur les épaules), la ligne la plus étroite tombe dans une
    # antenne ou une mèche, au-dessus de la tête : on coupe alors sous la ligne la plus large de la
    # tête, juste avant les épaules (sinon la tête reste dans le tronc, rognée à sa largeur).
    yt = haut + int(np.argmax(largeur[haut : by0 - 2 * TRAIT]))
    if cou < yt:
        cou = min(range(yt, by0 - TRAIT), key=lambda y: largeur[y])
    # Entrejambe : première ligne sous les bras où le bas du corps se sépare en deux.
    milieu = (tx0 + tx1) // 2
    entre = None
    for y in range(by1 + (h - by1) // 4, h):
        if not a[y, milieu - 2 : milieu + 3].any() and len(runs(a[y])) >= 2:
            entre = y
            break
    # Jambes collées (pantalon, jupe) : on coupe quand même aux hanches, au même endroit que chez
    # les autres élèves, et les jambes se séparent par le milieu.
    plafond = by1 + int((h - by1) * 0.5)
    if entre is None or entre > plafond:
        entre = plafond
    pieds_x = milieu
    pieces = {}

    def piece(nom, y0, y1, x0, x1, pivot, masque=None):
        sel = np.zeros_like(a)
        sel[y0:y1, x0:x1] = True
        if masque is not None:
            sel &= masque
        ys, xs = np.nonzero(sel & a)
        cy0, cy1, cx0, cx1 = ys.min(), ys.max() + 1, xs.min(), xs.max() + 1
        morceau = img[cy0:cy1, cx0:cx1].copy()
        morceau[..., 3] = np.where(sel[cy0:cy1, cx0:cx1], morceau[..., 3], 0)
        pieces[nom] = (morceau, (pivot[0] - cx0, pivot[1] - cy0), pivot)

    marge = TRAIT
    ym = (by0 + by1) // 2
    piece('brasG', by0 - marge, by1 + marge, 0, tx0 + marge, (tx0 + marge * 0.5, ym))
    piece('brasD', by0 - marge, by1 + marge, tx1 - marge, w, (tx1 - marge * 0.5, ym))
    # La tête ne prend rien des bras s'ils montent jusqu'au cou.
    sans_bras = np.ones_like(a)
    sans_bras[by0 - marge :, :tx0] = False
    sans_bras[by0 - marge :, tx1:] = False
    # Ni les épaules : sous la coupe, la tête ne garde que la largeur du cou (épaules hautes).
    cx0, cx1 = min(runs(a[cou]), key=lambda r: 0 if r[0] <= milieu < r[1] else abs((r[0] + r[1]) / 2 - milieu))
    sans_bras[cou:, : max(0, int(cx0) - 1)] = False
    sans_bras[cou:, int(cx1) + 1 :] = False
    if TETE_ENCRE:
        # Pas de cou dans la silhouette : la tête se reconnaît à son trait. Ce sont les zones de
        # couleur fermées par l'encre qui commencent au-dessus des bras et finissent avant leur bas
        # (visage, cheveux, antennes), plus l'encre qui les entoure.
        rgb = img[..., :3].astype(int)
        encre = (rgb.max(2) < 60) & a
        n, lab = cv2.connectedComponents((a & ~encre).astype(np.uint8), connectivity=4)
        tete = np.zeros_like(a)
        for k in range(1, n):
            ys, xs = np.nonzero(lab == k)
            # (un objet tenu au bout du bras, plus loin que la largeur du corps, n'en est pas)
            if ys.min() < by0 - marge and ys.max() < by1 and xs.min() > tx0 - (tx1 - tx0) and xs.max() < tx1 + (tx1 - tx0):
                tete |= lab == k
        # Au-dessus des bras, près du corps, tout est la tête : une antenne en spirale n'est que du trait.
        haut_tete = np.zeros_like(a)
        haut_tete[: by0 - marge, max(0, tx0 - (tx1 - tx0)) : tx1 + (tx1 - tx0)] = True
        tete |= haut_tete & a
        noyau = cv2.getStructuringElement(cv2.MORPH_ELLIPSE, (2 * TRAIT + 1, 2 * TRAIT + 1))
        tete = (cv2.dilate(tete.astype(np.uint8), noyau) > 0) & a
        menton = int(np.nonzero(tete[:, milieu])[0].max())
        piece('tete', 0, menton + 1, 0, w, (milieu, menton), tete)
        # Le tronc et les bras ne gardent que le dessous de la tête (son intérieur est retiré).
        reste = ~(cv2.erode(tete.astype(np.uint8), noyau) > 0)
        # Sous les bras, le corps garde toute sa largeur (écharpe, sweat, épaules plus larges que
        # la taille) : la plage pleine qui contient le milieu, ligne par ligne (DT.5). Avant, il
        # était coupé droit à la largeur de la taille, et les côtés du buste tombaient.
        corps = np.zeros_like(a)
        for y in range(by1 + marge, min(h, entre + marge)):
            for r0, r1 in runs(a[y]):
                # Une ligne encore reliée aux bras (leur trait du dessous) est bien plus large.
                if r0 <= milieu < r1 and r1 - r0 <= 1.6 * (tx1 - tx0):
                    corps[y, r0:r1] = True
        dans_tronc = np.zeros_like(a)
        dans_tronc[by0 - marge : entre + marge, tx0:tx1] = True
        piece('tronc', by0 - marge, entre + marge, 0, w, (milieu, entre), (dans_tronc | corps) & reste)
        for nom in ['brasG', 'brasD']:
            pieces.pop(nom)
        bras_seuls = reste & ~corps
        # Un objet tenu à la main (télécommande…) dépasse la bande des bras : on garde tout ce qui
        # est relié au bras, au-dessus des hanches.
        loin = np.zeros_like(a)
        loin[:entre, : tx0 - marge] = True
        loin[:entre, tx1 + marge :] = True
        n2, lab2 = cv2.connectedComponents((bras_seuls & loin & ~tete).astype(np.uint8), connectivity=8)
        tenu = np.zeros_like(a)
        for k in range(1, n2):
            ys, xs = np.nonzero(lab2 == k)
            if len(ys) > 200 and ys.min() < by1 + marge and ys.max() >= by0 - marge:
                tenu |= lab2 == k
        haut_b, bas_b = int(np.nonzero(tenu.any(1))[0].min()), int(np.nonzero(tenu.any(1))[0].max()) + 1
        bande_b = np.zeros_like(a)
        bande_b[by0 - marge : by1 + marge] = True
        bras_seuls &= bande_b | tenu
        y_b0, y_b1 = min(by0 - marge, haut_b), max(by1 + marge, bas_b)
        piece('brasG', y_b0, y_b1, 0, tx0 + marge, (tx0 + marge * 0.5, ym), bras_seuls)
        piece('brasD', y_b0, y_b1, tx1 - marge, w, (tx1 - marge * 0.5, ym), bras_seuls)
        # Bout du bras arrondi autour de l'épaule (DT.5) : coupé droit, ses coins dépassaient du
        # tronc quand le bras pend. Arrondi et cerclé d'encre, il tourne sans rien montrer.
        rayon = (by1 - by0) / 2 + TRAIT / 2
        for nom, signe in [('brasG', 1), ('brasD', -1)]:
            m, piv, abs_ = pieces[nom]
            yy, xx = np.mgrid[: m.shape[0], : m.shape[1]]
            bout = m.shape[1] - 1 if signe > 0 else 0
            cx = bout - signe * rayon
            d = np.hypot(xx - cx, yy - piv[1])
            au_dela = (xx - cx) * signe > 0
            plein = m[..., 3] > 0
            m[..., 3] = np.where(au_dela & (d > rayon), 0, m[..., 3])
            liseré = au_dela & (d > rayon - TRAIT) & (d <= rayon) & plein
            m[liseré] = (25, 25, 25, 255)
        # Le tronc aussi : ses épaules s'arrondissent là où le bras est coupé.
        m, piv, abs_ = pieces['tronc']
        ox, oy = abs_[0] - piv[0], abs_[1] - piv[1]
        yy, xx = np.mgrid[: m.shape[0], : m.shape[1]]
        xx, yy = xx + ox, yy + oy
        plein = m[..., 3] > 0
        bande = yy < by1 + marge
        for bord, signe in [(tx0, 1), (tx1 - 1, -1)]:
            cx = bord + signe * rayon
            d = np.hypot(xx - cx, yy - ym)
            dehors = bande & ((xx - cx) * signe < 0)
            m[..., 3] = np.where(dehors & (d > rayon), 0, m[..., 3])
            m[dehors & (d > rayon - TRAIT) & (d <= rayon) & plein] = (25, 25, 25, 255)
    else:
        piece('tete', 0, cou + 4, 0, w, (milieu, cou), sans_bras)
        piece('tronc', cou, entre + marge, tx0, tx1, (milieu, entre))
    piece('jambeG', entre - marge, h, 0, milieu, ((tx0 + milieu) // 2, entre))
    piece('jambeD', entre - marge, h, milieu, w, ((milieu + tx1) // 2, entre))
    bout = np.nonzero(a[by0:by1, : tx0].any(0))[0].min()
    main = [float(bout - pieces['brasG'][2][0]), 0.0]
    return pieces, pieds_x, float(by1 - by0), main


def ver(img):
    a = img[..., 3] > 0
    h, w = a.shape
    rgb = img[..., :3].astype(int)
    # La chasuble : pixels jaune moutarde (B < 110, R > 170, G > 130).
    chas = (rgb[..., 0] < 110) & (rgb[..., 2] > 170) & (rgb[..., 1] > 130) & a
    lignes = np.nonzero(chas.sum(1) > 6)[0]
    c0, c1 = lignes.min(), lignes.max() + 1
    xs = np.nonzero(a.any(0))[0]
    milieu = int(np.nonzero(a[c0])[0].mean())
    pieces = {}

    def piece(nom, y0, y1, pivot):
        ys, xs2 = np.nonzero(a[y0:y1])
        cy0, cy1 = y0 + ys.min(), y0 + ys.max() + 1
        cx0, cx1 = xs2.min(), xs2.max() + 1
        morceau = img[cy0:cy1, cx0:cx1].copy()
        pieces[nom] = (morceau, (pivot[0] - cx0, pivot[1] - cy0), pivot)

    marge = TRAIT
    haut = np.nonzero(a.any(1))[0].min()
    piece('tete', 0, c0 + marge * 2, (milieu, c0 + marge))
    piece('tronc', c0, c1 + marge, (milieu, c1))
    piece('jambeG', c1 - marge, h, (milieu, c1))
    vide = np.zeros((2, 2, 4), np.uint8)
    for nom in ['jambeD', 'brasD']:
        pieces[nom] = (vide, (1, 1), (milieu, c1))
    # On attrape le ver par le haut de la tête.
    pieces['brasG'] = (vide, (1, 1), (milieu, haut + marge * 2))
    return pieces, int(xs.mean()), 40.0, [0.0, -1.0]


def main():
    src, nom, hauteur, sortie = sys.argv[1], sys.argv[2], int(sys.argv[3]), sys.argv[4]
    est_ver = '--ver' in sys.argv
    img = charger(src, hauteur)
    pieces, pieds_x, bras, main_ = (ver if est_ver else humanoide)(img)
    h = img.shape[0]
    tex = np.zeros((HAUTEUR, LARGEUR, 4), np.uint8)
    x = 0
    rig = {'hauteur': h, 'bras': round(bras, 1), 'main': [round(v, 1) for v in main_], 'pieces': {}}
    for n in ['jambeG', 'jambeD', 'brasG', 'brasD', 'tronc', 'tete']:
        morceau, piv, abs_ = pieces[n]
        ph, pw = morceau.shape[:2]
        if ph > HAUTEUR or x + pw > LARGEUR:
            raise SystemExit(f'{nom} : la pièce {n} ne tient pas dans la texture ({pw}×{ph})')
        tex[:ph, x : x + pw] = morceau
        rig['pieces'][n] = {
            'cadre': [x, 0, pw, ph],
            'pivot': [round(float(piv[0]), 1), round(float(piv[1]), 1)],
            'pos': [round(float(abs_[0] - pieds_x), 1), round(float(abs_[1] - h), 1)],
        }
        x += pw + ECART
    cv2.imwrite(sortie, tex)
    print(json.dumps({nom: rig}))


if __name__ == '__main__':
    main()
