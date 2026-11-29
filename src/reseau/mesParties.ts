/**
 * « Mes parties » (DM.4) : toutes les parties en ligne d'un joueur, rangées par ce qu'elles
 * attendent de lui. Pur : sert à l'écran, à l'accueil (le repère « à toi ») et aux tests.
 */
import type { VueJoueur } from './protocole';

/** Une partie finie reste dans la liste 3 jours, pour voir le résultat en revenant. */
export const DUREE_PARTIES_FINIES = 3 * 24 * 3600 * 1000;

/** Ce qu'une partie attend de ce joueur. */
export type EtatMaPartie =
  /** C'est à lui de jouer. */
  | 'a_toi'
  /** C'est à son ami (ou à l'ordi qui le remplace). */
  | 'a_lui'
  /** Il a ouvert la partie, son ami n'est pas encore arrivé. */
  | 'attente'
  /** L'ordi joue à sa place : il n'est pas revenu à temps. */
  | 'remplace'
  | 'finie';

export function etatMaPartie(v: VueJoueur): EtatMaPartie {
  if (v.statut === 'finie') return 'finie';
  if (v.statut === 'attente' || !v.etat) return 'attente';
  if (v.ordi === v.bande) return 'remplace';
  return v.etat.courant === v.bande ? 'a_toi' : 'a_lui';
}

const RANG: Record<EtatMaPartie, number> = {
  a_toi: 0,
  a_lui: 1,
  attente: 2,
  remplace: 3,
  finie: 4,
};

/**
 * Les parties à montrer : d'abord celles où c'est à lui (la plus pressée en premier), puis celles
 * où il attend son ami, puis les parties finies depuis peu (la plus récente en premier).
 */
export function trierMesParties(vues: readonly VueJoueur[], maintenant: number): VueJoueur[] {
  return vues
    .filter((v) => v.statut !== 'finie' || maintenant - (v.majLe ?? 0) <= DUREE_PARTIES_FINIES)
    .sort((a, b) => {
      const ea = etatMaPartie(a);
      const eb = etatMaPartie(b);
      if (ea !== eb) return RANG[ea] - RANG[eb];
      if (ea === 'a_toi') return (a.echeance ?? Infinity) - (b.echeance ?? Infinity);
      return (b.majLe ?? 0) - (a.majLe ?? 0);
    });
}

/**
 * Le nombre de parties où c'est à lui de jouer (le repère de l'accueil). Une partie en direct dont
 * le temps est passé ne compte pas : elle est perdue, et sera close à l'ouverture du menu.
 */
export function nombreATonTour(vues: readonly VueJoueur[], maintenant: number): number {
  return vues.filter(
    (v) =>
      etatMaPartie(v) === 'a_toi' &&
      (v.reglages.mode === 'correspondance' || v.echeance === null || v.echeance > maintenant),
  ).length;
}
