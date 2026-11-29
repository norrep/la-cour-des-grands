/**
 * Sons du jeu. Chaque son a son emplacement : un fichier pourra être branché plus tard dans
 * `FICHIERS_SONS`. En attendant, un petit bruitage synthétisé (provisoire) le remplace.
 */
import { avecVersion } from '../version';
import { vibrer } from './vibrations';

export type SonId =
  | 'bouton'
  | 'prise'
  | 'pose'
  | 'plaque'
  | 'gouter'
  | 'pioche'
  | 'glissade'
  | 'cpe'
  | 'infirmerie'
  | 'grandsFreres'
  | 'sonnerie'
  | 'victoire'
  /** On a perdu (contre l'ordinateur ou en ligne). */
  | 'defaite'
  | 'sifflet'
  | 'pendule'
  | 'passe'
  /** Le tour revient au joueur (DL.7). */
  | 'aToi'
  /** L'élève glissé passe au-dessus d'un îlot où il peut se poser (DX.8). */
  | 'survol';

/** Fichiers audio définitifs, ton « dessin animé » (DF.41). Les autres sons gardent leur bruitage provisoire. */
export const FICHIERS_SONS: Partial<Record<SonId, string>> = {
  pose: avecVersion('sons/pose.mp3'),
  gouter: avecVersion('sons/gouter.mp3'),
  plaque: avecVersion('sons/plaque.mp3'),
  grandsFreres: avecVersion('sons/grand-frere.mp3'),
  sifflet: avecVersion('sons/sifflet.mp3'),
  passe: avecVersion('sons/passe.mp3'),
  // Sons choisis par Clément dans les packs Kenney puis sur Freesound (CC0), DF.41.
  bouton: avecVersion('sons/bouton.mp3'),
  prise: avecVersion('sons/prise.mp3'),
  pioche: avecVersion('sons/pioche.mp3'),
  glissade: avecVersion('sons/glissade.mp3'),
  cpe: avecVersion('sons/puni.mp3'),
  pendule: avecVersion('sons/pendule.mp3'),
  // Sons Freesound (CC0) choisis par Clément, DF.41.
  infirmerie: avecVersion('sons/eternuement.mp3'),
  sonnerie: avecVersion('sons/sonnerie.mp3'),
  victoire: avecVersion('sons/victoire.mp3'),
};

/** Bruitages provisoires : suites de notes (fréquence en Hz, durée en s), forme d'onde. */
const BRUITAGES: Record<
  SonId,
  { notes: [number, number][]; onde: OscillatorType; volume: number }
> = {
  bouton: { notes: [[660, 0.04]], onde: 'triangle', volume: 0.12 },
  survol: { notes: [[1180, 0.025]], onde: 'triangle', volume: 0.06 },
  prise: {
    notes: [
      [420, 0.05],
      [560, 0.06],
    ],
    onde: 'triangle',
    volume: 0.15,
  },
  pose: {
    notes: [
      [300, 0.05],
      [220, 0.08],
    ],
    onde: 'sine',
    volume: 0.3,
  },
  plaque: {
    notes: [
      [140, 0.06],
      [90, 0.14],
    ],
    onde: 'square',
    volume: 0.18,
  },
  gouter: {
    notes: [
      [660, 0.07],
      [880, 0.07],
      [1320, 0.12],
    ],
    onde: 'triangle',
    volume: 0.18,
  },
  pioche: {
    notes: [
      [500, 0.05],
      [620, 0.05],
    ],
    onde: 'triangle',
    volume: 0.12,
  },
  glissade: {
    notes: [
      [900, 0.06],
      [700, 0.06],
      [500, 0.06],
      [350, 0.08],
    ],
    onde: 'sine',
    volume: 0.2,
  },
  cpe: {
    notes: [
      [392, 0.12],
      [330, 0.12],
      [262, 0.2],
    ],
    onde: 'square',
    volume: 0.1,
  },
  infirmerie: {
    notes: [
      [880, 0.08],
      [0, 0.04],
      [880, 0.08],
    ],
    onde: 'sine',
    volume: 0.15,
  },
  grandsFreres: {
    notes: [
      [262, 0.08],
      [330, 0.08],
      [392, 0.14],
    ],
    onde: 'square',
    volume: 0.1,
  },
  sonnerie: {
    notes: [
      [1200, 0.08],
      [1000, 0.08],
      [1200, 0.08],
      [1000, 0.08],
      [1200, 0.2],
    ],
    onde: 'square',
    volume: 0.08,
  },
  victoire: {
    notes: [
      [523, 0.1],
      [659, 0.1],
      [784, 0.1],
      [1047, 0.25],
    ],
    onde: 'triangle',
    volume: 0.2,
  },
  defaite: {
    notes: [
      [392, 0.18],
      [370, 0.18],
      [349, 0.18],
      [330, 0.4],
    ],
    onde: 'triangle',
    volume: 0.18,
  },
  sifflet: {
    notes: [
      [1500, 0.12],
      [0, 0.06],
      [1500, 0.2],
    ],
    onde: 'square',
    volume: 0.06,
  },
  pendule: { notes: [[1800, 0.03]], onde: 'square', volume: 0.06 },
  passe: {
    notes: [
      [523, 0.08],
      [784, 0.14],
    ],
    onde: 'triangle',
    volume: 0.12,
  },
  aToi: {
    notes: [
      [659, 0.07],
      [880, 0.07],
      [1047, 0.16],
    ],
    onde: 'triangle',
    volume: 0.12,
  },
};

let contexte: AudioContext | null = null;

/**
 * Sons des gestes répétés à chaque coup : leur hauteur change un peu à chaque fois (± 7 %), pour
 * que l'oreille ne se lasse pas (DX.9). Les sons longs (victoire, sifflet…) restent identiques.
 */
const VARIES: ReadonlySet<SonId> = new Set<SonId>([
  'bouton',
  'prise',
  'pose',
  'plaque',
  'glissade',
  'pioche',
  'survol',
  'gouter',
]);

function variation(id: SonId): number {
  return VARIES.has(id) ? 0.93 + Math.random() * 0.14 : 1;
}
let actifs = true;

export function activerSons(oui: boolean): void {
  actifs = oui;
}

/** Durée totale d'un bruitage provisoire, en secondes. */
export function dureeBruitage(id: SonId): number {
  return BRUITAGES[id].notes.reduce((t, [, d]) => t + d, 0);
}

/** Joue un son. Ne fait rien (sans erreur) si le son est coupé ou si l'audio est indisponible. */
export function jouerSon(id: SonId): void {
  // Les vibrations ont leur propre réglage : elles marchent aussi le son coupé (DX.1).
  vibrer(id);
  if (!actifs) return;
  try {
    const fichier = FICHIERS_SONS[id];
    const k = variation(id);
    if (fichier) {
      const audio = new Audio(fichier);
      if (k !== 1) {
        // La hauteur suit la vitesse (sinon le navigateur garderait la même note).
        (audio as HTMLAudioElement & { preservesPitch?: boolean }).preservesPitch = false;
        audio.playbackRate = k;
      }
      void audio.play().catch(() => undefined);
      return;
    }
    const Ctx =
      globalThis.AudioContext ??
      (globalThis as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
    if (!Ctx) return;
    contexte ??= new Ctx();
    if (contexte.state === 'suspended') void contexte.resume();
    const b = BRUITAGES[id];
    let t = contexte.currentTime;
    for (const [freq, duree] of b.notes) {
      if (freq > 0) {
        const osc = contexte.createOscillator();
        const gain = contexte.createGain();
        osc.type = b.onde;
        osc.frequency.setValueAtTime(freq * k, t);
        gain.gain.setValueAtTime(b.volume, t);
        gain.gain.exponentialRampToValueAtTime(0.001, t + duree);
        osc.connect(gain).connect(contexte.destination);
        osc.start(t);
        osc.stop(t + duree);
      }
      t += duree;
    }
  } catch {
    // Audio indisponible : le jeu continue en silence.
  }
}

/**
 * Bandes son des vidéos de pouvoir (DV.9).
 *
 * Un téléphone refuse le son d'une vidéo lancée sans geste récent du joueur : c'est le cas
 * de toutes les vidéos de l'adversaire, qui partaient donc muettes. La vidéo reste muette et sa
 * bande son, livrée à côté (même nom, en .m4a), passe par le contexte audio du jeu, débloqué
 * une fois pour toutes au premier toucher.
 */
const bandes = new Map<string, AudioBuffer>();
const bandesDemandees = new Set<string>();

function contexteAudio(): AudioContext | null {
  const Ctx =
    globalThis.AudioContext ??
    (globalThis as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
  if (!Ctx) return null;
  contexte ??= new Ctx();
  return contexte;
}

/** Débloque l'audio au premier toucher de l'écran (une seule fois). */
export function debloquerAudioAuPremierGeste(): void {
  if (typeof window === 'undefined') return;
  const debloquer = (): void => {
    try {
      const ctx = contexteAudio();
      if (ctx && ctx.state === 'suspended') void ctx.resume();
      // Un son vide joué pendant le geste finit de débloquer Safari.
      if (ctx) {
        const src = ctx.createBufferSource();
        src.buffer = ctx.createBuffer(1, 1, 22050);
        src.connect(ctx.destination);
        src.start(0);
      }
    } catch {
      // Audio indisponible.
    }
    window.removeEventListener('pointerdown', debloquer, true);
    window.removeEventListener('touchend', debloquer, true);
  };
  window.addEventListener('pointerdown', debloquer, true);
  window.addEventListener('touchend', debloquer, true);
}

/** L'adresse de la bande son d'une vidéo. */
export function bandeSonDe(urlVideo: string): string {
  return urlVideo.replace(/\.mp4$/, '.m4a');
}

/** Télécharge et décode la bande son de cette vidéo, une seule fois. */
export function chargerBandeSon(urlVideo: string): void {
  const url = bandeSonDe(urlVideo);
  if (bandesDemandees.has(url) || typeof fetch !== 'function') return;
  const ctx = contexteAudio();
  if (!ctx) return;
  bandesDemandees.add(url);
  fetch(url)
    .then((r) => (r.ok ? r.arrayBuffer() : Promise.reject(new Error(String(r.status)))))
    .then((donnees) => ctx.decodeAudioData(donnees))
    .then((buffer) => {
      bandes.set(url, buffer);
    })
    .catch(() => {
      bandesDemandees.delete(url);
    });
}

/**
 * Joue la bande son de cette vidéo, si elle est prête et si le son est actif. Renvoie de quoi
 * la couper (la vidéo est fermée avant la fin, par un toucher).
 */
export function jouerBandeSon(urlVideo: string): () => void {
  const rien = (): void => undefined;
  if (!actifs) return rien;
  const buffer = bandes.get(bandeSonDe(urlVideo));
  const ctx = contexte;
  if (!buffer || !ctx) return rien;
  try {
    if (ctx.state === 'suspended') void ctx.resume();
    const src = ctx.createBufferSource();
    src.buffer = buffer;
    src.connect(ctx.destination);
    src.start(0);
    return () => {
      try {
        src.stop();
      } catch {
        // Déjà finie.
      }
    };
  } catch {
    return rien;
  }
}

/** La bande son de cette vidéo est-elle prête ? */
export function bandeSonPrete(urlVideo: string): boolean {
  return bandes.has(bandeSonDe(urlVideo));
}
