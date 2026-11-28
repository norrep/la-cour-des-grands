/**
 * Transitions entre les écrans (DX.2) : un « iris » de dessin animé. L'écran se referme en rond
 * sur le bouton touché, cerclé d'un trait d'encre tremblé et d'un liseré jaune, puis l'écran
 * suivant s'ouvre depuis le centre.
 *
 * Le rond est dessiné en SVG par-dessus le jeu (pas dans une scène Phaser) : il reste en place
 * pendant que la scène suivante se construit, sans aucun trou noir entre les deux.
 */
import Phaser from 'phaser';

const FERMETURE = 260;
const PAUSE = 70;
const OUVERTURE = 380;
/** Au-delà, on ouvre quand même (scène lente à se construire, erreur…). */
const ATTENTE_MAX = 4000;

const FOND = '#2b2340';
const ENCRE = '#1d1d1b';
const JAUNE = '#ffd84d';
const LISERE = 16;

const SVG = 'http://www.w3.org/2000/svg';

let enCours = false;

interface Point {
  x: number;
  y: number;
}

function sansAnimations(): boolean {
  if ((window as unknown as { __sansAnimations?: boolean }).__sansAnimations) return true;
  try {
    return window.matchMedia?.('(prefers-reduced-motion: reduce)').matches ?? false;
  } catch {
    return false;
  }
}

/** Là où le doigt vient de toucher (en pixels de la page), sinon le centre de l'écran. */
function pointDuDoigt(scene: Phaser.Scene): Point {
  const ev = scene.input?.activePointer?.event as (MouseEvent & TouchEvent) | undefined;
  const recent = ev && performance.now() - ev.timeStamp < 1000;
  const toucher = ev?.changedTouches?.[0];
  const x = toucher?.clientX ?? ev?.clientX;
  const y = toucher?.clientY ?? ev?.clientY;
  if (recent && x !== undefined && y !== undefined) return { x, y };
  return { x: window.innerWidth / 2, y: window.innerHeight / 2 };
}

/** Un rond au trait tremblé, comme tracé à la main (le trait « bout » un peu d'une image à l'autre). */
function rond(c: Point, r: number, graine: number): string {
  if (r <= 0) return '';
  const n = 40;
  let d = '';
  for (let i = 0; i <= n; i++) {
    const a = (i / n) * Math.PI * 2;
    const k =
      1 +
      0.018 * Math.sin(a * 3 + graine) +
      0.01 * Math.sin(a * 7 + graine * 1.7) +
      0.006 * Math.sin(a * 13);
    const ri = r * k + Math.min(3, r * 0.05) * Math.sin(a * 5 + graine * 2.3);
    d += `${i === 0 ? 'M' : 'L'}${(c.x + Math.cos(a) * ri).toFixed(1)},${(c.y + Math.sin(a) * ri).toFixed(1)}`;
  }
  return d + 'Z';
}

class Iris {
  private readonly svg: SVGSVGElement;
  private readonly fond: SVGPathElement;
  private readonly bande: SVGPathElement;
  private readonly traitDedans: SVGPathElement;
  private readonly traitDehors: SVGPathElement;

  constructor() {
    this.svg = document.createElementNS(SVG, 'svg');
    Object.assign(this.svg.style, {
      position: 'fixed',
      inset: '0',
      width: '100vw',
      height: '100dvh',
      zIndex: '1000',
      pointerEvents: 'auto',
      touchAction: 'none',
    });
    const chemin = (attrs: Record<string, string>): SVGPathElement => {
      const p = document.createElementNS(SVG, 'path');
      for (const [k, v] of Object.entries(attrs)) p.setAttribute(k, v);
      this.svg.appendChild(p);
      return p;
    };
    this.bande = chemin({ fill: JAUNE, 'fill-rule': 'evenodd' });
    this.fond = chemin({ fill: FOND, 'fill-rule': 'evenodd' });
    const trait = { fill: 'none', stroke: ENCRE, 'stroke-linejoin': 'round' };
    this.traitDedans = chemin({ ...trait, 'stroke-width': '6' });
    this.traitDehors = chemin({ ...trait, 'stroke-width': '5' });
    document.body.appendChild(this.svg);
  }

  dessiner(c: Point, r: number, graine: number): void {
    const w = window.innerWidth;
    const h = window.innerHeight;
    this.svg.setAttribute('viewBox', `0 0 ${w} ${h}`);
    const tout = `M-50,-50H${w + 50}V${h + 50}H-50Z`;
    const dedans = rond(c, r, graine);
    const dehors = rond(c, r + LISERE, graine + 0.6);
    this.bande.setAttribute('d', tout + dedans);
    this.fond.setAttribute('d', tout + dehors);
    this.traitDedans.setAttribute('d', dedans);
    this.traitDehors.setAttribute('d', dehors);
  }

  /** Anime le rayon de `de` à `a`. */
  animer(
    c: Point,
    de: number,
    a: number,
    duree: number,
    ease: (t: number) => number,
  ): Promise<void> {
    return new Promise((fin) => {
      // Le temps avance d'au plus 34 ms par image : si le téléphone rame (l'écran suivant se
      // construit), l'iris ralentit au lieu de sauter d'un coup à la fin.
      let ecoule = 0;
      let precedent = -1;
      const pas = (maintenant: number): void => {
        if (precedent >= 0) ecoule += Math.min(34, maintenant - precedent);
        precedent = maintenant;
        const t = Math.min(1, ecoule / duree);
        // Le trait « bout » : il change un peu toutes les 70 ms, comme un dessin animé image par image.
        this.dessiner(c, de + (a - de) * ease(t), Math.floor(ecoule / 70));
        if (t < 1) requestAnimationFrame(pas);
        else fin();
      };
      requestAnimationFrame(pas);
    });
  }

  retirer(): void {
    this.svg.remove();
  }
}

/** Rayon qui découvre tout l'écran depuis `c`. */
function rayonPlein(c: Point): number {
  const w = window.innerWidth;
  const h = window.innerHeight;
  return Math.hypot(Math.max(c.x, w - c.x), Math.max(c.y, h - c.y)) + LISERE + 20;
}

/** Part doucement, finit vite. */
const entree = (t: number): number => t * t;
const sortie = (t: number): number => 1 - Math.pow(1 - t, 3);

/**
 * Passe à l'écran `cle` avec l'iris. Un second appel pendant la transition est ignoré (un double
 * toucher ne lance plus deux fois la partie).
 */
export function allerA(scene: Phaser.Scene, cle: string, donnees?: object): void {
  if (enCours) return;
  if (sansAnimations() || typeof document === 'undefined') {
    scene.scene.start(cle, donnees);
    return;
  }
  enCours = true;
  const iris = new Iris();
  const depart = pointDuDoigt(scene);
  const manager = scene.scene.manager;
  void iris
    .animer(depart, rayonPlein(depart), 0, FERMETURE, entree)
    .then(() => new Promise<void>((r) => setTimeout(r, PAUSE)))
    .then(
      () =>
        new Promise<void>((pret) => {
          const cible = manager.getScene(cle);
          const garde = setTimeout(pret, ATTENTE_MAX);
          cible?.events.once(Phaser.Scenes.Events.CREATE, () => {
            clearTimeout(garde);
            // Une image de plus : le temps que la scène soit dessinée une première fois.
            requestAnimationFrame(() => pret());
          });
          scene.scene.start(cle, donnees);
        }),
    )
    .then(() => {
      const centre = { x: window.innerWidth / 2, y: window.innerHeight / 2 };
      return iris.animer(centre, 0, rayonPlein(centre), OUVERTURE, sortie);
    })
    .finally(() => {
      iris.retirer();
      enCours = false;
    });
}

/** Ouverture seule, au tout premier écran (après le chargement). */
export function ouvrirEcran(): void {
  if (sansAnimations() || typeof document === 'undefined' || enCours) return;
  enCours = true;
  const iris = new Iris();
  const centre = { x: window.innerWidth / 2, y: window.innerHeight / 2 };
  iris.dessiner(centre, 0, 0);
  void iris.animer(centre, 0, rayonPlein(centre), OUVERTURE + 120, sortie).finally(() => {
    iris.retirer();
    enCours = false;
  });
}
