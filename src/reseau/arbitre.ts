/**
 * L'arbitre : la logique du serveur de parties en ligne, sans stockage ni réseau.
 * Chaque fonction prend une partie et renvoie la partie suivante (l'originale n'est pas touchée),
 * ou lève un `Refus`. Le stockage (Supabase) et les tests s'en servent de la même façon.
 */
import { COURS } from '../data/boards/index';
import { EQUIPES, signaturesPour, type EquipeId } from '../data/equipes';
import { choisirAction, type Niveau } from '../ia/joueur';
import {
  ActionIllegale,
  adversaire,
  chargerCour,
  creerPartie,
  graineVersEtat,
  jouer,
  type Action,
  type Bande,
  type Cour,
  type CourData,
  type EtatPartie,
} from '../engine/index';
import {
  Refus,
  type Demande,
  type EtatStocke,
  type Issue,
  type ModeEnLigne,
  type PartieServeur,
  type ReglagesEnLigne,
  type VueJoueur,
} from './protocole';
import { masquer } from './vue';

/** Temps par tour par défaut : 2 minutes (D7.3). */
export const DELAI_TOUR_DEFAUT = 120;
export const DELAI_TOUR_MIN = 30;
/** Une semaine : pour une partie « par correspondance ». */
export const DELAI_TOUR_MAX = 7 * 24 * 3600;
/** Chacun son tour : 24 h pour jouer son coup (DM.2). */
export const DELAI_CORRESPONDANCE = 24 * 3600;
/** Le niveau de l'ordi qui remplace un joueur pas revenu à temps (DM.3). */
export const NIVEAU_REMPLACANT: Niveau = 'moyen';

const cours = new Map<string, Cour>();

/** La cour compilée d'une carte (gardée en mémoire : elle ne change jamais). */
export function courDe(carte: string): Cour {
  let cour = cours.get(carte);
  if (!cour) {
    const data = COURS[carte];
    if (!data) throw new Refus('reglages_invalides', `Carte inconnue : ${carte}`);
    cour = chargerCour(data as CourData);
    cours.set(carte, cour);
  }
  return cour;
}

export function stocker(e: EtatPartie): EtatStocke {
  const { cour, ...reste } = e;
  return { ...reste, courId: cour.id };
}

export function restaurer(s: EtatStocke): EtatPartie {
  const { courId, ...reste } = s;
  return { ...reste, cour: courDe(courId) };
}

/** Vérifie et complète les réglages envoyés par un téléphone. */
export function validerReglages(r: Partial<ReglagesEnLigne>): ReglagesEnLigne {
  const carte = r.carte ?? 'cour-premier-jour';
  courDe(carte);
  const equipes = r.equipes ?? { rouge: 'ecoliers', bleu: 'ecoliers' };
  for (const b of ['rouge', 'bleu'] as const) {
    if (!(equipes[b] in EQUIPES)) throw new Refus('reglages_invalides', 'Équipe inconnue.');
  }
  const mode: ModeEnLigne = r.mode === 'correspondance' ? 'correspondance' : 'direct';
  const delai =
    r.delaiTour ?? (mode === 'correspondance' ? DELAI_CORRESPONDANCE : DELAI_TOUR_DEFAUT);
  if (!Number.isFinite(delai) || delai < DELAI_TOUR_MIN || delai > DELAI_TOUR_MAX) {
    throw new Refus('reglages_invalides', 'Temps par tour hors limites.');
  }
  return {
    carte,
    equipements: r.equipements ?? true,
    equipes: { rouge: equipes.rouge, bleu: equipes.bleu },
    delaiTour: Math.round(delai),
    mode,
  };
}

/** La partie se joue chacun son tour (sinon : en direct). */
export function correspondance(p: { reglages: ReglagesEnLigne }): boolean {
  return p.reglages.mode === 'correspondance';
}

/** L'hôte ouvre une partie et attend son ami. Il joue le camp rouge. */
export function ouvrirPartie(
  id: string,
  code: string,
  hote: string,
  reglages: Partial<ReglagesEnLigne>,
  maintenant: number,
  nom?: string,
): PartieServeur {
  return {
    id,
    code,
    reglages: validerReglages(reglages),
    statut: 'attente',
    joueurs: { rouge: hote },
    etat: null,
    version: 0,
    issue: null,
    echeance: null,
    creeLe: maintenant,
    majLe: maintenant,
    ...(nom ? { noms: { rouge: nom } } : {}),
  };
}

/**
 * L'ami arrive avec le code : la partie commence. La graine vient du serveur (jamais d'un
 * téléphone), ce qui rend le mélange des couloirs imprévisible pour les deux joueurs.
 */
export function rejoindrePartie(
  p: PartieServeur,
  invite: string,
  graine: number,
  maintenant: number,
  equipe?: EquipeId,
  nom?: string,
): PartieServeur {
  if (equipe !== undefined && !(equipe in EQUIPES)) {
    throw new Refus('reglages_invalides', 'Équipe inconnue.');
  }
  if (p.joueurs.rouge === invite || p.joueurs.bleu === invite) {
    throw new Refus('deja_dedans', 'Tu es déjà dans cette partie.');
  }
  if (p.statut !== 'attente' || p.joueurs.bleu) throw new Refus('partie_pleine');
  // L'invité choisit sa bande en arrivant (l'hôte n'a choisi que la sienne).
  const reglages = equipe
    ? { ...p.reglages, equipes: { ...p.reglages.equipes, bleu: equipe } }
    : p.reglages;
  const etat = creerPartie(courDe(p.reglages.carte), {
    graine,
    equipements: p.reglages.equipements,
    // Comme à l'écran : un pouvoir sans vrai choix s'applique tout seul (DF.40).
    pouvoirsAuto: true,
    // Chaque clan joue avec son rôle signature (DS.1).
    signatures: signaturesPour(reglages.equipes),
  });
  return {
    ...p,
    reglages,
    statut: 'en_cours',
    joueurs: { ...p.joueurs, bleu: invite },
    ...(nom ? { noms: { ...p.noms, bleu: nom } } : {}),
    etat: stocker(etat),
    version: p.version + 1,
    echeance: maintenant + p.reglages.delaiTour * 1000,
    majLe: maintenant,
  };
}

/** Le camp d'un compte dans la partie, ou un refus s'il n'y joue pas. */
export function bandeDe(p: PartieServeur, compte: string): Bande {
  if (p.joueurs.rouge === compte) return 'rouge';
  if (p.joueurs.bleu === compte) return 'bleu';
  throw new Refus('pas_joueur', 'Tu ne joues pas dans cette partie.');
}

function terminer(p: PartieServeur, issue: Issue, maintenant: number): PartieServeur {
  return {
    ...p,
    statut: 'finie',
    issue,
    echeance: null,
    version: p.version + 1,
    majLe: maintenant,
  };
}

function enCours(p: PartieServeur): EtatStocke {
  if (p.statut === 'finie') throw new Refus('finie', 'La partie est terminée.');
  if (p.statut !== 'en_cours' || !p.etat) throw new Refus('pas_commencee');
  return p.etat;
}

function jouerAction(
  p: PartieServeur,
  bande: Bande,
  action: Action,
  version: number,
  maintenant: number,
): PartieServeur {
  const etat = enCours(p);
  if (version !== p.version) {
    throw new Refus('version_perimee', 'La partie a changé entre-temps.');
  }
  if (etat.courant !== bande) throw new Refus('pas_ton_tour', 'Ce n’est pas ton tour.');
  if (p.ordi === bande) throw new Refus('remplace', 'L’ordi joue à ta place.');
  // Chacun son tour : tant que l'ordi n'a pas pris sa place, le retardataire peut encore jouer.
  if (p.echeance !== null && maintenant > p.echeance && !correspondance(p)) {
    throw new Refus('pas_ton_tour', 'Ton temps est écoulé.');
  }
  let suivant: EtatPartie;
  try {
    suivant = jouer(restaurer(etat), action);
  } catch (err) {
    if (err instanceof ActionIllegale) throw new Refus('coup_illegal', err.message);
    throw err;
  }
  const s = stocker(suivant);
  if (suivant.fin) {
    return terminer(
      { ...p, etat: s },
      { gagnant: suivant.fin.gagnant, raison: suivant.fin.raison },
      maintenant,
    );
  }
  // Le temps repart à chaque nouveau tour (pas à chaque choix d'un même coup).
  const nouveauTour = suivant.courant !== etat.courant;
  const q: PartieServeur = {
    ...p,
    etat: s,
    version: p.version + 1,
    echeance: nouveauTour ? maintenant + p.reglages.delaiTour * 1000 : p.echeance,
    majLe: maintenant,
  };
  // L'ordi remplace l'adversaire : il répond tout de suite.
  return q.ordi && suivant.courant === q.ordi ? jouerOrdi(q, maintenant) : q;
}

/**
 * L'ordi joue pour son camp jusqu'à ce que ce soit au joueur qui reste (ou jusqu'à la fin). Il ne
 * lit que ce que son camp a le droit de savoir (`ia/information.ts`). Son hasard vient de la
 * partie : rejouer la même demande donne le même coup.
 */
function jouerOrdi(p: PartieServeur, maintenant: number): PartieServeur {
  const camp = p.ordi;
  if (!camp || !p.etat) return p;
  let e = restaurer(p.etat);
  if (e.fin || e.courant !== camp) return p;
  let rng = graineVersEtat((p.etat.rng ^ (p.version * 2654435761)) >>> 0);
  for (let n = 0; !e.fin && e.courant === camp; n++) {
    // Garde-fou : un tour ne demande jamais autant d'actions.
    if (n > 200) throw new Error('L’ordi ne finit pas son tour.');
    const [action, suivant] = choisirAction(e, NIVEAU_REMPLACANT, rng);
    rng = suivant;
    e = jouer(e, action);
  }
  const s = stocker(e);
  if (e.fin) {
    return terminer(
      { ...p, etat: s },
      { gagnant: e.fin.gagnant, raison: e.fin.raison },
      maintenant,
    );
  }
  return {
    ...p,
    etat: s,
    version: p.version + 1,
    echeance: maintenant + p.reglages.delaiTour * 1000,
    majLe: maintenant,
  };
}

/**
 * Chacun son tour : le joueur dont c'est le tour n'est pas revenu à temps, et son adversaire
 * (`demandeur`) se manifeste. L'ordi prend sa place pour finir la partie (DM.3). Rend la partie
 * telle quelle si rien n'est à faire.
 */
export function relayerParOrdi(
  p: PartieServeur,
  demandeur: Bande,
  maintenant: number,
): PartieServeur {
  if (!correspondance(p) || p.statut !== 'en_cours' || !p.etat || p.ordi) return p;
  if (p.echeance === null || maintenant <= p.echeance) return p;
  const absent = p.etat.courant;
  if (absent === demandeur) return p;
  return jouerOrdi({ ...p, ordi: absent }, maintenant);
}

/** Traite une demande d'un joueur. */
export function traiter(
  p: PartieServeur,
  compte: string,
  demande: Demande,
  maintenant: number,
): PartieServeur {
  const bande = bandeDe(p, compte);
  // Le temps du tour est écoulé : la partie est close, quelle que soit la demande (un coup en
  // retard ne passe pas).
  const echue = verifierTemps(p, maintenant);
  if (echue !== p) return echue;
  // Chacun son tour : l'adversaire n'est pas revenu à temps, l'ordi prend sa place.
  const relayee = relayerParOrdi(p, bande, maintenant);
  if (relayee !== p) {
    if (demande.type !== 'abandonner') return relayee;
    p = relayee;
  }
  switch (demande.type) {
    case 'jouer':
      return jouerAction(p, bande, demande.action, demande.version, maintenant);
    case 'abandonner': {
      if (p.statut === 'finie') throw new Refus('finie');
      // Abandonner avant l'arrivée de l'ami : la partie est simplement fermée, sans gagnant.
      if (p.statut === 'attente') {
        return { ...p, statut: 'finie', version: p.version + 1, majLe: maintenant };
      }
      return terminer(p, { gagnant: adversaire(bande), raison: 'abandon' }, maintenant);
    }
    case 'reclamer':
      // Le temps n'est pas écoulé (sinon la partie serait déjà close, plus haut).
      enCours(p);
      throw new Refus('pas_encore', 'Le joueur a encore le temps de jouer.');
  }
}

/**
 * En direct : termine la partie si le joueur courant a laissé filer son temps. Chacun son tour, la
 * partie continue (voir `relayerParOrdi`).
 */
export function verifierTemps(p: PartieServeur, maintenant: number): PartieServeur {
  if (p.statut !== 'en_cours' || !p.etat || p.echeance === null || maintenant <= p.echeance) {
    return p;
  }
  if (correspondance(p)) return p;
  return terminer(p, { gagnant: adversaire(p.etat.courant), raison: 'temps' }, maintenant);
}

/** La partie telle que la voit un joueur. */
export function vuePour(p: PartieServeur, compte: string): VueJoueur {
  const bande = bandeDe(p, compte);
  return {
    id: p.id,
    code: p.code,
    version: p.version,
    reglages: p.reglages,
    statut: p.statut,
    bande,
    adversairePresent: Boolean(p.joueurs[adversaire(bande)]),
    // Une fois la partie finie, tout est montré : chacun peut voir la main de l'autre.
    etat: p.etat ? (p.statut === 'finie' ? p.etat : masquer(p.etat, bande)) : null,
    issue: p.issue,
    echeance: p.echeance,
    adversaire: p.noms?.[adversaire(bande)] ?? null,
    ordi: p.ordi ?? null,
    majLe: p.majLe,
  };
}
