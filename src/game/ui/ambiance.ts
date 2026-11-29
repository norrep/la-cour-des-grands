/**
 * Petite vie autour de la cour (DX.13), une idée par carte, toujours sur les bords du décor et
 * jamais sur un îlot (pour ne pas passer pour une pièce du jeu) :
 * - cour du premier jour : deux pigeons perchés sur le bord du bandeau du haut (le préau est caché
 *   dessous sur un téléphone), qui s'envolent quand on les touche ou quand un plaquage fait du
 *   bruit, et reviennent se poser un peu plus tard ;
 * - piscine : un ballon de plage posé sur la margelle de droite, qui roule un peu quand on le touche
 *   (ou au plaquage), puis revient doucement à sa place ;
 * - camp scout : un écureuil assis sur une souche, qui regarde autour de lui et file quand on le
 *   touche (ou au plaquage), puis revient.
 *
 * Tout bouge par la boucle `update` et non par des tweens : l'écran de jeu arrête ses tweens à
 * chaque rafraîchissement.
 */
import type Phaser from 'phaser';
import { COULEURS, LARGEUR } from '../config';
import { DESCENTE, MONTEE, versEcran } from '../disposition';

export interface Ambiance {
  /** Un grand bruit sur la cour (plaquage…) : les animaux se sauvent. */
  effrayer(): void;
  /**
   * Les animaux perchés sur le bandeau du haut (pigeons). L'écran de jeu glisse ce calque juste
   * au-dessus du papier du bandeau, sous tout le reste (cartables, pendule, bulles, leçons…).
   */
  perchoir?: Phaser.GameObjects.Container;
}

interface Point {
  x: number;
  y: number;
}

const ENCRE = COULEURS.encre;

/** Position dans le décor (en pixels de l'image 1080 × 1920) → position dans le monde du jeu. */
function versMonde(decor: Phaser.GameObjects.Image, px: number, py: number): Point {
  return {
    x: decor.x + (px - decor.width / 2) * decor.scaleX,
    y: decor.y + (py - decor.height / 2) * decor.scaleY,
  };
}

/** Appelle `maj` à chaque image, jusqu'à la fin de l'écran. */
function surChaqueImage(scene: Phaser.Scene, maj: (t: number) => void): void {
  scene.events.on('update', maj);
  scene.events.once('shutdown', () => scene.events.off('update', maj));
}

/* ------------------------------------------------------------------------------------------ */
/* Pigeons                                                                                      */
/* ------------------------------------------------------------------------------------------ */

interface Pigeon {
  corps: Phaser.GameObjects.Container;
  tete: Phaser.GameObjects.Container;
  ailes: Phaser.GameObjects.Graphics;
  perchoir: Point;
  sens: 1 | -1;
  etat: 'pose' | 'envol' | 'absent' | 'arrivee';
  t0: number;
  /** Prochain coup de bec / tour de tête. */
  prochain: number;
  depart: Point;
  /** Retour prévu (état « absent »). */
  retour: number;
}

function dessinerPigeon(scene: Phaser.Scene): {
  corps: Phaser.GameObjects.Container;
  tete: Phaser.GameObjects.Container;
  ailes: Phaser.GameObjects.Graphics;
} {
  const g = scene.add.graphics();
  // Pattes.
  g.lineStyle(3, 0xe0645a, 1);
  g.lineBetween(-3, 6, -4, 13);
  g.lineBetween(4, 6, 4, 13);
  // Queue puis corps dodu, gris lavande.
  g.fillStyle(0x8f8aa6, 1);
  g.lineStyle(3, ENCRE, 1);
  g.fillTriangle(10, -2, 24, -8, 22, 4);
  g.strokeTriangle(10, -2, 24, -8, 22, 4);
  g.fillStyle(0xb8b4cc, 1);
  g.fillEllipse(2, 0, 30, 20);
  g.strokeEllipse(2, 0, 30, 20);
  // Aile repliée (redessinée en vol).
  const ailes = scene.add.graphics();
  const tete = scene.add.container(-11, -9);
  const t = scene.add.graphics();
  // Cou irisé, tête, bec, œil.
  t.fillStyle(0x7fc9a8, 1);
  t.fillCircle(2, 5, 6);
  t.fillStyle(0xb8b4cc, 1);
  t.lineStyle(3, ENCRE, 1);
  t.fillCircle(0, 0, 7.5);
  t.strokeCircle(0, 0, 7.5);
  t.fillStyle(0xf2a03d, 1);
  t.fillTriangle(-7, -1, -13, 1, -7, 3);
  t.lineStyle(2, ENCRE, 1);
  t.strokeTriangle(-7, -1, -13, 1, -7, 3);
  t.fillStyle(ENCRE, 1);
  t.fillCircle(-2, -2, 1.8);
  tete.add(t);
  const corps = scene.add.container(0, 0, [g, ailes, tete]);
  return { corps, tete, ailes };
}

/** L'aile : repliée sur le dos, ou ouverte vers le haut / le bas pendant le vol. */
function dessinerAile(ailes: Phaser.GameObjects.Graphics, ouverture: number): void {
  ailes.clear();
  ailes.fillStyle(0x9c97b4, 1);
  ailes.lineStyle(3, ENCRE, 1);
  if (ouverture === 0) {
    ailes.fillEllipse(5, -1, 18, 10);
    ailes.strokeEllipse(5, -1, 18, 10);
    return;
  }
  const h = -22 * ouverture;
  ailes.fillTriangle(-4, -3, 12, -3, 4, h);
  ailes.strokeTriangle(-4, -3, 12, -3, 4, h);
}

/** Bord inférieur du bandeau du haut (voir `dessinerHud`). */
const BORD_BANDEAU = 94 + MONTEE;

function pigeons(scene: Phaser.Scene): Ambiance {
  const perchoir = scene.add.container(0, 0).setVisible(false);
  // Sur le bord du bandeau, entre chaque cartable et la pendule du milieu.
  const perchoirs: [number, number, 1 | -1][] = [
    [238, BORD_BANDEAU, 1],
    [LARGEUR - 232, BORD_BANDEAU, -1],
  ];
  const liste: Pigeon[] = perchoirs.map(([x, y, sens], i) => {
    const p = { x, y };
    const d = dessinerPigeon(scene);
    perchoir.add(d.corps);
    d.corps.setPosition(p.x, p.y - 16).setScale(sens * 1.3, 1.3);
    dessinerAile(d.ailes, 0);
    const pigeon: Pigeon = {
      ...d,
      perchoir: { x: p.x, y: p.y - 16 },
      sens,
      etat: 'pose',
      t0: 0,
      prochain: 1500 + i * 1300,
      depart: { x: p.x, y: p.y },
      retour: 0,
    };
    d.corps.setSize(40, 34).setInteractive({ useHandCursor: true });
    d.corps.on('pointerdown', () => envoler(pigeon, scene.time.now));
    return pigeon;
  });

  const envoler = (p: Pigeon, t: number): void => {
    if (p.etat !== 'pose') return;
    p.etat = 'envol';
    p.t0 = t;
    p.depart = { x: p.corps.x, y: p.corps.y };
  };

  surChaqueImage(scene, (t: number) => {
    for (const p of liste) {
      if (!p.corps.active) continue;
      const dt = t - p.t0;
      if (p.etat === 'pose') {
        p.corps.setPosition(p.perchoir.x, p.perchoir.y);
        p.corps.setScale(p.sens * 1.3, 1.3);
        // De temps en temps, un coup de bec ou un tour de tête.
        if (t > p.prochain) {
          const u = (t - p.prochain) / 420;
          if (u >= 1) {
            p.prochain = t + 1800 + Math.random() * 3500;
            p.tete.setPosition(-11, -9).setRotation(0);
          } else if (p.prochain % 2 < 1) {
            p.tete.setPosition(-11 - Math.sin(u * Math.PI) * 3, -9 + Math.sin(u * Math.PI) * 6);
          } else {
            p.tete.setRotation(Math.sin(u * Math.PI * 2) * 0.35);
          }
        }
      } else if (p.etat === 'envol') {
        // Il bat des ailes et file en diagonale vers le haut, hors de l'écran.
        const u = dt / 1000;
        dessinerAile(p.ailes, Math.sin(dt / 45) > 0 ? 1 : -0.4);
        p.corps.setPosition(
          p.depart.x - p.sens * (u * 260 + u * u * 120),
          p.depart.y - (u * 180 + u * u * 260),
        );
        if (u > 1.4) {
          p.etat = 'absent';
          p.retour = t + 9000 + Math.random() * 9000;
        }
      } else if (p.etat === 'absent') {
        p.corps.setVisible(false);
        if (t > p.retour) {
          p.etat = 'arrivee';
          p.t0 = t;
          p.corps.setVisible(true);
        }
      } else {
        // Il revient en planant et se pose sur la poutre.
        const u = Math.min(1, dt / 1300);
        const e = 1 - Math.pow(1 - u, 3);
        const loin = { x: p.perchoir.x + p.sens * 320, y: p.perchoir.y - 260 };
        p.corps.setPosition(
          loin.x + (p.perchoir.x - loin.x) * e,
          loin.y + (p.perchoir.y - loin.y) * e,
        );
        dessinerAile(p.ailes, u < 0.85 ? (Math.sin(dt / 70) > 0 ? 0.8 : 0.2) : 0);
        if (u >= 1) {
          p.etat = 'pose';
          p.prochain = t + 1500;
        }
      }
    }
  });

  return {
    perchoir,
    effrayer: () => {
      const t = scene.time.now;
      liste.forEach((p, i) => {
        // Pas tous en même temps : un petit décalage, comme une vraie volée.
        p.t0 = t + i * 60;
        envoler(p, t + i * 60);
      });
    },
  };
}

/* ------------------------------------------------------------------------------------------ */
/* Écureuil                                                                                     */
/* ------------------------------------------------------------------------------------------ */

function dessinerEcureuil(scene: Phaser.Scene): {
  corps: Phaser.GameObjects.Container;
  queue: Phaser.GameObjects.Graphics;
  tete: Phaser.GameObjects.Container;
} {
  const ROUX = 0xd9824a;
  const CLAIR = 0xf4cfa6;
  const queue = scene.add.graphics();
  queue.fillStyle(ROUX, 1);
  queue.lineStyle(3, ENCRE, 1);
  const pts = [
    { x: 0, y: 0 },
    { x: 14, y: -6 },
    { x: 22, y: -22 },
    { x: 18, y: -40 },
    { x: 6, y: -46 },
    { x: 0, y: -36 },
    { x: 8, y: -24 },
    { x: 4, y: -10 },
  ];
  queue.fillPoints(pts, true);
  queue.strokePoints(pts, true, true);
  queue.setPosition(8, 4);
  const g = scene.add.graphics();
  g.fillStyle(ROUX, 1);
  g.lineStyle(3, ENCRE, 1);
  g.fillEllipse(0, 2, 22, 26);
  g.strokeEllipse(0, 2, 22, 26);
  g.fillStyle(CLAIR, 1);
  g.fillEllipse(-2, 5, 11, 15);
  // Petites pattes qui tiennent une noisette.
  g.fillStyle(0x9a5b2e, 1);
  g.fillCircle(-6, -2, 4);
  g.lineStyle(2, ENCRE, 1);
  g.strokeCircle(-6, -2, 4);
  const tete = scene.add.container(-2, -14);
  const t = scene.add.graphics();
  t.fillStyle(ROUX, 1);
  t.lineStyle(3, ENCRE, 1);
  t.fillTriangle(-7, -6, -3, -16, 0, -6);
  t.strokeTriangle(-7, -6, -3, -16, 0, -6);
  t.fillTriangle(2, -6, 6, -16, 8, -5);
  t.strokeTriangle(2, -6, 6, -16, 8, -5);
  t.fillCircle(0, 0, 9);
  t.strokeCircle(0, 0, 9);
  t.fillStyle(CLAIR, 1);
  t.fillCircle(-4, 4, 4);
  t.fillStyle(ENCRE, 1);
  t.fillCircle(-3, -2, 1.8);
  t.fillCircle(-9, 3, 1.6);
  tete.add(t);
  const corps = scene.add.container(0, 0, [queue, g, tete]);
  return { corps, queue, tete };
}

function ecureuil(scene: Phaser.Scene, decor: Phaser.GameObjects.Image): Ambiance {
  // Sur la souche en haut à gauche, à côté du sapin (hors de la cour).
  const souche = versMonde(decor, 150, 480);
  const d = dessinerEcureuil(scene);
  d.corps.setPosition(souche.x, souche.y).setScale(1.15);
  d.corps.setSize(44, 60).setInteractive({ useHandCursor: true });
  let etat: 'assis' | 'fuite' | 'absent' | 'retour' = 'assis';
  let t0 = 0;
  let retour = 0;
  const fuir = (t: number): void => {
    if (etat !== 'assis') return;
    etat = 'fuite';
    t0 = t;
  };
  d.corps.on('pointerdown', () => fuir(scene.time.now));
  // Hors de l'écran, à gauche (il file se cacher derrière le sapin).
  const cache = { x: souche.x - 260, y: souche.y - 30 };
  surChaqueImage(scene, (t: number) => {
    if (!d.corps.active) return;
    const dt = t - t0;
    if (etat === 'assis') {
      d.corps.setPosition(souche.x, souche.y + Math.sin(t / 260) * 0.8);
      d.corps.setScale(1.15);
      // La queue frétille, la tête regarde à droite et à gauche par moments.
      d.queue.setRotation(Math.sin(t / 180) * 0.08 + (Math.sin(t / 1700) > 0.85 ? 0.25 : 0));
      const regard = Math.sin(t / 2300);
      d.tete.setRotation(regard > 0.6 ? 0.25 : regard < -0.6 ? -0.2 : 0);
    } else if (etat === 'fuite') {
      // Il file par petits bonds vers la gauche.
      const u = Math.min(1, dt / 520);
      d.corps.setScale(-1.15, 1.15);
      d.corps.setPosition(
        souche.x + (cache.x - souche.x) * u,
        souche.y + (cache.y - souche.y) * u - Math.abs(Math.sin(u * Math.PI * 3)) * 18,
      );
      if (u >= 1) {
        etat = 'absent';
        retour = t + 10000 + Math.random() * 8000;
        d.corps.setVisible(false);
      }
    } else if (etat === 'absent') {
      if (t > retour) {
        etat = 'retour';
        t0 = t;
        d.corps.setVisible(true);
      }
    } else {
      const u = Math.min(1, dt / 900);
      d.corps.setScale(1.15);
      d.corps.setPosition(
        cache.x + (souche.x - cache.x) * u,
        cache.y + (souche.y - cache.y) * u - Math.abs(Math.sin(u * Math.PI * 3)) * 14,
      );
      if (u >= 1) etat = 'assis';
    }
  });
  return { effrayer: () => fuir(scene.time.now) };
}

/* ------------------------------------------------------------------------------------------ */
/* Ballon de plage                                                                              */
/* ------------------------------------------------------------------------------------------ */

function ballonDePlage(scene: Phaser.Scene): Ambiance {
  const R = 26;
  // Sur la margelle de droite, au tiers de la hauteur : un côté du bassin, chez personne
  // (même calcul du bassin que `decorPiscine`).
  const haut = 92 + MONTEE;
  const bas = 1064 + DESCENTE;
  const place = { x: versEcran(1.03, 0).x - 11, y: haut + (bas - haut) * 0.34 };
  const ombre = scene.add.ellipse(place.x, place.y + R - 2, R * 1.8, 12, ENCRE, 0.22);
  const g = scene.add.graphics();
  // Six quartiers de couleur, un rond blanc au milieu, le tout cerclé d'encre.
  const couleurs = [0xf0544f, 0xffffff, 0xffd23f, 0xffffff, 0x4fa3e0, 0xffffff];
  couleurs.forEach((c, i) => {
    g.fillStyle(c, 1);
    g.slice(0, 0, R, (i * Math.PI) / 3, ((i + 1) * Math.PI) / 3, false);
    g.fillPath();
  });
  g.fillStyle(0xffffff, 1);
  g.fillCircle(0, 0, 6);
  g.lineStyle(3.5, ENCRE, 1);
  g.strokeCircle(0, 0, R);
  g.lineStyle(2, ENCRE, 1);
  g.strokeCircle(0, 0, 6);
  // Reflet fixe (il ne tourne pas avec le ballon).
  const reflet = scene.add.graphics();
  reflet.lineStyle(4, 0xffffff, 0.75);
  reflet.beginPath();
  reflet.arc(0, 0, R - 7, 3.6, 4.5);
  reflet.strokePath();
  const ballon = scene.add.container(place.x, place.y, [g, reflet]);
  ballon.setSize(R * 2.4, R * 2.4).setInteractive({ useHandCursor: true });

  let etat: 'pose' | 'roule' | 'retour' = 'pose';
  let t0 = 0;
  let depart = place.y;
  const ALLER = 120;
  const pousser = (t: number): void => {
    if (etat === 'roule') return;
    etat = 'roule';
    t0 = t;
    depart = ballon.y;
  };
  ballon.on('pointerdown', () => pousser(scene.time.now));

  // Il roule le long du bord, vers le bas : `y` est sa position sur la margelle.
  const placer = (y: number, saut = 0): void => {
    ballon.setPosition(place.x, y - saut);
    // Il roule sans glisser : l'angle suit la distance parcourue.
    g.setRotation(-(y - place.y) / R);
    ombre.setPosition(place.x, y + R - 2).setScale(1 - saut / 60);
  };
  const animer = (t: number): void => {
    if (!ballon.active) return;
    const dt = t - t0;
    if (etat === 'pose') {
      // Il se balance à peine, comme poussé par un courant d'air.
      placer(place.y + Math.sin(t / 700) * 1.5);
    } else if (etat === 'roule') {
      // Un petit bond, puis il roule le long du bord en ralentissant.
      const u = Math.min(1, dt / 900);
      const e = 1 - Math.pow(1 - u, 3);
      const saut = u < 0.3 ? Math.sin((u / 0.3) * Math.PI) * 18 : 0;
      placer(depart + (place.y + ALLER - depart) * e, saut);
      if (dt > 2600) {
        etat = 'retour';
        t0 = t;
        depart = ballon.y;
      }
    } else {
      // Il revient tout doucement à sa place.
      const u = Math.min(1, dt / 1800);
      const e = u < 0.5 ? 2 * u * u : 1 - Math.pow(-2 * u + 2, 2) / 2;
      placer(depart + (place.y - depart) * e);
      if (u >= 1) etat = 'pose';
    }
  };
  surChaqueImage(scene, animer);
  return { effrayer: () => pousser(scene.time.now) };
}

/** Pose la petite vie de la carte, s'il y en a une, au-dessus du décor et sous la cour. */
export function poserAmbiance(
  scene: Phaser.Scene,
  carte: string,
  decor: Phaser.GameObjects.Image | null,
): Ambiance {
  if ((window as unknown as { __sansAnimations?: boolean }).__sansAnimations) {
    return { effrayer: () => undefined };
  }
  if (carte === 'cour-premier-jour') return pigeons(scene);
  if (carte === 'piscine') return ballonDePlage(scene);
  if (carte === 'camp-scout' && decor) return ecureuil(scene, decor);
  return { effrayer: () => undefined };
}
