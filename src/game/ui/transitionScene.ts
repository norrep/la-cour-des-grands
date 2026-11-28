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

const DUREE: Record<Facon, number> = { feuille: 560, fondu: 250, aucune: 0 };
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

/**
 * La feuille : elle entre par la droite, penchée, pivote en se posant, dépasse à peine sa place
 * puis se cale, comme une feuille qu'on fait glisser sur la table.
 */
const FEUILLE: Keyframe[] = [
  { transform: 'translate(112%, 3%) rotate(10deg)', easing: 'cubic-bezier(0.22, 0.9, 0.3, 1)' },
  { offset: 0.72, transform: 'translate(-1.2%, 0) rotate(-1.4deg)', easing: 'ease-in-out' },
  { offset: 0.88, transform: 'translate(0.4%, 0) rotate(0.5deg)', easing: 'ease-out' },
  { transform: 'translate(0, 0) rotate(0deg)' },
];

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
    transformOrigin: canevas.style.transformOrigin,
  };
  let voile: HTMLDivElement | null = null;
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
                zIndex: '2',
                boxShadow: '-6px 10px 28px rgba(29, 29, 27, 0.45)',
                transform: FEUILLE[0]?.transform ?? '',
                transformOrigin: '50% 100%',
              });
              // L'ancien écran s'assombrit un peu sous la feuille qui arrive.
              voile = document.createElement('div');
              Object.assign(voile.style, {
                position: 'fixed',
                left: img.style.left,
                top: img.style.top,
                width: img.style.width,
                height: img.style.height,
                zIndex: '1',
                background: '#1d1d1b',
                opacity: '0',
                pointerEvents: 'none',
              });
              document.body.appendChild(voile);
            }
            // Deux images d'attente : les premières images d'un écran sont les plus lourdes.
            requestAnimationFrame(() => requestAnimationFrame(() => pret()));
          });
          scene.scene.start(cle, donnees);
        }),
    )
    .then(() => {
      const img = image;
      if (!img) return;
      // Animations confiées au navigateur (Web Animations) : elles restent fluides même quand le
      // jeu construit l'écran suivant au même moment.
      if (f === 'fondu') {
        return img
          .animate([{ opacity: 1 }, { opacity: 0 }], {
            duration: DUREE.fondu,
            easing: 'ease-out',
            fill: 'forwards',
          })
          .finished.then(() => undefined);
      }
      voile?.animate([{ opacity: 0 }, { opacity: 0.35 }], {
        duration: DUREE.feuille * 0.7,
        easing: 'ease-out',
        fill: 'forwards',
      });
      return canevas
        .animate(FEUILLE, { duration: DUREE.feuille, fill: 'forwards' })
        .finished.then(() => undefined);
    })
    .catch(() => undefined)
    .finally(() => {
      for (const a of canevas.getAnimations()) a.cancel();
      Object.assign(canevas.style, styleAvant);
      (image as HTMLImageElement | null)?.remove();
      (voile as HTMLDivElement | null)?.remove();
      bloc.remove();
      game.scale.updateBounds();
      enCours = false;
    });
}
