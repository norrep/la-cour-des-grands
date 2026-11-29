/**
 * Vibrations du téléphone (DX.1) : un petit coup dans la main aux moments forts, calé sur les
 * sons du jeu. Seuls les téléphones qui savent vibrer depuis une page (Android) le font ; un
 * iPhone n'a pas cette fonction dans le navigateur, il vibrera dans l'appli des stores.
 */
import { lireVibrations } from './preferences';
import type { SonId } from './sons';

/** Motifs en millisecondes : vibre, pause, vibre… Les sons absents d'ici ne vibrent pas. */
export const MOTIFS: Partial<Record<SonId, number | number[]>> = {
  bouton: 8,
  survol: 6,
  prise: 10,
  pose: 18,
  glissade: 12,
  pioche: 10,
  gouter: [20, 40, 20],
  plaque: [35, 45, 70],
  grandsFreres: [30, 40, 30, 40, 50],
  cpe: [25, 50, 25],
  infirmerie: [20, 60, 20],
  sifflet: [40, 60, 40],
  aToi: [12, 70, 18],
  victoire: [40, 70, 40, 70, 140],
};

let actives = lireVibrations();

export function activerVibrations(oui: boolean): void {
  actives = oui;
}

/** Ce téléphone sait vibrer depuis la page. */
export function vibreurDisponible(): boolean {
  return typeof navigator !== 'undefined' && typeof navigator.vibrate === 'function';
}

/** Fait vibrer le téléphone pour ce moment du jeu, si c'est permis et possible (sans erreur sinon). */
export function vibrer(id: SonId): void {
  const motif = MOTIFS[id];
  if (!actives || motif === undefined || !vibreurDisponible()) return;
  try {
    navigator.vibrate(motif);
  } catch {
    // Vibreur refusé (pas encore de toucher sur la page…) : rien.
  }
}

/** Fait vibrer selon un motif donné (hors des sons du jeu), si c'est permis et possible. */
export function vibrerMotif(motif: number | number[]): void {
  if (!actives || !vibreurDisponible()) return;
  try {
    navigator.vibrate(motif);
  } catch {
    // Vibreur refusé : rien.
  }
}
