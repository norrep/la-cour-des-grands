/**
 * Transitions entre les écrans (DX.2). Par défaut, « feuille qui glisse » : le nouvel écran arrive
 * de côté comme une feuille de papier posée sur l'ancien, un peu de travers, puis se cale.
 *
 * L'ancien écran est photographié et posé derrière le jeu ; c'est le jeu lui-même (le canevas)
 * qui glisse par-dessus, déjà sur le nouvel écran. Autres façons, pour comparer :
 * `?transition=fondu` (l'ancien écran s'efface) ou `?transition=aucune`.
 */
import Phaser from 'phaser';

type Facon = 'feuille' | 'fondu' | 'aucune';

const DUREE: Record<Facon, number> = { feuille: 480, fondu: 250, aucune: 0 };
/** Au-delà, on lance quand même (scène lente à se construire, erreur…). */
const ATTENTE_MAX = 4000;

let enCours = false;

function facon(): Facon {
  try {
    const demandee = new URLSearchParams(location.search).get('transition');
    if (demandee === 'fondu' || demandee === 'aucune' || demandee === 'feuille') return demandee;
  } catch {
    // Adresse illisible : la façon par défaut.
  }
  return 'feuille';
}

function sansAnimations(): boolean {
  if (typeof document === 'undefined') return true;
  if ((window as unknown as { __sansAnimations?: boolean }).__sansAnimations) return true;
  try {
    return window.matchMedia?.('(prefers-reduced-motion: reduce)').matches ?? false;
  } catch {
    return false;
  }
}

/** La photo de l'écran actuel, posée exactement à la place du jeu. */
function photo(scene: Phaser.Scene): Promise<HTMLImageElement | null> {
  return new Promise((fin) => {
    const garde = setTimeout(() => fin(null), 500);
    try {
      scene.game.renderer.snapshot((image) => {
        clearTimeout(garde);
        fin(image instanceof HTMLImageElement ? image : null);
      });
    } catch {
      clearTimeout(garde);
      fin(null);
    }
  });
}

function poser(image: HTMLImageElement, canevas: HTMLCanvasElement, devant: boolean): void {
  const r = canevas.getBoundingClientRect();
  Object.assign(image.style, {
    position: 'fixed',
    left: `${r.left}px`,
    top: `${r.top}px`,
    width: `${r.width}px`,
    height: `${r.height}px`,
    zIndex: devant ? '1000' : '0',
    pointerEvents: devant ? 'auto' : 'none',
  });
  document.body.appendChild(image);
}

/** Anime de 0 à 1 ; le temps avance d'au plus 34 ms par image, pour ne rien sauter si ça rame. */
function animer(duree: number, pas: (t: number) => void): Promise<void> {
  return new Promise((fin) => {
    let ecoule = 0;
    let precedent = -1;
    const image = (maintenant: number): void => {
      if (precedent >= 0) ecoule += Math.min(34, maintenant - precedent);
      precedent = maintenant;
      const t = Math.min(1, ecoule / duree);
      pas(t);
      if (t < 1) requestAnimationFrame(image);
      else fin();
    };
    requestAnimationFrame(image);
  });
}

/** Part en douceur, file au milieu, se pose en douceur : on voit bien la feuille arriver. */
const pose = (t: number): number => (t < 0.5 ? 4 * t * t * t : 1 - Math.pow(-2 * t + 2, 3) / 2);

/**
 * Passe à l'écran `cle`. Un second appel pendant la transition est ignoré (un double toucher ne
 * lance plus deux fois la partie).
 */
export function allerA(scene: Phaser.Scene, cle: string, donnees?: object): void {
  if (enCours) return;
  const f = facon();
  if (f === 'aucune' || sansAnimations()) {
    scene.scene.start(cle, donnees);
    return;
  }
  enCours = true;
  const game = scene.game;
  const canevas = game.canvas;
  const manager = scene.scene.manager;
  // Plus aucun toucher pendant la transition.
  const bloc = document.createElement('div');
  Object.assign(bloc.style, { position: 'fixed', inset: '0', zIndex: '1001' });
  document.body.appendChild(bloc);
  let image: HTMLImageElement | null = null;
  const styleAvant = {
    transform: canevas.style.transform,
    position: canevas.style.position,
    zIndex: canevas.style.zIndex,
    boxShadow: canevas.style.boxShadow,
  };
  void photo(scene)
    .then(
      (img) =>
        new Promise<void>((pret) => {
          image = img;
          if (img) poser(img, canevas, f === 'fondu');
          const garde = setTimeout(pret, ATTENTE_MAX);
          manager.getScene(cle)?.events.once(Phaser.Scenes.Events.CREATE, () => {
            clearTimeout(garde);
            // Avant la première image du nouvel écran : la feuille attend hors de l'écran.
            if (f === 'feuille' && img) {
              Object.assign(canevas.style, {
                position: 'relative',
                zIndex: '1',
                boxShadow: '-10px 0 0 rgba(29, 29, 27, 0.35)',
                transform: 'translateX(105%) rotate(6deg)',
              });
            }
            pret();
          });
          scene.scene.start(cle, donnees);
        }),
    )
    .then(() => {
      const img = image;
      if (!img) return;
      if (f === 'fondu') {
        return animer(DUREE.fondu, (t) => {
          img.style.opacity = String(1 - t);
        });
      }
      return animer(DUREE.feuille, (t) => {
        const v = pose(t);
        canevas.style.transform = `translateX(${(1 - v) * 105}%) rotate(${(1 - v) * 6}deg)`;
      });
    })
    .finally(() => {
      Object.assign(canevas.style, styleAvant);
      (image as HTMLImageElement | null)?.remove();
      bloc.remove();
      game.scale.updateBounds();
      enCours = false;
    });
}
