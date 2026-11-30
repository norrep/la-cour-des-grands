/**
 * Un skin est un jeu de visuels interchangeable pour les élèves. Il ne touche jamais aux règles :
 * le moteur ignore tout des skins, et le rendu passe toujours par le skin actif.
 * Pour ajouter un skin (par exemple vendu en boutique), il suffit d'écrire un objet `Skin`
 * et de l'inscrire dans `skins/index.ts`.
 */
import type Phaser from 'phaser';
import type { Bande, Eleve, RoleId } from '../../engine/index';
import type { CarteId } from '../../data/cartes';
import type { TenueId } from '../../data/equipes';
import type { PoseMarionnette } from '../ui/marionnette';

export type SkinId = 'cartoon' | 'classique';

export interface P {
  x: number;
  y: number;
}

/** Image à préparer au chargement : un SVG (dessiné par le code) ou un fichier. */
export interface TextureSkin {
  cle: string;
  svg?: string;
  url?: string;
}

/** Position des articulations du pantin à un instant donné (voir `ui/pantin.ts`). */
export interface Squelette {
  /** La main tenue par le joueur. */
  main: P;
  /** L'épaule du bras tenu. */
  epaule: P;
  /** Le cou (haut du tronc). */
  cou: P;
  /** Angle du tronc depuis la verticale (positif : le bas part vers la droite). */
  angle: number;
  /** Longueur du tronc, du cou aux hanches. */
  tronc: number;
  /** Point du corps : `d` le long du tronc depuis le cou, `cote` sur le côté. */
  le(d: number, cote: number): P;
  /** Bras libre : de l'épaule à la main. */
  brasLibre: [P, P];
  /** Jambes : de la hanche au pied. */
  jambes: [[P, P], [P, P]];
}

/** Dessin du pantin propre à un skin. */
export interface RenduPantin {
  /** Objets à mettre dans le conteneur du pantin, dans l'ordre d'affichage. */
  readonly objets: Phaser.GameObjects.GameObject[];
  dessiner(s: Squelette): void;
}

/**
 * Un élève entier qu'une mise en scène fait bouger elle-même (l'accueil) : pas d'animation
 * d'attente automatique, c'est l'appelant qui donne la pose à chaque image.
 */
export interface Acteur {
  /** Origine au milieu des pieds. */
  readonly objet: Phaser.GameObjects.Container;
  /** Hauteur de l'élève à l'écran, des pieds au haut de la tête. */
  readonly hauteur: number;
  poser(p: PoseMarionnette): void;
  /** Corps d'un seul morceau (ver) : il se plie tout entier, une tête trop penchée l'écrase. */
  readonly mou?: boolean;
}

export interface Skin {
  id: SkinId;
  /** Images à préparer avant d'afficher quoi que ce soit. */
  textures(): TextureSkin[];
  /** Images des élèves d'une équipe, à charger quand elle est choisie (DB.1). Facultatif. */
  texturesEquipe?(tenue: TenueId): TextureSkin[];
  /**
   * L'élève debout, centré sur son numéro. `taille` est la largeur de référence : celle d'un
   * jeton rond du skin classique.
   */
  eleve(
    scene: Phaser.Scene,
    bande: Bande,
    role: RoleId,
    taille: number,
  ): Phaser.GameObjects.Container;
  /**
   * Portrait pour les cartes du rang : tête et débardeur, tenant dans `largeur` × `hauteur`,
   * centré. Facultatif : sans lui, la carte montre l'élève entier.
   */
  buste?(
    scene: Phaser.Scene,
    bande: Bande,
    role: RoleId,
    largeur: number,
    hauteur: number,
  ): Phaser.GameObjects.Container;
  /**
   * L'élève posé sur la cour : son buste dans une pastille aux couleurs de sa bande, avec sa
   * valeur. Facultatif : sans elle, la cour montre l'élève entier.
   */
  pastille?(
    scene: Phaser.Scene,
    bande: Bande,
    role: RoleId,
    diametre: number,
  ): Phaser.GameObjects.Container;
  /**
   * L'élève entier, sans badge, animé par l'appelant. `taille` comme pour `eleve`. `triste` : le
   * visage triste de l'écran « PERDU… » (DW.9), quand le skin en a un pour ce rôle.
   */
  acteur(scene: Phaser.Scene, bande: Bande, role: RoleId, taille: number, triste?: boolean): Acteur;
  /** Le dessin de l'élève qu'on tient pendant qu'on le glisse (le seul où il est entier). */
  pantin(scene: Phaser.Scene, eleve: Eleve): RenduPantin;
  /**
   * Courte vidéo qui raconte le pouvoir d'un élève quand il se déclenche (chemin depuis la
   * racine du site). Facultatif : sans vidéo, le jeu montre le panneau habituel. L'élève y est
   * toujours seul, pour qu'une vidéo serve contre n'importe quel adversaire et n'importe quel skin.
   */
  videoPouvoir?(bande: Bande, role: RoleId): string | undefined;
  /**
   * Courte vidéo carrée du goûter n° `index` (ordre des régions de la cour : chocolat, biscuits,
   * bonbon, sucette), filmée sur fond crème. Facultatif : sans vidéo, le panneau habituel.
   * `haut` et `bas` : la couleur du fond de la vidéo en haut et en bas, pour la prolonger
   * jusqu'aux bords de l'écran sans cassure. `detouree` : la vidéo est deux fois plus haute que
   * large, l'image en haut et le masque de la gourmandise en bas (DU.11).
   */
  videoGouter?(
    index: number,
  ): { url: string; haut: number; bas: number; detouree?: boolean } | undefined;
  /**
   * Courte vidéo de victoire (DW.4) : le Grand de la bande plante son drapeau sur la cabane
   * prise (celle de la carte jouée : niche de la cour, vestiaire, tente), ou se goinfre de goûters. Jouée en case de BD sur la cour, fond manga déjà à la
   * couleur de la bande. Facultatif : sans vidéo, la transition passe directement à l'écran de fin.
   */
  videoVictoire?(
    bande: Bande,
    raison: 'cabane' | 'bonsPoints',
    carte?: CarteId,
  ): string | undefined;
  /** Courte vidéo de défaite (DW.7) : le Grand de la bande qui a perdu boude sous la pluie. */
  videoDefaite?(bande: Bande): string | undefined;
}
