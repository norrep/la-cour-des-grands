import { choisirEquipes, equipeDe, signaturesPour } from '../../data/equipes';
import Phaser from 'phaser';
import { COURS } from '../../data/boards/index';
import { TEXTES } from '../../data/textes';
import {
  actionsLegales,
  chargerCour,
  noeudsConnectes,
  pouvoirFacultatif,
  ciblesPossibles,
  gouterSurveille,
  ROLES,
  sommet,
  valeur,
  type Bande,
  type Cour,
  type CourData,
  type Eleve,
  type EtatPartie,
  type Evenement,
  estPlanque,
  type Action,
  type Option,
  type RoleId,
  type RaisonFin,
  ABSENTS_A_L_APPEL,
  EXEMPLAIRES_PAR_ROLE,
  RANG_DEPART_PREMIER,
  RANG_DEPART_SECOND,
  adversaire,
} from '../../engine/index';
import { apercu } from '../apercu';
import { cadreMangaRect, ombreCaseManga } from '../ui/fondManga';
import { calqueGourmandise, DEBORD_GOURMANDISE } from '../ui/gourmandiseDetouree';
import { ecranFin } from '../ui/ecranFin';
import { jouerTransitionFin } from '../ui/transitionFin';
import { DUREE_CONSEQUENCE, dureeAnimations, planAnimations, rondeParcourue } from '../sequence';
import {
  BAS,
  COULEURS,
  DROITE,
  GAUCHE,
  HAUT,
  HAUTEUR,
  LARGEUR,
  POLICE,
  POLICE_TITRE,
} from '../config';
import { alleesDuChemin } from '../chemins';
import {
  CINEMATIQUES_VIDEO_SEULE,
  cinematiquesPour,
  cinematiqueDuPouvoir,
  roleDuPouvoir,
  type Cinematique,
  type CinematiqueId,
} from '../cinematiques';
import { cibleConseil, NB_CONSEILS, prochainConseil, type ConseilId } from '../conseils';
import { Controleur } from '../controleur';
import { Ordi } from '../ordi';
import { ControleurEnLigne } from '../enLigne/controleurEnLigne';
import { ecrirePartieEnCours, serveurParties, serveurPret } from '../enLigne/session';
import type { EtapeEnLigne } from '../enLigne/etapes';
import { oublierPartie, sauverPartie } from '../reprise';
import { ciblesTuto, coupOrdiTuto, etatLecon, guideTuto, NB_LECONS, type Geste } from '../tuto';
import { TEXTES_TUTO } from '../../data/textesTuto';
import { bulleGuide, creerMain, onde } from '../ui/guideTuto';
import { ecrireTutoAFaire } from '../preferences';
import {
  centreRegion,
  noeudSous,
  positionNoeud,
  RANG,
  poseCarteRang,
  ZONE_COUR,
  type Point,
  DESCENTE,
  MONTEE,
  avecZonePunis,
  CENTRE_APPEL,
  PIOCHE_MIROIR,
  positionLieu,
  type Lieu,
  versEcran,
} from '../disposition';
import { nomGouter, phraseEvenement } from '../journal';
import { aide, tonFun, tutoPasse } from '../ton';
import { FUN } from '../../data/textesFun';
import { creerBadge } from '../ui/badge';
import { skinActif } from '../skins/index';
import { EVENEMENT_GESTE, poseRepos } from '../ui/marionnette';
import { creerBouton } from '../ui/bouton';
import { contourRect, contourRond, forme, graineDe, panneau } from '../ui/style';
import { ecrireConseils, lireSons } from '../preferences';
import {
  activerSons,
  bandeSonPrete,
  chargerBandeSon,
  jouerBandeSon,
  jouerSon,
  type SonId,
} from '../sons';
import { HAUTEUR_PRISE, PantinVisuel, VISEE } from '../ui/pantin';
import type { DonneesPartie } from './AccueilScene';
import { cleGouter, DECOR, ILLUSTRATIONS, PLATEAU } from './ChargementScene';
import { cadrer, decorPlein } from '../ui/ecran';
import {
  COULEURS_SURVEILLANT,
  empriseMedaillon,
  MedaillonSurveillant,
  SurveillantEnPied,
  type Reaction,
} from '../ui/surveillant';
import { visuelCarte, type VisuelCarte } from '../cartes';
import { choisirCarte } from '../../data/cartes';
import { effacerIncrustations, jouerIncrust } from '../ui/incrust';
import { prechargerVideos, videoEnMemoire } from '../videos';
import { couchesPiscinePretes, poserDecorPiscine } from '../ui/decorPiscine';
import { poserAmbiance, type Ambiance } from '../ui/ambiance';
import { allerA } from '../ui/transitionScene';
import { vibrer, vibrerMotif } from '../vibrations';

const RAYON_ILOT = 48;
/** Haut de la cour, à défaut de cabane en haut (fiche de la cour). */
const ZONE_HAUT_COUR = 100;
const TAILLE_BADGE = 70;
/** La pendule du bandeau du haut (DL.17) et la pastille « Au tour de… » juste dessous. */
const Y_HORLOGE = 44;
const RAYON_HORLOGE = 34;
const Y_PASTILLE_TOUR = 102;
/** Épaisseur du cadre à la couleur de l'équipe autour des cartes de la main (DL.15). */
const MARGE_CADRE = 8;
/** Hauteur du buste dans une carte de la main : la tête sort du haut de la carte. */
const HAUTEUR_BUSTE = RANG.hauteurCarte + 10;
/** Marque les cartes d'élève (main, loupe), pour les retrouver parmi les objets de l'écran. */
const CARTE_MAIN = 'carteMain';
/** Pastille d'un élève posé sur un îlot : un peu plus grande que l'îlot, la tête dépasse. */
const DIAMETRE_PASTILLE = 112;
const RAYON_DEPOT = 75;
/** Temps du doigt posé sur une carte avant que la loupe s'ouvre (ms). */
const DELAI_LOUPE = 220;
/** De combien la main descend pendant le tour d'en face. */
const DESCENTE_REPOS = 70;
const Y_ACTIONS = 1064 + DESCENTE;

/** Temps laissé pour voir un coup avant de passer le téléphone (ms). */
const DUREE_FIN_DE_TOUR = 900;
/** Annonce d'une arrivée : l'élève se ramasse en l'air avant de tomber (ms). */
const ANNONCE = 130;
/** La vidéo du pouvoir part une fois l'élève atterri (annonce + chute + écrasement, DV.7). */
const DELAI_VIDEO_POSE = 650;
/** Vol d'une carte du portail jusqu'au rang (ms). */
const DUREE_ARRIVEE_CARTE = 650;
/** Ombre de l'élève tenu : au sol, sous ses pieds, un peu à droite du doigt pour rester visible. */
const DECALAGE_OMBRE = { x: 34, y: -6 };

type Texte = Phaser.GameObjects.Text;

/** La partie à deux sur un même téléphone (étape 2 : formes simples). */
/** Piscine : décalage des goûters des coins vers l'eau libre, loin des élèves posés (DH.1). */
const DECALAGE_GOUTER_PISCINE = 105;

export class PartieScene extends Phaser.Scene {
  private ctrl!: Controleur;
  private cour!: Cour;
  private donnees!: DonneesPartie;
  /** Ce que montre la carte jouée : décor, îlots, cabanes, surveillant. */
  private visuel!: VisuelCarte;
  /** Tout ce qui est redessiné à chaque changement d'état. */
  private dyn!: Phaser.GameObjects.Container;
  /** Badge visible de chaque îlot (pour le faire trembler). */
  private badges = new Map<string, Phaser.GameObjects.Container>();
  /**
   * Le courant de la piscine pas encore montré : pour chaque îlot de l'anneau, l'îlot d'où vient
   * sa pile. Tant que le tourbillon n'a pas tourné, la pile reste dessinée là d'où elle vient,
   * puis elle suit le courant jusqu'à sa nouvelle bouée (demande de Clément).
   */
  private courantVu: Map<string, string> | null = null;
  /** Ce qui bouge avec chaque pile de l'anneau (l'élève et son compteur ×N), par îlot d'arrivée. */
  private piecesPile = new Map<string, Phaser.GameObjects.Components.Transform[]>();
  /** Surbrillances des cibles pendant un glisser-déposer. */
  private surbrillances: Phaser.GameObjects.GameObject[] = [];
  private departToboggan: string | null = null;
  /** Fiche d'information affichée à la place du journal (élève ou îlot touché). */
  private fiche: {
    titre: string;
    texte: string;
    ancre?: Point;
    /** Loupe (DL.3) : la fiche d'un élève montre sa carte en grand. */
    eleve?: Eleve;
    /** Pile dépliée (DL.5) : la fiche d'un îlot montre tous ses élèves. */
    pile?: string;
  } | null = null;
  /** Rang de la bande qui joue, juste avant son coup : les nouveaux venus y entrent en volant. */
  /** Rang avant le dernier coup, et d'où arrivent les nouveaux venus (portail par défaut). */
  private rangAvant: {
    bande: Bande;
    ids: Set<string>;
    origines: Map<string, Point>;
    /** Quand les cartes partent (après l’arrivée de l’élève qui a déclenché l’appel), en ms. */
    debut: number;
  } | null = null;
  private aideOuverte = false;
  /** En ligne : « Abandonner » touché une fois, on attend la confirmation. */
  private abandonDemande = false;
  /** Conseils pour débuter : actifs ou non, et déjà vus par chaque joueur. */
  private conseilsActifs = true;
  private conseilsVus: Record<Bande, Set<ConseilId>> = { rouge: new Set(), bleu: new Set() };
  /** Dernier tour où chaque joueur a lu un conseil de préparation. */
  private tourDernierConseil: Record<Bande, number> = { rouge: 0, bleu: 0 };
  /** Le conseil affiché, et l'état de la partie quand il est apparu (DN.1). */
  private conseilMontre: { id: ConseilId; signature: string } | null = null;
  /** Animations et cinématiques (coupées par les tests automatisés de l'écran). */
  private animations = true;
  /** Un coup vient de finir : on montre son effet avant l'écran « Passe le téléphone ». */
  private entreDeuxTours = false;
  /** La partie vient de se finir : la cour finit de jouer le coup avant l'écran de victoire. */
  private finEnAttente = false;
  private transitionFinJouee = false;
  /** L'écran de fin est déjà apparu (il ne rejoue pas son entrée à chaque redessin). */
  private finMontree = false;
  /** Fiche de la cour affichée au lancement, avant le premier « Passe le téléphone ». */
  private presentation = true;
  /**
   * Plus tard, en ligne : la fiche sert d'écran d'attente pendant qu'on cherche un adversaire
   * (le bouton laisse place à « On attend un adversaire… »).
   */
  private attenteAdversaire = false;
  private finDeTour: Phaser.Time.TimerEvent | null = null;
  /** Cinématiques en attente, jouées l'une après l'autre. */
  private cinematiques: Cinematique[] = [];
  private cinematiqueEnCours: Phaser.GameObjects.Container | null = null;
  private tweensCinematique = new Set<Phaser.Tweens.Tween>();
  /** Au dernier dessin, c'était à l'ordi (ou à l'ami) de jouer : pour le « À toi ! » (DL.7). */
  private etaitTourAdverse = false;
  /** La main est distribuée en animé au prochain dessin du rang (DX.3). */
  private distribuer = false;
  private ambiance: Ambiance = { effrayer: () => undefined };
  /** La main remonte du repos au prochain dessin du rang : le tour revient au joueur (DX.3). */
  private leverMain = false;
  /** Pouvoir dont la vidéo est passée à la pose : sa résolution, au coup suivant, ne la remontre
   * pas (DV.7). */
  private pouvoirDejaMontre: RoleId | null = null;
  /** Cases des cartables (pour y faire voler les goûters ramassés). */
  private cartables: Record<Bande, Point[]> = { rouge: [], bleu: [] };
  /** Boîte à goûters affichée de chaque bande : elle saute quand un goûter y tombe (DX.6). */
  private boitesGouter: Partial<
    Record<Bande, { boite: Phaser.GameObjects.Container; score: Texte; points: number; n: number }>
  > = {};
  /** Tour affiché par la pendule (pour faire avancer l'aiguille quand il change). */
  private tourHorloge = 0;
  /** Le médaillon du surveillant sur la cour (DS.1), pour le faire réagir et marcher. */
  private medaillon: MedaillonSurveillant | null = null;
  /** Le surveillant en pied pendant la présentation de la carte (DS.2). */
  private enPied: SurveillantEnPied | null = null;
  /** Le médaillon doit apparaître d'un bond (juste après la présentation). */
  private medaillonArrive = false;
  /** Place du médaillon pour chaque goûter (calculée une fois). */
  private placesMedaillon = new Map<string, Point>();
  /** Il saute de la présentation à sa place : le bouton ne répond plus. */
  private rangement = false;
  /** Tout ce qui dessine Mme Josiane sur la cour (ombre, marionnette, étiquette) : bouge avec elle. */
  private objetsJosiane: Phaser.GameObjects.GameObject[] = [];
  /** Le point où ces objets sont dessinés en ce moment (voir positionSurveillante). */
  private ancreJosiane: Point | null = null;
  /**
   * Où on la montre dans sa ronde tant que ses marches du coup ne sont pas finies
   * (`null` : là où le moteur la place).
   */
  private surveillanteVue: number | null = null;
  /** Ses marches lancées et pas encore finies. */
  private marchesEnCours = 0;
  /** Panneau de chaque lieu (portail, CPE), pour le faire rebondir quand un élève y arrive. */
  private panneauxLieux = new Map<string, Phaser.GameObjects.Container>();
  /** Goûters en train de voler vers le cartable (leurs cases restent vides jusqu'à l'arrivée). */
  private gouterEnVol: Record<Bande, number> = { rouge: 0, bleu: 0 };
  /** Partie en solo : l'ordinateur qui joue la bande bleue (`null` : partie à deux). */
  private ordi: Ordi | null = null;
  /** La bande dont le rang est affiché en bas de l'écran (pendant ce dessin). */
  private rangVisible: Bande | null = null;
  /** Prochain coup de l'ordi, programmé pour laisser voir le précédent. */
  private coupOrdi: Phaser.Time.TimerEvent | null = null;
  /** Partie en ligne : le contrôleur qui parle au serveur (`null` : partie sur ce téléphone). */
  private enLigne: ControleurEnLigne | null = null;
  /** Temps restant du tour, affiché dans le bandeau (partie en ligne). */
  private texteTemps: Texte | null = null;
  /** Dernière réclamation de victoire au temps (ms), pour ne pas en envoyer une par seconde. */
  private reclameLe = 0;
  /** Durée des animations du dernier coup joué (ms). */
  private dureeDernierCoup = 0;

  /** Tutoriel jouable (DJ.1) : la leçon en cours (`null` : une vraie partie). */
  private tuto: number | null = null;
  /** La carte d'ouverture de la leçon est affichée (on attend « C'est parti ! »). */
  private tutoIntro = false;
  /** La main du guide (cachée pendant qu'on glisse un élève). */
  private mainGuide: Phaser.GameObjects.Container | null = null;

  constructor() {
    super('partie');
  }

  init(donnees: DonneesPartie): void {
    this.donnees = donnees;
    // La carte et les équipes choisies avant la partie (DB.1, DB.5) ; la récré par défaut.
    const carte = donnees.carte ?? 'cour-premier-jour';
    choisirCarte(carte);
    choisirEquipes(donnees.equipes ?? { rouge: 'ecoliers', bleu: 'ecoliers' });
    // Les vidéos des deux équipes de cette partie passent en tête des téléchargements (DV.6).
    const skin = skinActif();
    const videosPartie = (['rouge', 'bleu'] as const).flatMap((b) =>
      [...ROLES.map(({ id }) => id), 'bagarreur' as const, 'teleporteur' as const].map((id) =>
        skin.videoPouvoir?.(b, id),
      ),
    );
    // Puis celles des goûters, et enfin celles de victoire (DW.4). Rien n'est plus téléchargé
    // au lancement du jeu : seulement les vidéos des équipes de la partie.
    for (let i = 0; i < 4; i++) videosPartie.push(skin.videoGouter?.(i)?.url);
    for (const b of ['rouge', 'bleu'] as const)
      for (const r of ['cabane', 'bonsPoints'] as const)
        videosPartie.push(skin.videoVictoire?.(b, r, carte));
    for (const b of ['rouge', 'bleu'] as const) videosPartie.push(skin.videoDefaite?.(b));
    prechargerVideos(videosPartie);
    // Leurs bandes son, jouées à part pour ne pas être coupées par le téléphone (DV.9).
    for (const url of videosPartie) if (url) chargerBandeSon(url);
    this.visuel = visuelCarte(carte);
    this.cour = chargerCour(COURS[carte] as CourData);
    const enLigne = donnees.enLigne?.etape === 'partie' ? donnees.enLigne : null;
    const serveur = serveurPret();
    this.enLigne =
      enLigne && serveur ? new ControleurEnLigne(this.cour, serveur, enLigne.vue) : null;
    this.ctrl =
      this.enLigne ??
      new Controleur(this.cour, {
        graine: donnees.graine,
        equipements: donnees.equipements,
        signatures: signaturesPour(donnees.equipes ?? { rouge: 'ecoliers', bleu: 'ecoliers' }),
      });
    // Une partie reprise là où on l'avait laissée (`reprise.ts`).
    if (!this.enLigne && donnees.reprise) {
      this.ctrl.etat = { ...donnees.reprise, cour: this.cour } as EtatPartie;
    }
    // Une leçon du tuto : sa cour toute prête, le joueur commence (DJ.1).
    this.tuto = !this.enLigne && donnees.tuto !== undefined ? donnees.tuto : null;
    this.tutoIntro = this.tuto !== null;
    this.mainGuide = null;
    if (this.tuto !== null) this.ctrl.etat = etatLecon(this.cour, this.tuto);
    this.texteTemps = null;
    this.reclameLe = 0;
    this.departToboggan = null;
    this.fiche = null;
    this.aideOuverte = false;
    this.abandonDemande = false;
    this.conseilsActifs = donnees.conseils && this.tuto === null;
    this.conseilsVus = { rouge: new Set(), bleu: new Set() };
    this.tourDernierConseil = { rouge: 0, bleu: 0 };
    this.conseilMontre = null;
    this.cinematiques = [];
    this.cinematiqueEnCours = null;
    this.entreDeuxTours = false;
    this.finEnAttente = false;
    this.transitionFinJouee = false;
    this.finMontree = false;
    this.surveillanteVue = null;
    this.marchesEnCours = 0;
    // En ligne, pas de fiche de la cour : la partie commence tout de suite (phase « jeu »), et le
    // surveillant doit être à sa place sur la cour dès le départ, sinon on ne voit que le rond
    // pointillé de son goûter (DR.12).
    // Une revanche (même carte, mêmes bandes) saute aussi la fiche : on la connaît déjà.
    this.presentation =
      !this.enLigne && !donnees.revanche && !donnees.reprise && this.tuto === null;
    this.enPied = null;
    this.placesMedaillon = new Map();
    this.medaillonArrive = !this.presentation;
    this.rangement = false;
    this.attenteAdversaire = false;
    this.tourHorloge = 0;
    // En solo, le joueur garde la bande rouge (en bas, D2.1) ; l'ordi joue la bleue.
    this.ordi = donnees.ordi ? new Ordi('bleu', donnees.ordi, donnees.graine) : null;
    this.coupOrdi = null;
    this.dureeDernierCoup = 0;
    this.animations = !(window as unknown as { __sansAnimations?: boolean }).__sansAnimations;
    activerSons(lireSons());
    // Accès de débogage, utilisé aussi par les tests automatisés de l'écran.
    (window as unknown as { __partie?: unknown }).__partie = {
      ctrl: this.ctrl,
      scene: this,
      actionsLegales,
      position: (id: string) => positionNoeud(this.cour, id),
    };
  }

  create(): void {
    cadrer(this);
    this.cameras.main.setBackgroundColor(COULEURS.fond);
    const decor = this.textures.exists(this.visuel.decor) ? this.visuel.decor : DECOR;
    this.ambiance = { effrayer: () => undefined };
    if (this.donnees.carte === 'piscine' && couchesPiscinePretes(this)) {
      poserDecorPiscine(this);
      this.ambiance = poserAmbiance(this, 'piscine', null);
    } else if (this.textures.exists(decor)) {
      const image = decorPlein(this.add.image(LARGEUR / 2, HAUTEUR / 2, decor));
      // La petite vie de la carte (DX.13), sur le décor et sous la cour.
      this.ambiance = poserAmbiance(this, this.donnees.carte ?? 'cour-premier-jour', image);
    }
    this.dyn = this.add.container(0, 0);
    // Un toucher bref ouvre la fiche ; il faut bouger un peu le doigt pour glisser.
    this.input.dragDistanceThreshold = 12;
    if (this.enLigne) this.brancherEnLigne(this.enLigne);
    // Partie lancée sans fiche de la cour (revanche, reprise, en ligne) : la main est distribuée.
    this.distribuer = !this.presentation && !this.tutoIntro;
    this.leverMain = false;
    this.rafraichir();
  }

  /** Partie en ligne : les coups de l'ami arrivent du serveur, le temps du tour s'écoule. */
  private brancherEnLigne(ctrl: ControleurEnLigne): void {
    // L'ordi remplaçait-il déjà l'ami à la dernière vue montrée ? (`ctrl.vue` est déjà la nouvelle.)
    let ordiAvant = ctrl.adversaireRemplace;
    ctrl.surChangement = (appliquer, animer) => {
      if (animer) {
        this.departToboggan = null;
        if (!this.agir(appliquer)) this.rafraichir();
      } else {
        appliquer();
        this.rafraichir(true);
      }
      if (ctrl.phase === 'fin') ecrirePartieEnCours(null);
      // Chacun son tour : l'ami n'est pas revenu à temps, l'ordi prend sa place (DM.3).
      if (!ordiAvant && ctrl.adversaireRemplace) {
        this.bulleEnLigne(TEXTES.enLigne.ordiArrive(ctrl.vue.adversaire), 4200);
      }
      ordiAvant = ctrl.adversaireRemplace;
    };
    ctrl.surErreur = (code) => this.bulleErreur(code);
    const arreter = ctrl.serveur.suivre(ctrl.vue.id, (v) => ctrl.recevoir(v));
    const horloge = this.time.addEvent({
      delay: 500,
      loop: true,
      callback: () => this.horlogeEnLigne(ctrl),
    });
    this.events.once(Phaser.Scenes.Events.SHUTDOWN, () => {
      arreter();
      horloge.remove();
    });
  }

  private horlogeEnLigne(ctrl: ControleurEnLigne): void {
    const echeance = ctrl.vue.echeance;
    if (ctrl.phase !== 'jeu' || echeance === null) return;
    const restant = Math.max(0, Math.ceil((echeance - Date.now()) / 1000));
    const correspondance = ctrl.correspondance;
    if (this.texteTemps?.active) {
      this.texteTemps.setText(TEXTES.enLigne.temps(restant));
      this.texteTemps.setColor(
        restant <= (correspondance ? 3600 : 15) ? COULEURS.texteRouge : COULEURS.texteSombre,
      );
    }
    // Le temps du tour est écoulé : on demande au serveur de clore la partie (il vérifie l'heure).
    // Les deux téléphones le font, pour que celui qui a laissé filer son temps le voie aussi.
    // Chacun son tour, seul celui qui attend le demande : l'ordi vient jouer pour l'absent.
    const reclamer = correspondance ? ctrl.tourAdverse && ctrl.vue.ordi == null : true;
    if (reclamer && restant === 0 && Date.now() - this.reclameLe > 5000) {
      this.reclameLe = Date.now();
      ctrl.reclamer().catch(() => undefined);
    }
  }

  /** Quitter une partie « chacun son tour » pour la liste de ses parties (elle continue). */
  private boutonMesParties(y: number, largeur = 260): void {
    this.ajouter(
      creerBouton(
        this,
        LARGEUR / 2,
        y,
        `‹ ${TEXTES.enLigne.plusTard}`,
        () => {
          const enLigne: EtapeEnLigne = { etape: 'parties' };
          allerA(this, 'enLigne', { ...this.donnees, enLigne });
        },
        { largeur, hauteur: largeur < 260 ? 64 : 60, taille: 22, couleur: 0xd7f0c0 },
      ),
    );
  }

  /** Un message bref en haut de l'écran (coup refusé, réseau coupé). */
  private bulleErreur(code: string): void {
    this.bulleEnLigne(TEXTES.enLigne.erreurs[code] ?? TEXTES.enLigne.erreurs.autre ?? '');
  }

  private bulleEnLigne(message: string, duree = 2600): void {
    const t = this.add
      .text(LARGEUR / 2, 170, message, {
        fontFamily: POLICE,
        fontSize: '24px',
        color: COULEURS.texteSombre,
        fontStyle: '700',
        backgroundColor: '#fff4dc',
        padding: { x: 16, y: 10 },
        align: 'center',
        wordWrap: { width: 560 },
      })
      .setOrigin(0.5)
      .setDepth(1100);
    this.time.delayedCall(duree, () => t.destroy());
  }

  /** Redessine tout l'écran à partir de l'état. La fiche ouverte est fermée, sauf demande. */
  rafraichir(garderFiche = false): void {
    if (!garderFiche) this.fiche = null;
    // Sur ce téléphone, la partie est gardée à chaque coup pour pouvoir la reprendre.
    if (!this.enLigne) {
      if (this.ctrl.phase === 'fin') oublierPartie();
      else if (!this.presentation && this.tuto === null) sauverPartie(this.donnees, this.ctrl.etat);
    }
    // En solo, pas de « Passe le téléphone » : le téléphone reste dans les mêmes mains.
    if (
      (this.ordi || this.enLigne) &&
      this.ctrl.phase === 'passe' &&
      !this.presentation &&
      !this.entreDeuxTours
    ) {
      this.ctrl.reprendre();
    }
    // Les animations du plateau s'arrêtent ; celles d'une cinématique continuent.
    for (const t of this.tweens.getTweens()) if (!this.tweensCinematique.has(t)) t.stop();
    // Leurs tweens arrêtés, les incrustations (nuage, réveil) resteraient figées (DB.7).
    effacerIncrustations(this);
    // Les pigeons survivent au redessin : on les sort du calque avant de le vider (DX.13).
    const perchoir = this.ambiance.perchoir;
    if (perchoir?.parentContainer) this.dyn.remove(perchoir);
    perchoir?.setVisible(false);
    this.dyn.removeAll(true);
    this.badges.clear();
    this.piecesPile.clear();
    this.surbrillances = [];
    this.rangVisible = null;

    this.dessinerCour();
    // Le contenu du bandeau du haut remonte vers le bord sur un écran allongé (pas son papier, qui
    // va déjà jusqu'au bord).
    const avantHud = this.dyn.length + 1;
    // Pendant la fiche de la cour, son bandeau remplace celui du jeu.
    const hud = !(this.presentation && this.ctrl.phase === 'passe');
    if (hud) this.dessinerHud();
    for (const o of this.dyn.list.slice(avantHud)) {
      const objet = o as unknown as { y: number };
      objet.y += MONTEE;
    }
    // Juste au-dessus du papier du bandeau (premier objet du HUD), sous tout le reste.
    // Pas pendant le tuto : la bulle de la leçon couvre le bandeau, ils seraient cachés dessous.
    if (hud && perchoir && this.tuto === null) this.dyn.addAt(perchoir.setVisible(true), avantHud);
    const adverse = this.ctrl.phase === 'jeu' && this.tourOrdi;
    if (this.etaitTourAdverse && !adverse && this.ctrl.phase === 'jeu') this.leverMain = true;
    // Plus de zone de notes : le rang reste toujours visible, et les explications viennent en
    // bulles près de ce qu'elles décrivent (demande de Clément).
    if (this.ctrl.phase === 'jeu' && this.tourOrdi) {
      // L'ordi joue : on garde son propre rang sous les yeux, rangé plus bas et passé, sans pouvoir
      // y toucher ; un bandeau et un cadre à la couleur d'en face disent que c'est son tour (DL.7).
      this.dessinerRang(this.bandeVue, false, true);
      const attente = this.enLigne
        ? this.enLigne.remplace
          ? TEXTES.enLigne.ordiToi
          : this.enLigne.adversaireRemplace
            ? TEXTES.enLigne.ordiPour(this.enLigne.vue.adversaire)
            : TEXTES.enLigne.tourAdverse(this.enLigne.vue.adversaire)
        : TEXTES.hud.ordiReflechit;
      this.bandeauTour(attente, this.bandeActive, true);
      // Chacun son tour : pas besoin d'attendre devant l'écran (DM.4).
      if (this.enLigne?.correspondance) this.boutonMesParties(RANG.y + 62);
      this.planifierOrdi();
    } else if (this.ctrl.phase === 'jeu' && this.enLigne?.envoi) {
      // Le coup est parti au serveur : on attend son résultat pour le montrer.
      this.dessinerRang(this.bandeVue, false, true);
      this.bandeauTour(TEXTES.enLigne.envoi, this.bandeVue, false);
    } else if (this.ctrl.phase === 'jeu') {
      this.dessinerActions();
      // Pendant un choix hors du rang, le rang reste visible mais ne se glisse pas.
      this.dessinerRang(this.bandeActive, !this.attenteHorsRang(), this.attenteHorsRang());
      this.bulleConsigne();
    }
    if (this.ctrl.phase === 'passe') {
      if (this.presentation) this.dessinerPresentation();
      else if (this.entreDeuxTours) this.dessinerFinDeTour();
      else this.dessinerPasse();
    }
    // Le rang d'en face : combien d'élèves l'adversaire a en main (demande de Clément).
    if (this.rangVisible) this.dessinerRangAdverse(this.rangVisible === 'rouge' ? 'bleu' : 'rouge');
    if (this.ctrl.phase === 'fin' && !this.finEnAttente) this.dessinerFin();
    if (this.fiche) this.dessinerFiche(this.fiche);
    if (this.aideOuverte) this.dessinerAide();
    else this.dessinerConseil();
    if (this.tuto !== null && !this.aideOuverte) this.dessinerTuto(this.tuto);
    // Le tour revient au joueur : un « À toi ! » bien visible (DL.7).
    if (this.etaitTourAdverse && !adverse && this.ctrl.phase === 'jeu') this.tamponAToi();
    this.etaitTourAdverse = adverse;
  }

  /**
   * Bandeau du tour, posé sur la main rangée (DL.7) : à la couleur de la bande qui joue. Pendant
   * le tour d'en face, un cadre de sa couleur borde aussi l'écran.
   */
  private bandeauTour(texte: string, bande: Bande, cadre: boolean): void {
    const couleur = equipeDe(bande).couleur;
    if (cadre) {
      const g = this.ajouter(this.add.graphics());
      g.lineStyle(14, couleur, 0.9);
      g.strokeRect(GAUCHE + 7, HAUT + 7, DROITE - GAUCHE - 14, BAS - HAUT - 14);
    }
    const y = RANG.y - 40;
    const t = this.add
      .text(0, 0, texte, {
        fontFamily: POLICE,
        fontSize: '30px',
        color: COULEURS.texteClair,
        fontStyle: '700',
        stroke: COULEURS.texteSombre,
        strokeThickness: 6,
      })
      .setOrigin(0.5);
    const l = Math.max(360, t.width + 60);
    const fond = this.add.graphics();
    forme(fond, contourRect(-l / 2, -38, l, 76, 24, graineDe(l, 17), 0.8), {
      remplissage: couleur,
      trait: 4,
      ombre: 5,
    });
    const c = this.ajouter(this.add.container(LARGEUR / 2, y, [fond, t]));
    c.setRotation(-0.02);
    // Il se balance doucement : quelqu'un est en train de jouer.
    this.tweens.add({
      targets: c,
      rotation: 0.02,
      duration: 900,
      yoyo: true,
      repeat: -1,
      ease: 'Sine.easeInOut',
    });
  }

  /** « À toi ! » : un tampon qui claque au-dessus de la main quand le tour revient (DL.7). */
  private tamponAToi(): void {
    jouerSon('aToi');
    const bande = this.bandeVue;
    const t = this.add
      .text(0, 0, TEXTES.hud.aToi, {
        fontFamily: POLICE,
        fontSize: '64px',
        color: COULEURS.texteSombre,
        fontStyle: '700',
      })
      .setOrigin(0.5);
    const l = t.width + 70;
    const fond = this.add.graphics();
    forme(fond, contourRect(-l / 2, -56, l, 112, 30, graineDe(l, 5), 0.9), {
      remplissage: COULEURS.jaune,
      trait: 5,
      ombre: 7,
    });
    const bord = this.add.graphics();
    bord.lineStyle(8, equipeDe(bande).couleur, 1);
    bord.strokeRoundedRect(-l / 2 + 10, -46, l - 20, 92, 22);
    const c = this.add
      .container(LARGEUR / 2, RANG.y - RANG.hauteurCarte / 2 - 40, [fond, bord, t])
      .setDepth(900)
      .setRotation(-0.06);
    if (!this.animations) {
      this.time.delayedCall(900, () => c.destroy());
      return;
    }
    c.setScale(0.2).setAlpha(0);
    this.tweenCinematique({
      targets: c,
      scale: 0.85,
      alpha: 1,
      duration: 260,
      ease: 'Back.easeOut',
    });
    this.tweenCinematique({
      targets: c,
      alpha: 0,
      y: c.y - 40,
      delay: 1000,
      duration: 300,
      onComplete: () => c.destroy(),
    });
  }

  private montrerFiche(
    titre: string,
    texte: string,
    ancre?: Point,
    extra: { eleve?: Eleve; pile?: string } = {},
  ): void {
    this.fiche = { titre, texte, ...(ancre ? { ancre } : {}), ...extra };
    this.rafraichir(true);
  }

  // -------------------------------------------------------------------------
  // Utilitaires
  // -------------------------------------------------------------------------

  private get etat() {
    return this.ctrl.etat;
  }

  private ajouter<T extends Phaser.GameObjects.GameObject>(o: T): T {
    this.dyn.add(o);
    return o;
  }

  private texte(
    x: number,
    y: number,
    contenu: string,
    taille: number,
    couleur: string = COULEURS.texteClair,
    options: Phaser.Types.GameObjects.Text.TextStyle = {},
  ): Texte {
    return this.ajouter(
      this.add.text(x, y, contenu, {
        fontFamily: POLICE,
        fontSize: `${taille}px`,
        color: couleur,
        ...options,
      }),
    );
  }

  /** Où vient d'être posé l'élève dont on montre le pouvoir : la case de BD va à côté (DU.9). */
  private lieuPouvoir: Point | null = null;

  private pos(id: string): Point {
    return positionNoeud(this.cour, id);
  }

  /** L'élève dessiné sur l'îlot `id` (avant le courant, c'est la pile qui va en partir). */
  private badgeSur(id: string): Phaser.GameObjects.Container | undefined {
    if (this.courantVu) {
      for (const [arrivee, depart] of this.courantVu) {
        if (depart === id) return this.badges.get(arrivee);
      }
    }
    return this.badges.get(id);
  }

  /** La bande dont c'est le coup. */
  private get bandeActive(): Bande {
    return this.etat.courant;
  }

  /** En solo, c'est au tour de l'ordi ; en ligne, à celui de l'ami. */
  private get tourOrdi(): boolean {
    if (this.enLigne) return this.enLigne.tourAdverse;
    return this.ordi !== null && this.ordi.doitJouer(this.etat);
  }

  /** La bande dont on montre le rang quand personne ne le touche (en solo : celle du joueur). */
  private get bandeVue(): Bande {
    if (this.enLigne) return this.enLigne.bande;
    return this.ordi ? this.ordi.humain : this.etat.courant === 'rouge' ? 'bleu' : 'rouge';
  }

  /**
   * Programme la prochaine action de l'ordi, une fois le coup précédent vu. Un tour de l'ordi
   * peut demander plusieurs actions (pose puis pouvoir) : chacune est jouée comme un toucher.
   */
  private planifierOrdi(): void {
    if (!this.ordi || this.coupOrdi) return;
    // Dans le tuto, l'ordi laisse le temps de lire la bulle du guide.
    const pause = this.tuto !== null ? 2600 : 750;
    const delai = this.animations ? Math.max(pause, this.dureeDernierCoup + 350) : 30;
    this.coupOrdi = this.time.delayedCall(delai, () => {
      this.coupOrdi = null;
      const ordi = this.ordi;
      if (!ordi || this.ctrl.phase !== 'jeu' || !this.tourOrdi) return;
      // L'aide est ouverte : on attend qu'elle soit fermée.
      if (this.aideOuverte) {
        this.planifierOrdi();
        return;
      }
      const action = this.tuto !== null ? coupOrdiTuto(this.etat) : ordi.prochaineAction(this.etat);
      const deuxieme = action.type === 'choisir' && action.option.type === 'poser';
      const jouer = (): void => {
        if (this.ctrl.phase !== 'jeu' || !this.tourOrdi) return;
        this.departToboggan = null;
        if (!this.agir(() => this.ctrl.jouer(action), deuxieme)) this.rafraichir();
      };
      // L'élève posé arrive au bout d'une main invisible, comme celui du joueur (DX.10).
      const pose =
        action.type === 'envoyer'
          ? { eleveId: action.eleveId, cible: action.cible }
          : action.type === 'choisir' && action.option.type === 'poser'
            ? { eleveId: action.option.eleveId, cible: action.option.cible }
            : null;
      const el = pose && this.etat.joueurs[ordi.bande].rang.find((x) => x.id === pose.eleveId);
      if (this.animations && pose && el) this.ordiTientEleve(el, pose.cible, jouer);
      else jouer();
    });
  }

  /**
   * L'ordi « tient » son élève (DX.10) : il sort de sa main en ballottant au bout d'une main
   * invisible, hésite un instant au-dessus de la cour, puis va se poser sur l'îlot choisi. On
   * voit ce que l'ordi joue avant que ça arrive.
   */
  private ordiTientEleve(el: Eleve, cible: string, suite: () => void): void {
    // Il part de la main de l'ordi : son petit paquet de cartes à côté de sa cabane
    // (`dessinerRangAdverse`), à défaut de sa pioche.
    const cabane = this.cour.cabanes[el.bande][0];
    const depart = cabane
      ? { x: this.pos(cabane).x + 106, y: this.pos(cabane).y + (el.bande === 'rouge' ? -20 : 0) }
      : positionLieu(this.cour, el.bande, 'portail');
    const arrivee = this.pos(cible);
    // Le doigt invisible : l'élève pend au-dessus, son milieu vise l'îlot (comme pour le joueur).
    const doigt = { x: depart.x, y: depart.y + VISEE };
    const fin = { x: arrivee.x, y: arrivee.y + VISEE };
    const pantin = new PantinVisuel(this, el, doigt.x, doigt.y);
    pantin.conteneur.setDepth(40);
    const ombre = this.add
      .ellipse(doigt.x + DECALAGE_OMBRE.x, doigt.y + DECALAGE_OMBRE.y, 84, 24, COULEURS.encre, 0.22)
      .setDepth(39);
    const suivre = (_t: number, delta: number): void => {
      pantin.suivre(doigt.x, doigt.y, Math.min(delta, 50) / 1000);
      ombre.setPosition(doigt.x + DECALAGE_OMBRE.x, doigt.y + DECALAGE_OMBRE.y);
    };
    this.events.on('update', suivre);
    jouerSon('prise');
    const finir = (): void => {
      this.events.off('update', suivre);
      pantin.destroy();
      ombre.destroy();
      suite();
    };
    // Un seul geste lent et continu (DX.10) : l'élève sort de la main en apparaissant, suit une
    // courbe qui monte un peu puis redescend, ralentit au-dessus de l'îlot et s'y pose en douceur.
    pantin.conteneur.setAlpha(0);
    ombre.setAlpha(0);
    this.tweenCinematique({ targets: [pantin.conteneur], alpha: 1, duration: 220 });
    this.tweenCinematique({ targets: [ombre], alpha: 1, duration: 220 });
    const au = { x: fin.x, y: fin.y - 34 };
    const ctrl = {
      x: (depart.x + au.x) / 2,
      y: Math.min(doigt.y, au.y) - 110,
    };
    const d0 = { ...doigt };
    this.tweenCinematique({
      targets: { v: 0 },
      v: 1,
      duration: 1150,
      ease: 'Sine.easeInOut',
      onUpdate: (tw) => {
        const v = (tw.targets[0] as { v: number }).v;
        const u = 1 - v;
        doigt.x = u * u * d0.x + 2 * u * v * ctrl.x + v * v * au.x;
        doigt.y = u * u * d0.y + 2 * u * v * ctrl.y + v * v * au.y;
      },
      onComplete: () => {
        this.tweenCinematique({
          targets: doigt,
          y: fin.y,
          x: fin.x,
          delay: 120,
          duration: 300,
          ease: 'Sine.easeInOut',
          onComplete: finir,
        });
      },
    });
  }

  /** Un choix est en cours et ne passe pas par le rang (tout sauf le Chouchou). */
  private attenteHorsRang(): boolean {
    const a = this.etat.attente;
    return a !== null && !(a.effet.type === 'pouvoir' && a.effet.role === 'chouchou');
  }

  private pointilles(
    g: Phaser.GameObjects.Graphics,
    a: Point,
    b: Point,
    trait = 12,
    espace = 10,
  ): void {
    const d = Math.hypot(b.x - a.x, b.y - a.y);
    const ux = (b.x - a.x) / d;
    const uy = (b.y - a.y) / d;
    for (let t = 0; t < d; t += trait + espace) {
      const t2 = Math.min(d, t + trait);
      g.lineBetween(a.x + ux * t, a.y + uy * t, a.x + ux * t2, a.y + uy * t2);
    }
  }

  // -------------------------------------------------------------------------
  // La cour
  // -------------------------------------------------------------------------

  /** Trois chevrons d'encre au milieu d'un sentier à sens unique, pointés de `a` vers `b`. */
  private flechesSensUnique(a: Point, b: Point): void {
    const g = this.ajouter(this.add.graphics());
    const ang = Math.atan2(b.y - a.y, b.x - a.x);
    const ux = Math.cos(ang);
    const uy = Math.sin(ang);
    const mx = (a.x + b.x) / 2;
    const my = (a.y + b.y) / 2;
    for (const k of [-1, 0, 1]) {
      const cx = mx + ux * k * 26;
      const cy = my + uy * k * 26;
      const pointe = { x: cx + ux * 12, y: cy + uy * 12 };
      const aile = (s: number) => ({
        x: cx - ux * 8 + Math.cos(ang + (s * Math.PI) / 2) * 14,
        y: cy - uy * 8 + Math.sin(ang + (s * Math.PI) / 2) * 14,
      });
      for (const [l, c] of [
        [12, COULEURS.encre],
        [6, COULEURS.jaune],
      ] as const) {
        g.lineStyle(l, c, 1);
        g.beginPath();
        g.moveTo(aile(1).x, aile(1).y);
        g.lineTo(pointe.x, pointe.y);
        g.lineTo(aile(-1).x, aile(-1).y);
        g.strokePath();
      }
    }
  }

  /**
   * Tracé d'une allée : un segment droit, sauf si elle frôle un autre îlot (raccourcis de la
   * piscine, DK.1) ; elle s'arrondit alors vers l'extérieur de la cour pour le contourner.
   */
  private trajetAllee(a: string, b: string): Point[] {
    const pa = this.pos(a);
    const pb = this.pos(b);
    const dx = pb.x - pa.x;
    const dy = pb.y - pa.y;
    const l2 = dx * dx + dy * dy;
    const frole = this.cour.ilots.some((id) => {
      if (id === a || id === b) return false;
      const p = this.pos(id);
      const t = ((p.x - pa.x) * dx + (p.y - pa.y) * dy) / l2;
      if (t <= 0.05 || t >= 0.95) return false;
      return Math.hypot(pa.x + t * dx - p.x, pa.y + t * dy - p.y) < 110;
    });
    if (!frole) return [pa, pb];
    const milieu = { x: (pa.x + pb.x) / 2, y: (pa.y + pb.y) / 2 };
    const centre = this.cour.ilots.reduce(
      (c, id) => ({
        x: c.x + this.pos(id).x / this.cour.ilots.length,
        y: c.y + this.pos(id).y / this.cour.ilots.length,
      }),
      { x: 0, y: 0 },
    );
    const l = Math.sqrt(l2);
    let nx = -dy / l;
    let ny = dx / l;
    if (nx * (milieu.x - centre.x) + ny * (milieu.y - centre.y) < 0) {
      nx = -nx;
      ny = -ny;
    }
    const bombe = l * 0.42;
    const ctrl = { x: milieu.x + nx * bombe, y: milieu.y + ny * bombe };
    const pts: Point[] = [];
    for (let i = 0; i <= 32; i++) {
      const t = i / 32;
      const u = 1 - t;
      pts.push({
        x: u * u * pa.x + 2 * u * t * ctrl.x + t * t * pb.x,
        y: u * u * pa.y + 2 * u * t * ctrl.y + t * t * pb.y,
      });
    }
    return pts;
  }

  /** Pointillés le long d'un tracé (droit ou courbe). */
  private pointillesTrajet(
    g: Phaser.GameObjects.Graphics,
    pts: Point[],
    trait = 12,
    espace = 10,
  ): void {
    if (pts.length === 2) {
      this.pointilles(g, pts[0] as Point, pts[1] as Point, trait, espace);
      return;
    }
    let reste = 0;
    let dessine = true;
    for (let i = 1; i < pts.length; i++) {
      let a = pts[i - 1] as Point;
      const b = pts[i] as Point;
      let d = Math.hypot(b.x - a.x, b.y - a.y);
      while (d > 0) {
        if (reste <= 0) {
          dessine = !dessine;
          reste = dessine ? trait : espace;
        }
        const pas = Math.min(reste, d);
        const f = pas / d;
        const c = { x: a.x + (b.x - a.x) * f, y: a.y + (b.y - a.y) * f };
        if (dessine) g.lineBetween(a.x, a.y, c.x, c.y);
        a = c;
        d -= pas;
        reste -= pas;
      }
    }
  }

  /** Raccourci de la piscine : une ligne d'eau, corde d'encre et bouchons jaunes et blancs (DK.2). */
  private ligneDEau(g: Phaser.GameObjects.Graphics, pts: Point[]): void {
    g.lineStyle(5, COULEURS.encre, 0.8);
    g.strokePoints(pts as Phaser.Types.Math.Vector2Like[], false);
    let acc = 0;
    let k = 0;
    for (let i = 1; i < pts.length; i++) {
      const a = pts[i - 1] as Point;
      const b = pts[i] as Point;
      const d = Math.hypot(b.x - a.x, b.y - a.y);
      const ang = Math.atan2(b.y - a.y, b.x - a.x);
      for (let t = (26 - acc) % 26; t < d; t += 26) {
        const x = a.x + ((b.x - a.x) * t) / d;
        const y = a.y + ((b.y - a.y) * t) / d;
        const r = 11;
        g.fillStyle(k % 2 === 0 ? 0xf2c23a : 0xffffff, 1);
        g.lineStyle(4, COULEURS.encre, 1);
        const c = Math.cos(ang);
        const sn = Math.sin(ang);
        const poly: Phaser.Types.Math.Vector2Like[] = [];
        for (let j = 0; j < 16; j++) {
          const th = (j / 16) * Math.PI * 2;
          const ex = Math.cos(th) * r * 1.15;
          const ey = Math.sin(th) * r * 0.85;
          poly.push({ x: x + ex * c - ey * sn, y: y + ex * sn + ey * c });
        }
        g.fillPoints(poly, true);
        g.strokePoints(poly, true);
        k++;
      }
      acc = (acc + d) % 26;
    }
  }

  private dessinerCour(): void {
    const e = this.etat;
    const g = this.ajouter(this.add.graphics());

    // Allées en pointillés d'encre, comme tracées à la craie grasse sur le goudron.
    for (const [a, b] of this.cour.allees) {
      const trajet = this.trajetAllee(a, b);
      // Les raccourcis de la piscine (allées courbes) sont des lignes d'eau (DK.2).
      if (trajet.length > 2) {
        this.ligneDEau(g, trajet);
        continue;
      }
      g.lineStyle(7, COULEURS.encre, 0.55);
      this.pointillesTrajet(g, trajet, 14, 10);
    }
    // Sentiers à sens unique (camp scout, DB.2) : des flèches dans le sens où l'on passe.
    for (const [i, depuis] of Object.entries(this.cour.sensUnique)) {
      const [a, b] = this.cour.allees[Number(i)] as [string, string];
      this.flechesSensUnique(this.pos(depuis), this.pos(depuis === a ? b : a));
    }

    // Chemin de chaque bande : un gros trait de couleur cerné d'encre.
    for (const b of ['rouge', 'bleu'] as const) {
      const segments = alleesDuChemin(e, b).map((i) => this.cour.allees[i] as [string, string]);
      for (const [largeur, couleur] of [
        [26, COULEURS.encre],
        [18, equipeDe(b).couleur],
      ] as const) {
        g.lineStyle(largeur, couleur, 1);
        for (const [a, c] of segments) {
          const pts = this.trajetAllee(a, c);
          if (pts.length === 2) {
            g.lineBetween(
              (pts[0] as Point).x,
              (pts[0] as Point).y,
              (pts[1] as Point).x,
              (pts[1] as Point).y,
            );
          } else {
            g.strokePoints(pts as Phaser.Types.Math.Vector2Like[], false);
          }
        }
      }
    }

    // Goûters, puis la surveillante qui en garde un.
    const garde = gouterSurveille(e);
    // Un goûter pris disparaît de la cour : il s'est envolé dans le cartable (DQ.8).
    this.cour.regions.forEach((r, i) => {
      if (e.regionsPrises[r.id]) return;
      const c = this.positionGouter(r.id);
      this.dessinerGouter(i, c.x, c.y, r.bonsPoints, r.id === garde);
    });

    for (const b of ['rouge', 'bleu'] as const) {
      for (const id of this.cour.cabanes[b]) this.dessinerCabane(id, b);
    }
    this.panneauxLieux.clear();
    for (const b of ['rouge', 'bleu'] as const) {
      this.dessinerPortail(b);
      // Zone des punis seulement là où une porte de la vie scolaire peut en faire revenir (DL.10).
      if (avecZonePunis(this.cour)) this.dessinerBureauCpe(b);
    }

    // Îlots : des pastilles molles au trait noir, avec leur nom sur une étiquette.
    const etiquettes: (() => void)[] = [];
    for (const id of this.cour.ilots) {
      const p = this.pos(id);
      const n = this.cour.noeuds[id];
      const special = e.equipements && n?.equipement;
      const dessin = n?.decor ? this.visuel.ilots[n.decor] : undefined;
      const pieceIlot =
        dessin && this.textures.exists(dessin)
          ? dessin
          : special
            ? PLATEAU.ilotSpecial
            : PLATEAU.ilot;
      if (this.textures.exists(pieceIlot)) {
        // Îlot illustré (phase 2) : une touffe d'herbe, jaune à étoile pour un îlot spécial.
        const im = this.add.image(p.x, p.y + 6, pieceIlot);
        im.setScale((RAYON_ILOT * 2.4) / 512);
        this.ajouter(im);
      }
      const gi = this.ajouter(this.add.graphics());
      if (this.textures.exists(pieceIlot)) gi.setVisible(false);
      forme(gi, contourRond(p.x, p.y, RAYON_ILOT, graineDe(p.x, p.y)), {
        remplissage: special ? COULEURS.ilotSpecial : COULEURS.ilot,
        ombre: 8,
        trait: 6,
      });
      // Liseré plus foncé à l'intérieur : la pastille a du volume, comme un gros bouton.
      gi.lineStyle(6, special ? 0xf0b440 : 0x7fcf72, 1);
      gi.strokeCircle(p.x, p.y + 3, RAYON_ILOT - 8);
      // Petit reflet clair, comme sur les dessins.
      gi.lineStyle(5, 0xffffff, 0.6);
      gi.beginPath();
      gi.arc(p.x, p.y, RAYON_ILOT - 10, Math.PI * 1.1, Math.PI * 1.4);
      gi.strokePath();
      // Illustration de l'équipement, posée sur l'îlot derrière l'élève.
      const illustration = special && n?.equipement ? ILLUSTRATIONS[n.equipement] : undefined;
      if (illustration && this.textures.exists(illustration)) {
        // Le dessin fait 648 × 550 pixels (marge des traits comprise) dans une texture de 1024 × 1024.
        const im = this.add.image(p.x, p.y + RAYON_ILOT * 0.35, illustration);
        im.setOrigin(324 / im.width, 550 / im.height).setScale((RAYON_ILOT * 1.8) / 648);
        this.ajouter(im);
      }
      // Seuls les îlots spéciaux ont un nom (demande de Clément) ; il passe devant les pieds.
      if (special) {
        etiquettes.push(() =>
          this.etiquette(
            p.x,
            p.y + RAYON_ILOT + 8,
            // Un élève assis sur le banc est planqué : l'étiquette le dit.
            estPlanque(e, id) ? `★ ${TEXTES.planque}` : `★ ${n?.nom ?? id}`,
            COULEURS.jaune,
          ),
        );
      }

      // Les élèves plaqués ne sont plus en mini-badges illisibles (DL.5) : la pastille « ×N »
      // dit la hauteur, et toucher la pile la déplie.

      const dessus = sommet(e, id);
      if (dessus) {
        // Le courant pas encore montré : la pile attend sur la bouée d'où elle vient.
        const depart = this.courantVu?.get(id);
        const q = depart ? this.pos(depart) : p;
        // Sur la cour, l'élève est en buste dans sa pastille ; on ne le voit entier qu'en main.
        const skin = skinActif();
        const badge = skin.pastille
          ? skin.pastille(this, dessus.bande, dessus.role, DIAMETRE_PASTILLE)
          : skin.eleve(this, dessus.bande, dessus.role, TAILLE_BADGE);
        badge.setPosition(q.x, q.y);
        this.ajouter(badge);
        this.badges.set(id, badge);
        const pieces: Phaser.GameObjects.Components.Transform[] = [badge];
        const hauteur = e.piles[id]?.length ?? 0;
        if (hauteur > 1) {
          const cg = this.ajouter(this.add.graphics());
          forme(cg, contourRond(q.x - 50, q.y + 38, 23, graineDe(q.x, q.y) + 3), {
            remplissage: COULEURS.papier,
            trait: 3,
            ombre: 3,
          });
          const compte = this.texte(q.x - 50, q.y + 38, `×${hauteur}`, 24, COULEURS.texteSombre, {
            fontStyle: '700',
          }).setOrigin(0.5);
          pieces.push(cg, compte);
        }
        if (depart) {
          for (const o of pieces)
            (o as unknown as Phaser.GameObjects.GameObject).setData('base', { x: o.x, y: o.y });
          this.piecesPile.set(id, pieces);
        }
      }
    }

    for (const poser of etiquettes) poser();
    this.dessinerSurveillante();
    if (!this.zonesTactiles()) this.zonesInformation();
  }

  /** Étiquette de papier au trait noir, centrée en x, posée sous le point donné. */
  private etiquette(x: number, y: number, contenu: string, fond: number): void {
    const t = this.texte(x, y + 3, contenu, 22, COULEURS.texteSombre, { fontStyle: '600' });
    t.setOrigin(0.5, 0);
    const l = t.width + 16;
    const h = t.height + 6;
    const g = this.add.graphics();
    forme(g, contourRect(x - l / 2, y, l, h, 10, graineDe(x, y), 0.8), {
      remplissage: fond,
      trait: 3,
      ombre: 3,
    });
    // L'étiquette passe sous son texte.
    this.dyn.addAt(g, this.dyn.getIndex(t));
  }

  /** En dehors des choix, toucher un îlot ou une cabane ouvre sa fiche. */
  private zonesInformation(): void {
    if (this.ctrl.phase !== 'jeu') return;
    for (const id of Object.keys(this.cour.noeuds)) {
      const p = this.pos(id);
      const cabane = this.cour.noeuds[id]?.type === 'cabane';
      const zone = this.ajouter(
        cabane
          ? this.add.rectangle(p.x, p.y - 15, 150, 100, 0xffffff, 0.001)
          : this.add.circle(p.x, p.y, RAYON_ILOT + 10, 0xffffff, 0.001),
      );
      zone.setInteractive();
      zone.on('pointerup', () => this.ficheNoeud(id));
    }
    // La surveillante : le goûter qu'elle garde, celui qu'elle gardera ensuite.
    const garde = gouterSurveille(this.etat);
    if (garde) {
      const m = this.positionSurveillante(garde);
      const zs = this.ajouter(this.add.circle(m.x, m.y - 10, 34, 0xffffff, 0.001));
      zs.setInteractive();
      zs.on('pointerup', () =>
        this.montrerFiche(
          TEXTES.surveillante,
          TEXTES.fiche.surveillante(nomGouter(this.cour, garde)),
          { x: m.x, y: m.y - 30 },
        ),
      );
    }
    // Goûters : toucher montre les îlots de la zone.
    for (const r of this.cour.regions) {
      if (this.etat.regionsPrises[r.id]) continue;
      const c = this.positionGouter(r.id);
      const zone = this.ajouter(this.add.circle(c.x, c.y, 34, 0xffffff, 0.001));
      zone.setInteractive();
      zone.on('pointerup', () => {
        const noms = r.ilots.map((id) => this.cour.noeuds[id]?.nom ?? id);
        const gardé = gouterSurveille(this.etat) === r.id;
        this.montrerFiche(
          TEXTES.regionTitre(nomGouter(this.cour, r.id), r.bonsPoints),
          `${TEXTES.region(r.bonsPoints, noms)}${gardé ? ` ${TEXTES.fiche.garde}` : ''}`,
          c,
        );
      });
    }
  }

  private ficheNoeud(id: string): void {
    const n = this.cour.noeuds[id];
    if (!n) return;
    const F = TEXTES.fiche;
    if (n.type === 'cabane' && n.bande) {
      this.montrerFiche(TEXTES.bandesTitre[n.bande], F.cabane(n.bande), this.pos(id));
      return;
    }
    const morceaux: string[] = [];
    if (this.etat.equipements && n.equipement) {
      morceaux.push(F.special + TEXTES.effetsEquipements[n.equipement]);
    }
    const pile = (this.etat.piles[id] ?? []).slice().reverse();
    const special = this.etat.equipements && n.equipement;
    // Un élève seul : sa carte à la loupe (DL.3). Une pile : dépliée (DL.5).
    const dessus = pile[0];
    if (pile.length === 1 && dessus) {
      const texte = [TEXTES.pouvoirs[dessus.role], ...morceaux].join(' ');
      this.montrerFiche(TEXTES.fiche.eleve(dessus.role, valeur(dessus.role)), texte, this.pos(id), {
        eleve: dessus,
      });
      return;
    }
    if (pile.length > 1) {
      this.montrerFiche(F.pileTitre(pile.length), morceaux.join(' '), this.pos(id), { pile: id });
      return;
    }
    morceaux.push(
      pile.length === 0
        ? aide(F.ilotVide, FUN.fiche.ilotVide, this.etat.tour)
        : F.pile(pile.map((el) => F.elevePile(el.role, el.bande, valeur(el.role)))),
    );
    this.montrerFiche(special ? n.nom : TEXTES.fiche.titreIlot, morceaux.join(' '), this.pos(id));
  }

  private dessinerCabane(id: string, bande: Bande): void {
    const p = this.pos(id);
    const cabaneCarte = this.visuel.cabane;
    if (cabaneCarte && this.textures.exists(cabaneCarte.image)) {
      // Cabane de la carte (vestiaire, tente) : neutre, les murs prennent la couleur de l'équipe.
      this.ajouter(this.add.image(p.x, p.y - 8, cabaneCarte.image).setScale(136 / 512));
      if (this.textures.exists(cabaneCarte.murs)) {
        const m = this.add.image(p.x, p.y - 8, cabaneCarte.murs).setScale(136 / 512);
        this.ajouter(m.setTint(equipeDe(bande).couleur));
      }
      // La forme de la bande (rond ou carré), lisible sans les couleurs.
      const g = this.ajouter(this.add.graphics());
      const graine = graineDe(p.x, p.y);
      forme(
        g,
        bande === 'rouge'
          ? contourRond(p.x + 40, p.y + 30, 11, graine)
          : contourRect(p.x + 29, p.y + 19, 22, 22, 3, graine, 0.5),
        { remplissage: COULEURS.papier, trait: 3 },
      );
      return;
    }
    const piece = bande === 'rouge' ? PLATEAU.cabaneRouge : PLATEAU.cabaneBleue;
    if (this.textures.exists(piece)) {
      const im = this.add.image(p.x, p.y - 8, piece);
      im.setScale(136 / 512);
      this.ajouter(im);
      // Les murs prennent la couleur de l'équipe qui joue ce camp (DB.1).
      const murs = bande === 'rouge' ? PLATEAU.mursRouge : PLATEAU.mursBleue;
      if (this.textures.exists(murs)) {
        const m = this.add.image(p.x, p.y - 8, murs).setScale(136 / 512);
        m.setTint(equipeDe(bande).couleur);
        this.ajouter(m);
      }
      // La forme de la bande est dans la fenêtre : ronde chez les rouges, carrée chez les bleus.
      return;
    }
    const g = this.ajouter(this.add.graphics());
    const couleur = equipeDe(bande).couleur;
    const graine = graineDe(p.x, p.y);
    // Murs, toit, porte : une cabane de bric et de broc au trait noir.
    forme(g, contourRect(p.x - 56, p.y - 22, 112, 62, 8, graine), {
      remplissage: couleur,
      ombre: 6,
    });
    forme(
      g,
      [
        { x: p.x - 72, y: p.y - 18 },
        { x: p.x + 70, y: p.y - 20 },
        { x: p.x + 2, y: p.y - 66 },
      ],
      { remplissage: COULEURS.papier, ombre: 5 },
    );
    forme(g, contourRect(p.x - 13, p.y + 2, 26, 38, 10, graine + 1, 0.6), {
      remplissage: 0x8a5a3b,
      trait: 3,
    });
    // Badge de forme de la bande (rond ou carré), lisible sans les couleurs.
    const forme2 =
      bande === 'rouge'
        ? contourRond(p.x - 34, p.y + 6, 10, graine + 2)
        : contourRect(p.x - 44, p.y - 4, 20, 20, 3, graine + 2, 0.5);
    forme(g, forme2, { remplissage: COULEURS.papier, trait: 3 });
    forme(g, contourRect(p.x + 22, p.y - 6, 22, 20, 3, graine + 3, 0.5), {
      remplissage: 0xbfe4ff,
      trait: 3,
    });
  }

  /** Panneau de papier d'un lieu, avec son titre sur une étiquette ; toucher ouvre sa fiche. */
  private panneauLieu(
    bande: Bande,
    lieu: Lieu,
    titre: string,
    fiche: () => void,
  ): Phaser.GameObjects.Container {
    const p = positionLieu(this.cour, bande, lieu);
    const c = this.add.container(p.x, p.y);
    const g = this.add.graphics();
    const graine = graineDe(p.x, p.y);
    const illustre = true;
    // Lieu illustré (DF.32) : l'image seule, en grand, sans carte de papier autour.
    if (!illustre) {
      forme(g, contourRect(-62, -34, 124, 76, 14, graine), {
        remplissage: COULEURS.papier,
        ombre: 5,
        trait: 4,
      });
    }
    // Pioche du bas en miroir du rond « +2 copains » : étiquette en ruban dessous (DL.12).
    const miroir = bande === 'rouge' && lieu === 'portail';
    const yTitre = miroir ? 66 : illustre ? -58 : -36;
    const t = this.add
      .text(0, yTitre, titre, {
        fontFamily: POLICE,
        fontSize: '21px',
        color: COULEURS.texteSombre,
        fontStyle: '700',
      })
      .setOrigin(0.5);
    const e = this.add.graphics();
    forme(e, contourRect(-t.width / 2 - 10, yTitre - 15, t.width + 20, 30, 12, graine + 1, 0.6), {
      remplissage: equipeDe(bande).couleur,
      trait: 3,
    });
    c.add([g, e, t]);
    c.setRotation(
      illustre ? 0 : (bande === 'rouge' ? 1 : -1) * (lieu === 'portail' ? -0.04 : 0.04),
    );
    c.setSize(124, illustre ? 120 : 90);
    if (miroir) c.setScale(PIOCHE_MIROIR.echelle);
    if (this.ctrl.phase === 'jeu') {
      c.setInteractive({ useHandCursor: true });
      c.on('pointerup', fiche);
    }
    this.ajouter(c);
    this.panneauxLieux.set(`${bande}:${lieu}`, c);
    return c;
  }

  /** Pastille de nombre d'un lieu illustré (copains au portail, punis à la CPE). */
  private compteurLieu(
    x: number,
    y: number,
    texte: string,
    bande: Bande,
  ): Phaser.GameObjects.Container {
    const t = this.add
      .text(0, 0, texte, {
        fontFamily: POLICE,
        fontSize: '24px',
        color: COULEURS.texteSombre,
        fontStyle: '700',
      })
      .setOrigin(0.5);
    const g = this.add.graphics();
    const l = Math.max(44, t.width + 18);
    forme(g, contourRect(-l / 2, -19, l, 38, 19, graineDe(x, l), 0.5), {
      remplissage: COULEURS.papier,
      trait: 3,
    });
    g.lineStyle(3, equipeDe(bande).couleur, 1);
    return this.add.container(x, y, [g, t]);
  }

  /** Les enrhumés du rang : un mouchoir avec leur nombre, au coin du portail. */
  private dessinerMalades(c: Phaser.GameObjects.Container, malades: number): void {
    if (malades === 0) return;
    const m = this.add.graphics();
    forme(m, contourRond(-46, 30, 17, graineDe(malades, 9)), { remplissage: 0xffffff, trait: 3 });
    m.fillStyle(0xe0503f, 1);
    m.fillRect(-50, 19, 8, 22);
    m.fillRect(-57, 26, 22, 8);
    const tm = this.add
      .text(-30, 44, `${malades}`, {
        fontFamily: POLICE,
        fontSize: '22px',
        color: COULEURS.texteSombre,
        fontStyle: '700',
        backgroundColor: '#ffffff',
        padding: { x: 3, y: 0 },
      })
      .setOrigin(0.5);
    c.add([m, tm]);
  }

  /** Un bonnet d'âne : cône de papier, oreilles grises, pompon et bandeau bleu. */
  private dessinerBonnetAne(g: Phaser.GameObjects.Graphics, x: number, y: number, k: number): void {
    const P = (px: number, py: number): { x: number; y: number } => ({
      x: x + px * k,
      y: y + py * k,
    });
    // Oreilles d'âne, longues et dressées, derrière le cône.
    for (const sens of [-1, 1]) {
      forme(
        g,
        [
          P(sens * 6, 6),
          P(sens * 16, -16),
          P(sens * 30, -36),
          P(sens * 38, -34),
          P(sens * 32, -12),
          P(sens * 16, 12),
        ],
        { remplissage: 0xb9b3c2, trait: 3 },
      );
      forme(g, [P(sens * 14, 2), P(sens * 30, -28), P(sens * 26, -8)], {
        remplissage: 0xf2b8c6,
        trait: 0,
      });
    }
    // Le cône, légèrement penché.
    forme(g, [P(4, -46), P(-24, 34), P(-14, 40), P(14, 42), P(26, 34)], {
      remplissage: 0xfffaf0,
      trait: 3.5,
      ombre: 4,
    });
    // Bandeau du bas.
    forme(g, [P(-21, 26), P(23, 26), P(26, 34), P(14, 42), P(-14, 40), P(-24, 34)], {
      remplissage: 0xa9bdf0,
      trait: 3,
    });
    // Pompon au sommet.
    g.fillStyle(COULEURS.jaune, 1);
    g.fillCircle(x + 4 * k, y - 47 * k, 6 * k);
    g.lineStyle(3, COULEURS.encre, 1);
    g.strokeCircle(x + 4 * k, y - 47 * k, 6 * k);
  }

  /**
   * Le rang de l'adversaire, à côté de sa cabane : des cartes vues de dos en éventail et leur
   * nombre. On voit combien d'élèves il a en main, pas lesquels.
   */
  /** Le dos d'une petite carte de la main d'en face, à la couleur de sa bande. */
  private dosDeCarte(bande: Bande, k: number): Phaser.GameObjects.Graphics {
    const g = this.add.graphics();
    forme(g, contourRect(-13, -36, 26, 36, 5, graineDe(k, 31), 0.5), {
      remplissage: equipeDe(bande).couleur,
      trait: 3,
      ombre: 2,
    });
    g.fillStyle(bande === 'rouge' ? 0xffd2c8 : 0xd5dcff, 1);
    g.fillRoundedRect(-8, -31, 16, 26, 3);
    return g;
  }

  /**
   * L'adversaire pioche (DX.15, demande de Clément) : on voit ses cartes, de dos, filer une à une
   * de sa pioche jusqu'à sa main (le petit paquet à côté de sa cabane), en tournant.
   */
  private cartesVersMainAdverse(bande: Bande, nombre: number): void {
    if (!this.animations || !this.rangVisible || this.rangVisible === bande) return;
    const cabane = this.cour.cabanes[bande][0];
    if (!cabane) return;
    const depart = positionLieu(this.cour, bande, 'portail');
    const p = this.pos(cabane);
    const arrivee = { x: p.x + 106, y: p.y + (bande === 'rouge' ? -20 : 0) + 14 };
    const hauteur = Math.min(
      140,
      50 + Math.hypot(arrivee.x - depart.x, arrivee.y - depart.y) * 0.25,
    );
    for (let k = 0; k < Math.min(nombre, 5); k++) {
      const carte = this.dosDeCarte(bande, k + 3)
        .setPosition(depart.x, depart.y)
        .setScale(1.5)
        .setAlpha(0)
        .setDepth(30);
      const tourne = (k % 2 === 0 ? 1 : -1) * Math.PI * 2;
      this.tweenCinematique({
        targets: { v: 0 },
        v: 1,
        delay: k * 160,
        duration: 520,
        ease: 'Sine.easeInOut',
        onStart: () => carte.setAlpha(1),
        onUpdate: (tw) => {
          const v = tw.getValue() ?? 0;
          carte.setPosition(
            depart.x + (arrivee.x - depart.x) * v,
            depart.y + (arrivee.y - depart.y) * v - Math.sin(v * Math.PI) * hauteur,
          );
          carte.setRotation(tourne * v).setScale(1.5 - 0.45 * v);
        },
        onComplete: () => {
          carte.destroy();
          if (k === 0) jouerSon('pose');
        },
      });
    }
  }

  private dessinerRangAdverse(bande: Bande): void {
    const cabane = this.cour.cabanes[bande][0];
    if (!cabane) return;
    const p = this.pos(cabane);
    const n = this.etat.joueurs[bande].rang.length;
    const c = this.add.container(p.x + 106, p.y + (bande === 'rouge' ? -20 : 0));
    const visibles = Math.min(3, n);
    for (let k = 0; k < visibles; k++) {
      const angle = (k - (visibles - 1) / 2) * 0.28;
      c.add(this.dosDeCarte(bande, k).setPosition(0, 14).setRotation(angle));
    }
    const t = this.add
      .text(0, 30, `×${n}`, {
        fontFamily: POLICE,
        fontSize: '28px',
        color: COULEURS.texteSombre,
        fontStyle: '700',
        stroke: '#fff6e4',
        strokeThickness: 6,
      })
      .setOrigin(0.5);
    c.add(t);
    c.setScale(1.05).setSize(64, 80);
    if (this.ctrl.phase === 'jeu') {
      c.setInteractive({ useHandCursor: true });
      c.on('pointerup', () =>
        this.montrerFiche(TEXTES.lieux.ficheRang(bande), TEXTES.lieux.texteRang(n), {
          x: c.x,
          y: c.y,
        }),
      );
    }
    this.ajouter(c);
  }

  /**
   * La pioche (DF.34) : les copains pas encore appelés, en paquet de cartes face cachée, comme
   * les cartes du rang. Le nombre est dans une pastille ; le paquet maigrit quand il se vide.
   */
  private dessinerPortail(bande: Bande): void {
    // Sur la fiche de la cour, les pioches n'ont rien à expliquer et le surveillant en pied
    // recouvrait celle du bas sur les petits écrans.
    if (this.presentation && this.ctrl.phase === 'passe') return;
    const j = this.etat.joueurs[bande];
    const n = j.couloir.length;
    const punisIci = avecZonePunis(this.cour) ? 0 : j.cpe.length;
    const c = this.panneauLieu(bande, 'portail', TEXTES.lieux.portail, () =>
      this.montrerFiche(
        TEXTES.lieux.fichePortail(bande),
        TEXTES.lieux.texteCouloir(n) +
          (punisIci > 0 ? ` ${TEXTES.lieux.textePunisPioche(punisIci)}` : ''),
        positionLieu(this.cour, bande, 'portail'),
      ),
    );
    const couleur = equipeDe(bande).couleur;
    const g = this.add.graphics();
    const epaisseur = n === 0 ? 0 : Math.min(4, Math.ceil(n / 4));
    const L = 56;
    const H = 80;
    if (n === 0) {
      // Pioche vide : juste l'emplacement en pointillés.
      g.lineStyle(3, COULEURS.encre, 0.5);
      for (let k = 0; k < 12; k += 2) {
        const t0 = k / 12;
        const t1 = (k + 1) / 12;
        const per = (t: number): [number, number] => {
          const d = t * 2 * (L + H);
          if (d < L) return [-L / 2 + d, -H / 2];
          if (d < L + H) return [L / 2, -H / 2 + d - L];
          if (d < 2 * L + H) return [L / 2 - (d - L - H), H / 2];
          return [-L / 2, H / 2 - (d - 2 * L - H)];
        };
        const [x0, y0] = per(t0);
        const [x1, y1] = per(t1);
        g.lineBetween(x0, y0, x1, y1);
      }
    }
    for (let k = epaisseur - 1; k >= 0; k--) {
      const dx = -k * 4;
      const dy = k * 4;
      const graine = graineDe(k, bande.length);
      forme(g, contourRect(dx - L / 2, dy - H / 2, L, H, 9, graine, 0.5), {
        remplissage: couleur,
        trait: 3,
        ombre: k === epaisseur - 1 ? 4 : 0,
      });
      if (k === 0) {
        // Dos de carte : un cadre clair et le goûter de la cour au centre.
        forme(g, contourRect(dx - L / 2 + 7, dy - H / 2 + 7, L - 14, H - 14, 6, graine + 1, 0.4), {
          remplissage: bande === 'rouge' ? 0xf4a29b : 0xa9bdf0,
          trait: 2,
        });
        g.fillStyle(0xffffff, 0.9);
        g.fillCircle(dx, dy - 4, 12);
        g.lineStyle(2.5, COULEURS.encre, 1);
        g.strokeCircle(dx, dy - 4, 12);
        g.fillStyle(COULEURS.encre, 1);
        g.fillCircle(dx - 4, dy - 6, 2);
        g.fillCircle(dx + 4, dy - 6, 2);
        g.lineStyle(2, COULEURS.encre, 1);
        g.beginPath();
        g.arc(dx, dy - 3, 5, 0.2, Math.PI - 0.2);
        g.strokePath();
      }
    }
    c.addAt(g, 0);
    c.add(this.compteurLieu(36, 34, `×${n}`, bande));
    this.dessinerMalades(c, j.infirmerie.length);
    if (punisIci > 0) {
      // En bas, le ruban « Pioche » est dessous : les punis passent au-dessus (DL.12).
      c.add(this.pastillePunis(punisIci).setY(bande === 'rouge' ? -60 : 66));
    }
  }

  /** Les punis comptés sous la pioche (DL.10) : une pastille rouge « N punis ». */
  private pastillePunis(n: number): Phaser.GameObjects.Container {
    const t = this.add
      .text(0, 0, TEXTES.lieux.punisPioche(n), {
        fontFamily: POLICE,
        fontSize: '22px',
        color: '#ffffff',
        fontStyle: '700',
      })
      .setOrigin(0.5);
    const g = this.add.graphics();
    const l = t.width + 22;
    forme(g, contourRect(-l / 2, -17, l, 34, 17, graineDe(n, 31), 0.5), {
      remplissage: 0xe8463c,
      trait: 3,
    });
    return this.add.container(0, 0, [g, t]);
  }

  /**
   * Les cartons rouges (DF.36) : les exclus, sous un carton rouge brandi. Les 3 derniers arrivés sont
   * en badges ; leur nombre est dans une pastille.
   */
  private dessinerBureauCpe(bande: Bande): void {
    const punis = this.etat.joueurs[bande].cpe;
    const c = this.panneauLieu(bande, 'cpe', TEXTES.lieux.cpe, () =>
      this.montrerFiche(
        TEXTES.lieux.ficheCpe(bande),
        TEXTES.lieux.texteCpe(punis.length),
        positionLieu(this.cour, bande, 'cpe'),
      ),
    );
    // Le carton rouge (DF.36), dessiné comme la carte de la pioche (même taille, même trait) pour
    // que les deux lieux pèsent pareil à l'écran (DP.3).
    const g = this.add.graphics();
    const L = 56;
    const H = 80;
    forme(g, contourRect(-L / 2, -H / 2, L, H, 9, graineDe(7, bande.length), 0.5), {
      remplissage: 0xe8463c,
      trait: 3,
      ombre: 4,
    });
    // Reflet de plastique brillant.
    g.fillStyle(0xffffff, 0.45);
    g.fillRoundedRect(-L / 2 + 8, -H / 2 + 8, 8, H - 30, 4);
    g.fillCircle(-L / 2 + 12, H / 2 - 13, 4);
    g.setRotation(-0.14);
    c.addAt(g, 0);
    // Les exclus (les 3 derniers) et leur nombre.
    punis.slice(-3).forEach((el, k) => {
      const b = creerBadge(this, el.bande, el.role, 22);
      b.setPosition(-30 + k * 18, 42);
      c.add(b);
    });
    c.add(this.compteurLieu(36, 34, `×${punis.length}`, bande));
  }

  /** Centre d'une zone, légèrement décalé pour ne pas gêner les allées. */
  private positionGouter(regionId: string): Point {
    const r = this.cour.regions.find((x) => x.id === regionId);
    if (!r) return { x: 0, y: 0 };
    // Goûter placé par le plan (piscine : sur le carrelage, entre la cabane et les deux îlots).
    if (r.gouter) return versEcran(r.gouter.x, r.gouter.y);
    const c = centreRegion(this.cour, r.ilots);
    // Piscine : entre deux îlots du bord, le goûter tombait sous les élèves posés (tête, pile
    // « ×2 », « Mot d'excuse ! », cible) ; il se pose dans l'eau libre vers le milieu (DH.1).
    if (this.cour.id === 'piscine' && r.ilots.length === 2) {
      const milieu = ZONE_COUR.x + ZONE_COUR.largeur / 2;
      return { x: c.x + Math.sign(milieu - c.x) * DECALAGE_GOUTER_PISCINE, y: c.y };
    }
    const decalage = r.id === 'haut' ? -18 : r.id === 'bas' ? -22 : 0;
    return { x: c.x, y: c.y + decalage };
  }

  /**
   * Où se tient la surveillante quand elle garde ce goûter : son médaillon (tête
   * comprise) tout près, mais jamais par-dessus le goûter ni son « +N » ; le dessin au
   * trait de secours, juste à côté.
   */
  private positionSurveillante(regionId: string): Point {
    const c = this.positionGouter(regionId);
    if (!this.textures.exists(this.visuel.surveillant.texture)) return { x: c.x + 42, y: c.y + 4 };
    const deja = this.placesMedaillon.get(regionId);
    if (deja) return deja;
    const em = empriseMedaillon();
    // Le goûter gardé : son rond pointillé (36) et sa pastille « +N » en haut à gauche, plus un
    // peu d'air pour qu'on le voie bien détaché.
    const air = 6;
    const gouter = { gauche: -50 - air, droite: 39 + air, haut: -48 - air, bas: 39 + air };
    const chevauche = (dx: number, dy: number): boolean =>
      dx + em.droite > gouter.gauche &&
      dx + em.gauche < gouter.droite &&
      dy + em.bas > gouter.haut &&
      dy + em.haut < gouter.bas;
    // Ce qu'il vaut mieux ne pas couvrir non plus : îlots et élèves, autres goûters, lieux.
    const obstacles: { p: Point; r: number }[] = [
      ...Object.keys(this.cour.noeuds).map((id) => ({ p: this.pos(id), r: 52 })),
      ...this.cour.regions
        .filter((r) => r.id !== regionId)
        .map((r) => ({ p: this.positionGouter(r.id), r: 40 })),
      ...(['rouge', 'bleu'] as const).flatMap((b) =>
        (['portail', 'cpe'] as const).map((l) => ({ p: positionLieu(this.cour, b, l), r: 40 })),
      ),
    ];
    const haut = HAUT + 120;
    const bas = ZONE_COUR.y + ZONE_COUR.hauteur;
    let meilleur: Point = { x: c.x, y: c.y + gouter.haut - em.bas };
    let score = -Infinity;
    // Dans 24 directions, on l'écarte juste assez pour dégager le goûter, puis un peu plus.
    for (let k = 0; k < 24; k++) {
      const a = (k / 24) * Math.PI * 2;
      const ux = Math.cos(a);
      const uy = Math.sin(a);
      let d = 0;
      while (d < 260 && chevauche(ux * d, uy * d)) d += 2;
      for (const plus of [0, 16, 32]) {
        const dist = d + plus;
        const p = { x: c.x + ux * dist, y: c.y + uy * dist };
        if (p.x + em.gauche < 6 || p.x + em.droite > LARGEUR - 6) continue;
        if (p.y + em.haut < haut || p.y + em.bas > bas) continue;
        // Distance de chaque obstacle au rectangle du médaillon, moins sa taille.
        const libre = Math.min(
          ...obstacles.map(({ p: o, r }) => {
            const ex = Math.max(p.x + em.gauche - o.x, 0, o.x - (p.x + em.droite));
            const ey = Math.max(p.y + em.haut - o.y, 0, o.y - (p.y + em.bas));
            return Math.hypot(ex, ey) - r;
          }),
        );
        // D'abord ne rien couvrir, ensuite rester près de son goûter ; au-dessus, c'est mieux.
        const s =
          Math.min(libre, 10) * 4 + Math.min(libre, 40) * 0.5 - dist * 0.6 + (uy < -0.5 ? 12 : 0);
        if (s > score) {
          score = s;
          meilleur = p;
        }
      }
    }
    this.placesMedaillon.set(regionId, meilleur);
    return meilleur;
  }

  /**
   * Le surveillant sur la cour : son médaillon (DS.1), tête et épaules dans une rosette, ou à
   * défaut un dessin au trait (robe lilas, chignon). Renvoie true pour le médaillon (alors
   * pas d'étiquette de nom : la cour est assez chargée).
   */
  private silhouette(x: number, y: number, alpha: number): boolean {
    const { texture, rig, id } = this.visuel.surveillant;
    if (this.textures.exists(texture)) {
      const m = new MedaillonSurveillant(this, texture, rig, id);
      m.racine.setPosition(x, y).setAlpha(alpha);
      this.ajouter(m.racine);
      this.medaillon = m;
      if (this.medaillonArrive && this.animations) {
        // Il vient de se ranger : le médaillon apparaît d'un bond, avec un coup de sifflet.
        this.medaillonArrive = false;
        m.racine.setScale(0.2);
        this.tweens.add({ targets: m.racine, scale: 1, duration: 380, ease: 'Back.easeOut' });
        m.reagir('sifflet');
      }
      return true;
    }
    const g = this.ajouter(this.add.graphics());
    g.setAlpha(alpha);
    const graine = graineDe(x, y);
    g.fillStyle(COULEURS.encre, 0.25);
    g.fillEllipse(x + 2, y + 30, 44, 12);
    // Jambes en nouilles et chaussures.
    g.lineStyle(7, COULEURS.encre, 1);
    g.lineBetween(x - 7, y + 14, x - 9, y + 28);
    g.lineBetween(x + 7, y + 14, x + 9, y + 28);
    g.lineStyle(4, 0xf5d0b5, 1);
    g.lineBetween(x - 7, y + 14, x - 9, y + 27);
    g.lineBetween(x + 7, y + 14, x + 9, y + 27);
    // Robe.
    forme(
      g,
      [
        { x: x - 22, y: y + 18 },
        { x: x + 22, y: y + 18 },
        { x: x + 11, y: y - 14 },
        { x: x - 11, y: y - 14 },
      ],
      { remplissage: COULEURS.surveillante, trait: 3 },
    );
    // Tête, chignon, lunettes.
    forme(g, contourRond(x, y - 26, 13, graine), { remplissage: 0xf5d0b5, trait: 3 });
    forme(g, contourRond(x + 2, y - 42, 8, graine + 1), { remplissage: 0x8a6a8f, trait: 3 });
    g.lineStyle(2, COULEURS.encre, 1);
    g.strokeCircle(x - 5, y - 26, 4);
    g.strokeCircle(x + 5, y - 26, 4);
    // Sifflet jaune au bout d'un cordon.
    g.lineBetween(x - 4, y - 14, x + 2, y - 4);
    forme(g, contourRond(x + 3, y - 3, 4, graine + 2), { remplissage: COULEURS.jaune, trait: 2 });
    return false;
  }

  /** Le surveillant réagit au jeu, sur son médaillon. */
  private reactionSurveillant(r: Reaction): void {
    if (this.animations && this.medaillon?.racine.active) this.medaillon.reagir(r);
  }

  /** Une friandise par zone (chocolat, biscuits, bonbon, sucette) avec sa valeur. */
  /** La friandise d'une zone : tablette de chocolat, biscuits, bonbon ou sucette. */
  private dessinerFriandise(
    g: Phaser.GameObjects.Graphics,
    index: number,
    x: number,
    y: number,
  ): void {
    const contour = (): void => {
      g.lineStyle(3, COULEURS.encre, 1);
    };
    switch (index % 4) {
      case 0: // Tablette de chocolat
        g.fillStyle(0x6b3e1f, 1);
        contour();
        g.fillRoundedRect(x - 26, y - 17, 52, 34, 5);
        g.strokeRoundedRect(x - 26, y - 17, 52, 34, 5);
        g.lineStyle(2, 0x4a2a14, 1);
        for (const dx of [-9, 9]) g.lineBetween(x + dx, y - 15, x + dx, y + 15);
        g.lineBetween(x - 24, y, x + 24, y);
        g.fillStyle(0xd9d9d9, 1);
        g.fillTriangle(x + 10, y + 17, x + 26, y + 17, x + 26, y + 3);
        break;
      case 1: // Paquet de biscuits : deux biscuits ronds
        g.fillStyle(0xd9a25a, 1);
        contour();
        for (const dx of [-12, 12]) {
          g.fillCircle(x + dx, y, 17);
          g.strokeCircle(x + dx, y, 17);
        }
        g.fillStyle(0x7a4a22, 1);
        for (const [dx, dy] of [
          [-17, -5],
          [-8, 6],
          [9, -6],
          [17, 5],
        ] as const)
          g.fillCircle(x + dx, y + dy, 3);
        break;
      case 2: // Bonbon emballé
        g.fillStyle(0xe86aa6, 1);
        contour();
        g.fillTriangle(x - 30, y - 12, x - 30, y + 12, x - 12, y);
        g.strokeTriangle(x - 30, y - 12, x - 30, y + 12, x - 12, y);
        g.fillTriangle(x + 30, y - 12, x + 30, y + 12, x + 12, y);
        g.strokeTriangle(x + 30, y - 12, x + 30, y + 12, x + 12, y);
        g.fillCircle(x, y, 16);
        g.strokeCircle(x, y, 16);
        break;
      default: // Sucette
        g.lineStyle(5, COULEURS.craie, 1);
        g.lineBetween(x, y + 6, x, y + 30);
        g.fillStyle(0xf2994a, 1);
        contour();
        g.fillCircle(x, y - 4, 18);
        g.strokeCircle(x, y - 4, 18);
        g.lineStyle(3, 0xffe066, 1);
        g.beginPath();
        g.arc(x, y - 4, 9, 0, Math.PI * 1.5);
        g.strokePath();
        break;
    }
  }

  private dessinerGouter(
    index: number,
    x: number,
    y: number,
    points: number,
    garde: boolean,
  ): void {
    const g = this.ajouter(this.add.graphics());
    if (garde) {
      // Le goûter gardé : un rond en pointillés aux couleurs du médaillon (DS.1).
      const n = 14;
      for (let k = 0; k < n; k++) {
        g.lineStyle(
          k % 2 === 0 ? 6 : 4,
          k % 2 === 0 ? COULEURS_SURVEILLANT.coeur : COULEURS.jaune,
          1,
        );
        g.beginPath();
        g.arc(x, y, 36, (k / n) * Math.PI * 2, ((k + 1) / n) * Math.PI * 2);
        g.strokePath();
      }
    }
    const illu = cleGouter(index);
    if (this.textures.exists(illu)) {
      this.ajouter(this.add.image(x, y, illu).setScale(64 / 512));
    } else {
      this.dessinerFriandise(g, index, x, y);
    }
    const t = this.texte(x - 28, y - 26, `+${points}`, 22, COULEURS.texteSombre, {
      fontStyle: '700',
    }).setOrigin(0.5);
    const fond = this.add.graphics();
    forme(fond, contourRond(t.x, t.y, 19, graineDe(x, y) + 5), {
      remplissage: COULEURS.jaune,
      trait: 3,
    });
    this.dyn.addAt(fond, this.dyn.getIndex(t));
  }

  private dessinerSurveillante(): void {
    this.medaillon = null;
    this.objetsJosiane = [];
    this.ancreJosiane = null;
    const ronde = this.cour.ronde;
    const vue = this.surveillanteVue;
    const garde =
      vue !== null && ronde.length > 0
        ? (this.cour.regions.at(ronde[vue % ronde.length] as number)?.id ?? null)
        : gouterSurveille(this.etat);
    if (!garde) return;
    // Pendant la présentation, il est en pied à côté de la règle : il se rangera ici ensuite.
    if (this.presentation && this.textures.exists(this.visuel.surveillant.texture)) return;
    const { x, y } = this.positionSurveillante(garde);
    const avant = this.dyn.length;
    if (!this.silhouette(x, y, 1)) this.etiquette(x, y + 34, TEXTES.surveillante, COULEURS.papier);
    this.objetsJosiane = this.dyn.list.slice(avant);
    this.ancreJosiane = { x, y };
    // Il passe sous les élèves : sa rosette ne doit jamais cacher la tête d'un voisin.
    this.glisserSousLesEleves(this.objetsJosiane);
  }

  /** Range ces objets juste sous le premier élève de la cour, dans le même ordre. */
  private glisserSousLesEleves(objets: Phaser.GameObjects.GameObject[]): void {
    let premier = -1;
    for (const badge of this.badges.values()) {
      const i = this.dyn.getIndex(badge);
      if (i >= 0 && (premier < 0 || i < premier)) premier = i;
    }
    if (premier < 0) return;
    const eleve = this.dyn.getAt(premier) as Phaser.GameObjects.GameObject;
    for (const o of objets) this.dyn.moveBelow(o, eleve);
  }

  /** Îlots touchables pendant certains choix (Rapporteuse, banc, buts, toboggan). */
  private zonesTactiles(): boolean {
    if (this.ctrl.phase !== 'jeu' || this.tourOrdi) return false;
    const attente = this.etat.attente;
    if (!attente) return false;
    const touchables = new Map<string, () => void>();
    for (const o of attente.options) {
      if (o.type === 'cpe' || o.type === 'rappeler') {
        touchables.set(o.ilot, () => this.choisir(o));
      } else if (o.type === 'glisser') {
        if (this.departToboggan === null) {
          touchables.set(o.depart, () => {
            this.departToboggan = o.depart;
            this.rafraichir();
          });
        } else if (o.depart === this.departToboggan) {
          touchables.set(o.arrivee, () => this.choisir(o));
        }
      }
    }
    for (const [id, action] of touchables) {
      const p = this.pos(id);
      this.anneauCible(p, RAYON_ILOT + 8);
      const badge = this.badges.get(id);
      if (badge) this.trembler(badge);
      const zone = this.ajouter(this.add.circle(p.x, p.y, RAYON_ILOT + 10, 0xffffff, 0.001));
      zone.setInteractive({ useHandCursor: true });
      zone.on('pointerup', action);
    }
    this.ciblesDesPouvoirs();
    return true;
  }

  /**
   * Les pouvoirs sans îlot à viser se jouent aussi sur la cour : on touche le lieu ou le
   * personnage concerné. Piocher = son portail ; éternuer = le portail adverse ; mot d'excuse =
   * Mme Josiane ; récupérer un puni = son badge, qui sort du bureau de la CPE.
   */
  private ciblesDesPouvoirs(): void {
    const attente = this.etat.attente;
    if (!attente) return;
    const bande = this.bandeActive;
    const adverse: Bande = bande === 'rouge' ? 'bleu' : 'rouge';
    const source = this.pos(attente.effet.ilot);
    const T = TEXTES.pouvoirsSurLaCour;
    const repeches: Option[] = [];
    for (const o of attente.options) {
      if (o.type === 'piocher') {
        this.cibleLieu(source, positionLieu(this.cour, bande, 'portail'), 72, T.piocher, () =>
          this.choisir(o),
        );
      } else if (o.type === 'infirmerie') {
        this.cibleLieu(source, positionLieu(this.cour, adverse, 'portail'), 72, T.eternuer, () =>
          this.choisir(o),
        );
      } else if (o.type === 'surveillante') {
        // Mot d'excuse : on touche le goûter où envoyer la surveillante (DQ.5).
        const region = this.cour.regions.at(this.cour.ronde[o.position] as number);
        if (region) {
          const g = this.positionGouter(region.id);
          // Sans étiquette : la consigne le dit déjà, et une étiquette par goûter les recouvrait
          // les uns les autres sur la piscine (DH.2).
          this.cibleLieu(source, g, 54, null, () => this.choisir(o));
        }
      } else if (o.type === 'repecher') {
        repeches.push(o);
      }
    }
    // Les punis qu'on peut récupérer sortent du bureau de la CPE, un badge par rôle.
    if (repeches.length > 0) {
      const cpe = positionLieu(this.cour, bande, 'cpe');
      const punis = this.etat.joueurs[bande].cpe;
      const vus = new Set<string>();
      const choix: { role: RoleId; option: Option }[] = [];
      for (const o of repeches) {
        const el = o.type === 'repecher' ? punis.find((x) => x.id === o.eleveId) : undefined;
        if (el && !vus.has(el.role)) {
          vus.add(el.role);
          choix.push({ role: el.role, option: o });
        }
      }
      // Au-dessus du bureau pour la bande du bas, en dessous pour celle du haut.
      const sens = bande === 'rouge' ? -1 : 1;
      choix.forEach(({ role, option }, i) => {
        const x = cpe.x + (i - (choix.length - 1) / 2) * 62;
        const y = cpe.y + sens * 96;
        const b = this.ajouter(creerBadge(this, bande, role, 46));
        b.setPosition(x, y);
        this.anneauCible({ x, y }, 32);
        this.tweens.add({ targets: b, y: y - 6, duration: 380, yoyo: true, repeat: -1 });
        const zone = this.ajouter(this.add.circle(x, y, 34, 0xffffff, 0.001));
        zone.setInteractive({ useHandCursor: true });
        zone.on('pointerup', () => this.choisir(option));
      });
      this.etiquetteVerbe(cpe.x, cpe.y + sens * 150, T.recuperer);
    }
  }

  /** Une cible du pouvoir : anneau qui pulse, flèche depuis l'élève, verbe sur une étiquette. */
  private cibleLieu(
    depuis: Point,
    p: Point,
    rayon: number,
    verbe: string | null,
    action: () => void,
  ): void {
    this.flecheCraie(depuis, p, rayon);
    this.anneauCible(p, rayon);
    // Sous la cible quand elle est tout en haut de la cour (le bandeau la cacherait).
    const dessus = p.y - rayon - 22 > 150 + MONTEE;
    if (verbe) this.etiquetteVerbe(p.x, dessus ? p.y - rayon - 22 : p.y + rayon + 22, verbe);
    const zone = this.ajouter(this.add.circle(p.x, p.y, rayon + 8, 0xffffff, 0.001));
    zone.setInteractive({ useHandCursor: true });
    zone.on('pointerup', action);
  }

  /** Flèche en pointillés jaunes, de l'élève qui a le pouvoir vers sa cible. */
  private flecheCraie(a: Point, b: Point, marge: number): void {
    const d = Math.hypot(b.x - a.x, b.y - a.y);
    if (d < marge + RAYON_ILOT + 20) return;
    const ux = (b.x - a.x) / d;
    const uy = (b.y - a.y) / d;
    const debut = { x: a.x + ux * (RAYON_ILOT + 8), y: a.y + uy * (RAYON_ILOT + 8) };
    const fin = { x: b.x - ux * (marge + 10), y: b.y - uy * (marge + 10) };
    const g = this.ajouter(this.add.graphics());
    g.lineStyle(10, COULEURS.encre, 0.55);
    this.pointilles(g, debut, fin, 18, 12);
    g.lineStyle(6, COULEURS.allume, 1);
    this.pointilles(g, debut, fin, 18, 12);
    // Pointe de la flèche.
    const px = -uy;
    const py = ux;
    const pointe = [
      { x: fin.x + ux * 16, y: fin.y + uy * 16 },
      { x: fin.x - ux * 6 + px * 14, y: fin.y - uy * 6 + py * 14 },
      { x: fin.x - ux * 6 - px * 14, y: fin.y - uy * 6 - py * 14 },
    ];
    forme(g, pointe, { remplissage: COULEURS.allume, trait: 3 });
    this.tweens.add({ targets: g, alpha: 0.55, duration: 420, yoyo: true, repeat: -1 });
  }

  private etiquetteVerbe(x: number, y: number, verbe: string): void {
    const t = this.texte(x, y, verbe, 24, COULEURS.texteSombre, { fontStyle: '700' }).setOrigin(
      0.5,
    );
    const l = t.width + 22;
    const g = this.add.graphics();
    forme(g, contourRect(x - l / 2, y - 20, l, 40, 15, graineDe(x, y), 0.8), {
      remplissage: COULEURS.jaune,
      trait: 3,
      ombre: 3,
    });
    this.dyn.addAt(g, this.dyn.getIndex(t));
    const groupe = [g, t];
    this.tweens.add({ targets: groupe, y: '-=5', duration: 420, yoyo: true, repeat: -1 });
  }

  private anneauCible(p: Point, rayon: number): Phaser.GameObjects.Arc {
    const anneau = this.ajouter(this.add.circle(p.x, p.y, rayon));
    anneau.setStrokeStyle(7, COULEURS.allume, 1);
    this.tweens.add({
      targets: anneau,
      alpha: 0.35,
      scale: 1.08,
      duration: 450,
      yoyo: true,
      repeat: -1,
    });
    return anneau;
  }

  private trembler(cible: Phaser.GameObjects.Container): void {
    const x = cible.x;
    this.tweens.add({
      targets: cible,
      x: x + 4,
      duration: 45,
      yoyo: true,
      repeat: -1,
      ease: 'Sine.easeInOut',
    });
  }

  private choisir(option: Option): void {
    this.departToboggan = null;
    this.agir(() => this.ctrl.choisir(option));
  }

  /**
   * Joue une action du contrôleur, redessine, puis anime ce qui vient d'arriver
   * (d'après les nouvelles lignes du journal).
   */
  private agir(action: () => boolean, grandsFreres = false): boolean {
    const avant = this.etat.journal.length;
    const bande = this.bandeActive;
    const rangAvant = new Set(this.etat.joueurs[bande].rang.map((el) => el.id));
    // Îlots reliés avant le coup : une Fouine posée ailleurs s'est faufilée (vidéo).
    const connectesAvant = noeudsConnectes(this.etat, bande);
    if (!action()) return false;
    const nouveaux = this.etat.journal.slice(avant);
    const fouineLoin = nouveaux.some(
      (ev) => ev.type === 'pose' && ev.role === 'fouine' && !connectesAvant.has(ev.cible),
    );
    const origines = new Map<string, Point>();
    for (const ev of nouveaux) {
      if (ev.type === 'rappel') origines.set(ev.eleveId, this.pos(ev.ilot));
      if (ev.type === 'repechage')
        origines.set(ev.eleveId, positionLieu(this.cour, ev.bande, 'cpe'));
    }
    const arrivees = planAnimations(nouveaux).filter(({ ev }) =>
      ['appel', 'pioche', 'rappel', 'repechage'].includes(ev.type),
    );
    const debut = arrivees.length > 0 ? Math.min(...arrivees.map((a) => a.debut)) : 0;
    this.rangAvant = { bande, ids: rangAvant, origines, debut };
    const duree = this.animations ? dureeAnimations(nouveaux) : 0;
    this.dureeDernierCoup = duree;
    if (this.ctrl.phase === 'passe' && this.animations) {
      // Coup terminé : le temps de voir l'élève atterrir et ses conséquences, puis on passe le
      // téléphone.
      this.entreDeuxTours = true;
      this.finDeTour?.remove();
      this.finDeTour = this.time.delayedCall(Math.max(DUREE_FIN_DE_TOUR, duree + 250), () => {
        this.entreDeuxTours = false;
        if (!this.ordi) jouerSon('passe');
        this.rafraichir();
      });
    }
    if (this.ctrl.phase === 'fin' && this.animations && duree > 0) {
      // Victoire : on laisse la cour finir le coup (la surveillante qui marche, le goûter qui
      // vole au cartable) avant de cacher la cour sous l'écran de fin.
      this.finEnAttente = true;
      this.finDeTour?.remove();
      this.finDeTour = this.time.delayedCall(duree + 250, () => {
        this.finEnAttente = false;
        this.rafraichir();
      });
    }
    // Tant que ses marches ne sont pas jouées, Mme Josiane reste sur le goûter qu'elle quitte.
    const marche = nouveaux.find((ev) => ev.type === 'surveillante' && ev.pas !== 0);
    if (this.animations && marche?.type === 'surveillante' && this.cour.ronde.length > 0) {
      this.surveillanteVue =
        rondeParcourue(this.cour.ronde.length, marche.position, marche.pas)[0] ?? null;
    }
    // Le courant de la piscine : les piles restent sur leur bouée jusqu'à ce que le tourbillon
    // les emporte.
    const courant = nouveaux.find((ev) => ev.type === 'courant');
    this.courantVu = null;
    if (this.animations && courant?.type === 'courant' && courant.anneau.length > 1) {
      const anneau = courant.anneau;
      this.courantVu = new Map(
        anneau.map((id, i) => [id, anneau[(i - 1 + anneau.length) % anneau.length] as string]),
      );
    }
    // Les goûters ramassés volent jusqu'au cartable : leurs cases se remplissent à l'arrivée.
    if (this.animations) {
      for (const ev of nouveaux) {
        if (ev.type === 'region') this.gouterEnVol[ev.bande] += ev.bonsPoints;
      }
    }
    this.rafraichir();
    this.gouterEnVol = { rouge: 0, bleu: 0 };
    this.rangAvant = null;
    this.animer(nouveaux, grandsFreres, duree, fouineLoin);
    return true;
  }

  // -------------------------------------------------------------------------
  // Bandeau du haut, journal, actions
  // -------------------------------------------------------------------------

  private dessinerHud(): void {
    const e = this.etat;
    const g = this.ajouter(this.add.graphics());
    // Bandeau de papier en haut, bord inférieur un peu tremblé.
    forme(
      g,
      contourRect(GAUCHE - 20, HAUT - 30, DROITE - GAUCHE + 40, 124 - HAUT + MONTEE, 22, 7),
      {
        remplissage: COULEURS.papier,
        ombre: 5,
      },
    );

    // Le cartable de chaque bande : une case par goûter à ramasser, remplie au fur et à mesure.
    for (const b of ['rouge', 'bleu'] as const) {
      const x = b === 'rouge' ? 112 : LARGEUR - 112;
      this.dessinerCartable(b, x, 50, e.joueurs[b].bonsPoints - this.gouterEnVol[b]);
    }

    // La pendule de l'école (DL.17) : elle avance à chaque tour et se remplit de rouge à mesure que
    // les couloirs se vident, jusqu'à la sonnerie.
    this.dessinerHorloge(LARGEUR / 2, Y_HORLOGE, e.tour);
    if (this.ctrl.phase === 'jeu') {
      this.ajouter(
        creerBouton(
          this,
          LARGEUR / 2 + 72,
          34,
          TEXTES.hud.aide,
          () => {
            this.aideOuverte = true;
            this.rafraichir();
          },
          { largeur: 38, hauteur: 36, taille: 22, couleur: COULEURS.jaune },
        ),
      );
    }
    if (this.ctrl.phase !== 'fin') {
      const b = this.bandeActive;
      const qui = this.enLigne
        ? this.enLigne.remplace
          ? TEXTES.enLigne.ordiToi
          : b === this.enLigne.bande
            ? TEXTES.enLigne.aToi
            : this.enLigne.adversaireRemplace
              ? TEXTES.enLigne.auTourOrdi(this.enLigne.vue.adversaire)
              : TEXTES.enLigne.auTourAmi(this.enLigne.vue.adversaire)
        : this.ordi
          ? b === this.ordi.humain
            ? TEXTES.hud.tonTour
            : TEXTES.hud.tourOrdi
          : TEXTES.hud.tourDe(b);
      const t = this.texte(LARGEUR / 2, Y_PASTILLE_TOUR, qui, 21, COULEURS.texteSombre, {
        fontStyle: '700',
      }).setOrigin(0.5);
      const l = t.width + 28;
      const fond = this.add.graphics();
      forme(fond, contourRect(LARGEUR / 2 - l / 2, Y_PASTILLE_TOUR - 16, l, 33, 16, 11), {
        remplissage: equipeDe(b).couleur,
        trait: 3,
        ombre: 3,
      });
      this.dyn.addAt(fond, this.dyn.getIndex(t));
      // En ligne : le temps qu'il reste pour jouer ce tour, à gauche de la pendule.
      if (this.enLigne && this.enLigne.vue.echeance !== null) {
        this.texteTemps = this.texte(LARGEUR / 2 - 82, Y_HORLOGE, '', 20, COULEURS.texteSombre, {
          fontStyle: '700',
        }).setOrigin(0.5);
        this.horlogeEnLigne(this.enLigne);
      }
    }
  }

  /** Où atterrissent les goûters ramassés : le biscuit de la boîte, en coordonnées d'écran. */
  private casesCartable(bande: Bande, cx: number, cy: number): Point[] {
    const n = Math.max(1, this.cour.seuilBonsPoints);
    return Array.from({ length: n }, () => ({ x: cx - 40, y: cy + 4 }));
  }

  /**
   * Boîte à goûter (DF.37) : un biscuit illustré et le score écrit en gros, « 2 / 3 ».
   * Plus de cases : le nombre de goûters à ramasser se lit d'un coup d'œil.
   */
  private dessinerCartable(bande: Bande, cx: number, cy: number, points: number): void {
    // Tout est dessiné autour du centre de la boîte, pour qu'elle puisse sauter sur place (DX.6).
    const g = this.add.graphics();
    const couleur = equipeDe(bande).couleur;
    const n = Math.max(1, this.cour.seuilBonsPoints);
    const l = 150;
    forme(g, contourRect(-l / 2, -22, l, 54, 27, graineDe(cx, cy)), {
      remplissage: couleur,
      ombre: 4,
      trait: 4,
    });
    const enfants: Phaser.GameObjects.GameObject[] = [g];
    const [cible] = this.casesCartable(bande, cx, cy);
    if (cible) {
      const icone = cleGouter(1);
      if (this.textures.exists(icone)) {
        enfants.push(this.add.image(cible.x - cx, cible.y - cy, icone).setScale(60 / 512));
      } else {
        this.dessinerBiscuit(g, cible.x - cx, cible.y - cy, 16);
      }
    }
    const score = this.add
      .text(22, 5, `${Math.min(points, n)} / ${n}`, {
        fontFamily: POLICE,
        fontSize: '30px',
        color: '#ffffff',
        fontStyle: '700',
        stroke: '#2b2228',
        strokeThickness: 6,
      })
      .setOrigin(0.5);
    enfants.push(score);
    const boite = this.ajouter(this.add.container(cx, cy, enfants));
    this.boitesGouter[bande] = { boite, score, points: Math.min(points, n), n };
    // Plus qu'un goûter à ramasser : le score bat comme un cœur, « encore un ! ».
    if (points === n - 1 && this.animations) this.battre(score);
    this.cartables[bande] = this.casesCartable(bande, cx, cy);
  }

  /** Le score bat doucement en rouge et jaune : il ne manque plus qu'un goûter (DX.6). */
  private battre(score: Texte): void {
    score.setColor('#ffe066');
    this.tweens.add({
      targets: score,
      scale: 1.22,
      duration: 330,
      yoyo: true,
      repeat: -1,
      ease: 'Sine.easeInOut',
    });
  }

  /** Un goûter tombe dans la boîte : le score monte, la boîte saute, des étoiles jaillissent (DX.6). */
  private gouterArrive(bande: Bande): void {
    const b = this.boitesGouter[bande];
    if (!b?.boite.active) return;
    b.points = Math.min(b.n, b.points + 1, this.etat.joueurs[bande].bonsPoints);
    b.score.setText(`${b.points} / ${b.n}`);
    this.tweens.killTweensOf(b.boite);
    b.boite.setScale(1);
    this.tweens.add({
      targets: b.boite,
      scaleX: { from: 1.3, to: 1 },
      scaleY: { from: 0.8, to: 1 },
      duration: 520,
      ease: 'Elastic.easeOut',
      easeParams: [1.2, 0.45],
    });
    for (let k = 0; k < 6; k++) {
      const a = -Math.PI / 2 + (k - 2.5) * 0.5;
      const etoile = this.texte(b.boite.x, b.boite.y, '★', 22, '#ffe066', {
        stroke: COULEURS.texteSombre,
        strokeThickness: 4,
      })
        .setOrigin(0.5)
        .setDepth(20);
      this.tweens.add({
        targets: etoile,
        x: b.boite.x + Math.cos(a) * 80,
        y: b.boite.y + Math.sin(a) * 50 + 30,
        angle: 180,
        scale: 0.5,
        alpha: 0,
        duration: 520,
        ease: 'Quad.easeOut',
        onComplete: () => etoile.destroy(),
      });
    }
    if (b.points === b.n - 1) {
      this.tweens.killTweensOf(b.score);
      this.battre(b.score);
    }
  }

  /** Un petit biscuit rond : la case pleine d'un cartable, ou le goûter qui vole vers lui. */
  private dessinerBiscuit(g: Phaser.GameObjects.Graphics, x: number, y: number, r: number): void {
    g.fillStyle(0xd9a25a, 1);
    g.lineStyle(2, COULEURS.encre, 1);
    g.fillCircle(x, y, r);
    g.strokeCircle(x, y, r);
    g.fillStyle(0x7a4a22, 1);
    g.fillCircle(x - r * 0.35, y - r * 0.2, r * 0.18);
    g.fillCircle(x + r * 0.3, y + r * 0.3, r * 0.18);
  }

  /**
   * La pendule de l'école (DL.17) : grande, cadre rouge, deux cloches dessus. Elle prend cinq
   * minutes de plus à chaque tour, à partir de 10 h, et son cadran se remplit de rouge à mesure
   * que les couloirs des deux bandes se vident : on voit venir la sonnerie.
   */
  private dessinerHorloge(cx: number, cy: number, tour: number): void {
    const g = this.ajouter(this.add.graphics());
    const r = RAYON_HORLOGE;
    // Les cloches de la sonnerie, derrière la pendule.
    for (const dx of [-26, 26]) {
      forme(g, contourRond(cx + dx * 1.15, cy - 30, 10, 5 + dx), {
        remplissage: COULEURS.jaune,
        trait: 3,
      });
    }
    forme(g, contourRond(cx, cy, r + 6, 77), { remplissage: COULEURS.rouge, trait: 4, ombre: 4 });
    forme(g, contourRond(cx, cy, r, 78), { remplissage: 0xffffff, trait: 3 });
    const e = this.etat;
    // Élèves dans les couloirs une fois les rangs de départ tirés : la pendule part de vide.
    const depart =
      2 * (ROLES.length * EXEMPLAIRES_PAR_ROLE - ABSENTS_A_L_APPEL) -
      RANG_DEPART_PREMIER -
      RANG_DEPART_SECOND;
    const reste = e.joueurs.rouge.couloir.length + e.joueurs.bleu.couloir.length;
    const f = Phaser.Math.Clamp(1 - reste / depart, 0, 1);
    if (f > 0) {
      g.fillStyle(0xffb3a7, 1);
      g.slice(cx, cy, r - 2, -Math.PI / 2, -Math.PI / 2 + f * Math.PI * 2, false);
      g.fillPath();
    }
    g.lineStyle(3, COULEURS.encre, 1);
    for (let h = 0; h < 12; h++) {
      const a = (h / 12) * Math.PI * 2;
      const r1 = h % 3 === 0 ? r - 10 : r - 7;
      g.lineBetween(
        cx + Math.sin(a) * r1,
        cy - Math.cos(a) * r1,
        cx + Math.sin(a) * (r - 2),
        cy - Math.cos(a) * (r - 2),
      );
    }
    const minutes = (tour - 1) * 5;
    const angleMinute = (minutes / 60) * Math.PI * 2;
    const angleHeure = ((10 + minutes / 60) / 12) * Math.PI * 2;
    const aiguille = (
      angle: number,
      longueur: number,
      epaisseur: number,
    ): Phaser.GameObjects.Rectangle => {
      const a = this.ajouter(this.add.rectangle(cx, cy, epaisseur, longueur, COULEURS.encre));
      a.setOrigin(0.5, 1).setRotation(angle);
      return a;
    };
    aiguille(angleHeure, r * 0.5, 6);
    const grande = aiguille(angleMinute, r * 0.78, 4);
    const centre = this.ajouter(this.add.graphics());
    centre.fillStyle(COULEURS.rouge, 1);
    centre.fillCircle(cx, cy, 4.5);
    // Quand le tour change, la grande aiguille avance d'un coup sec, comme une vraie pendule.
    if (this.animations && this.tourHorloge !== 0 && this.tourHorloge !== tour) {
      grande.setRotation(angleMinute - Math.PI / 6);
      jouerSon('pendule');
      this.tweens.add({
        targets: grande,
        rotation: angleMinute,
        duration: 380,
        ease: 'Back.easeOut',
      });
    }
    this.tourHorloge = tour;
  }

  /**
   * Une bulle de papier qui pointe vers `ancre` (au-dessus si la place le permet, sinon
   * dessous). Sans ancre, elle se pose juste au-dessus du pupitre.
   */
  private bulle(
    titre: string | null,
    texte: string,
    ancre?: Point,
    fond: number = COULEURS.papier,
    largeurMax = 470,
    /** Forcer la bulle sous ce qu'elle décrit (pour ne pas le cacher). */
    dessous = false,
    /** Décaler la bulle de côté (sa pointe reste sur la cible). */
    decalageX = 0,
  ): Phaser.GameObjects.Container {
    const marge = 16;
    const corps = this.add.text(0, 0, texte, {
      fontFamily: POLICE,
      fontSize: '22px',
      color: COULEURS.texteSombre,
      fontStyle: '500',
      wordWrap: { width: largeurMax - 2 * marge },
    });
    const enTete = titre
      ? this.add.text(0, 0, titre, {
          fontFamily: POLICE,
          fontSize: '22px',
          color: COULEURS.texteSombre,
          fontStyle: '700',
          wordWrap: { width: largeurMax - 2 * marge },
        })
      : null;
    const l = Math.min(largeurMax, Math.max(corps.width, enTete?.width ?? 0) + 2 * marge);
    const h = corps.height + (enTete ? enTete.height + 4 : 0) + 2 * marge - 4;
    const cible = ancre ?? { x: LARGEUR / 2, y: Y_ACTIONS - 60 };
    const dessus = !ancre || (!dessous && cible.y - h - 30 > 130 + MONTEE);
    const x0 = Phaser.Math.Clamp(cible.x - l / 2 + decalageX, GAUCHE + 12, DROITE - 12 - l);
    const y0 = ancre ? (dessus ? cible.y - 26 - h : cible.y + 26) : cible.y - h;
    const g = this.add.graphics();
    forme(g, contourRect(x0, y0, l, h, 16, graineDe(x0, y0), 0.8), {
      remplissage: fond,
      trait: 3,
      ombre: 4,
    });
    if (ancre) {
      // La pointe de la bulle, vers ce qu'elle décrit.
      const px = Phaser.Math.Clamp(cible.x, x0 + 24, x0 + l - 24);
      const by = dessus ? y0 + h - 2 : y0 + 2;
      const pointe = dessus ? cible.y - 6 : cible.y + 6;
      g.fillStyle(fond, 1);
      g.lineStyle(3, COULEURS.encre, 1);
      g.fillTriangle(px - 12, by, px + 12, by, px, pointe);
      g.lineBetween(px - 12, by, px, pointe);
      g.lineBetween(px + 12, by, px, pointe);
    }
    const enfants: Phaser.GameObjects.GameObject[] = [g];
    let y = y0 + marge - 2;
    if (enTete) {
      enTete.setPosition(x0 + marge, y);
      enfants.push(enTete);
      y += enTete.height + 4;
    }
    corps.setPosition(x0 + marge, y);
    enfants.push(corps);
    const c = this.add.container(0, 0, enfants);
    c.setData('cadre', new Phaser.Geom.Rectangle(x0, y0, l, h));
    this.ajouter(c);
    return c;
  }

  /**
   * La loupe (DL.3) : la carte de l'élève en grand au-dessus du rang, son nom et son pouvoir en
   * gros dessous. Elle s'ouvre au doigt posé sur une carte (le temps qu'on la tienne) ou au toucher
   * (jusqu'au toucher suivant), et aussi sur un élève seul sur la cour.
   */
  private dessinerLoupe(el: Eleve, titre: string, texte: string): Phaser.GameObjects.Container {
    const c = this.add.container(0, 0);
    const voile = this.add.rectangle(
      GAUCHE,
      HAUT,
      DROITE - GAUCHE,
      BAS - HAUT,
      COULEURS.fondSombre,
      0.5,
    );
    voile.setOrigin(0, 0);
    const largeur = Math.min(620, DROITE - GAUCHE - 40);
    const marge = 22;
    const enTete = this.add
      .text(LARGEUR / 2, 0, titre, {
        fontFamily: POLICE,
        fontSize: '30px',
        color: COULEURS.texteSombre,
        fontStyle: '700',
        align: 'center',
        wordWrap: { width: largeur - 2 * marge },
      })
      .setOrigin(0.5, 0);
    const corps = this.add
      .text(LARGEUR / 2, 0, texte, {
        fontFamily: POLICE,
        fontSize: '25px',
        color: COULEURS.texteSombre,
        fontStyle: '500',
        align: 'center',
        lineSpacing: 2,
        wordWrap: { width: largeur - 2 * marge },
      })
      .setOrigin(0.5, 0);
    const h = enTete.height + 8 + corps.height + 2 * marge;
    // Le papier se pose juste au-dessus du rang, la carte au-dessus du papier.
    const y0 = RANG.y - RANG.hauteurCarte / 2 - 24 - h;
    const papier = this.add.graphics();
    forme(
      papier,
      contourRect(LARGEUR / 2 - largeur / 2, y0, largeur, h, 20, graineDe(y0, 3), 0.8),
      {
        remplissage: COULEURS.papier,
        trait: 4,
        ombre: 6,
      },
    );
    enTete.setY(y0 + marge);
    corps.setY(y0 + marge + enTete.height + 8);
    const haut = ZONE_COUR.y + 10;
    const echelle = Phaser.Math.Clamp((y0 + 16 - haut) / RANG.hauteurCarte, 1.2, 2.1);
    const malade = this.etat.joueurs[el.bande].infirmerie.includes(el.id);
    const carte = this.carte(
      el,
      LARGEUR / 2,
      y0 + 16 - (RANG.hauteurCarte * echelle) / 2,
      malade,
      true,
    );
    carte.setScale(echelle).setRotation(-0.03);
    c.add([voile, carte, papier, enTete, corps]);
    this.ajouter(c);
    // Petite arrivée : la carte grossit depuis le rang.
    if (this.animations) {
      carte.setScale(echelle * 0.6);
      this.tweens.add({ targets: carte, scale: echelle, duration: 140, ease: 'Back.easeOut' });
    }
    return c;
  }

  /**
   * Une pile dépliée (DL.5) : ses élèves côte à côte, du dessus au dessous, dans une bulle sous
   * (ou sur) l'îlot. Remplace les mini-badges illisibles à côté de la pile.
   */
  private dessinerPileDepliee(
    id: string,
    titre: string,
    texte: string,
  ): Phaser.GameObjects.Container {
    const p = this.pos(id);
    const pile = (this.etat.piles[id] ?? []).slice().reverse();
    const c = this.add.container(0, 0);
    const voile = this.add.rectangle(
      GAUCHE,
      HAUT,
      DROITE - GAUCHE,
      BAS - HAUT,
      COULEURS.fondSombre,
      0.35,
    );
    voile.setOrigin(0, 0);
    c.add(voile);
    const skin = skinActif();
    const pas = pile.length > 4 ? 112 : 132;
    const marge = 20;
    const l = Math.min(DROITE - GAUCHE - 24, Math.max(360, pile.length * pas + 2 * marge));
    const enTete = this.add
      .text(0, 0, titre, {
        fontFamily: POLICE,
        fontSize: '24px',
        color: COULEURS.texteSombre,
        fontStyle: '700',
        align: 'center',
        wordWrap: { width: l - 2 * marge },
      })
      .setOrigin(0.5, 0);
    const corps = texte
      ? this.add
          .text(0, 0, texte, {
            fontFamily: POLICE,
            fontSize: '22px',
            color: COULEURS.texteSombre,
            fontStyle: '500',
            align: 'center',
            wordWrap: { width: l - 2 * marge },
          })
          .setOrigin(0.5, 0)
      : null;
    // Les têtes dépassent du haut des pastilles : on leur laisse de la place.
    const hPastilles = pas + 60;
    const h = marge + enTete.height + 8 + hPastilles + (corps ? corps.height + 8 : 0) + marge;
    const dessous = p.y + 70 + h < RANG.y - RANG.hauteurCarte / 2;
    const y0 = dessous ? p.y + 70 : p.y - 70 - h;
    const x0 = Phaser.Math.Clamp(p.x - l / 2, GAUCHE + 12, DROITE - 12 - l);
    const g = this.add.graphics();
    forme(g, contourRect(x0, y0, l, h, 20, graineDe(x0, y0), 0.8), {
      remplissage: COULEURS.papier,
      trait: 4,
      ombre: 6,
    });
    const px = Phaser.Math.Clamp(p.x, x0 + 30, x0 + l - 30);
    const by = dessous ? y0 + 2 : y0 + h - 2;
    const pointe = dessous ? p.y + 44 : p.y - 44;
    g.fillStyle(COULEURS.papier, 1);
    g.lineStyle(4, COULEURS.encre, 1);
    g.fillTriangle(px - 16, by, px + 16, by, px, pointe);
    g.lineBetween(px - 16, by, px, pointe);
    g.lineBetween(px + 16, by, px, pointe);
    const anneau = this.add.circle(p.x, p.y, DIAMETRE_PASTILLE / 2 + 10);
    anneau.setStrokeStyle(7, COULEURS.allume, 1);
    c.add([anneau, g]);
    enTete.setPosition(x0 + l / 2, y0 + marge);
    c.add(enTete);
    const yP = y0 + marge + enTete.height + 8 + hPastilles / 2 + 22;
    pile.forEach((el, k) => {
      const x = x0 + l / 2 + (k - (pile.length - 1) / 2) * pas;
      const b = skin.pastille
        ? skin.pastille(this, el.bande, el.role, pas - 18)
        : skin.eleve(this, el.bande, el.role, pas - 40);
      b.setPosition(x, yP);
      // Le dessus joue ; ceux d'en dessous sont plaqués, un peu passés.
      if (k > 0) b.setAlpha(0.85);
      c.add(b);
    });
    if (corps) {
      corps.setPosition(x0 + l / 2, yP + hPastilles / 2 + 8);
      c.add(corps);
    }
    this.ajouter(c);
    return c;
  }

  /** Fiche d'un élève, d'un îlot ou d'un lieu : une bulle qui pointe vers lui. */
  private dessinerFiche(fiche: NonNullable<PartieScene['fiche']>): Phaser.GameObjects.Container {
    const { titre, texte, ancre } = fiche;
    const c = fiche.eleve
      ? this.dessinerLoupe(fiche.eleve, titre, texte)
      : fiche.pile
        ? this.dessinerPileDepliee(fiche.pile, titre, texte)
        : this.bulle(titre, texte, ancre);
    // Toucher ailleurs ferme la bulle.
    const fermer = this.add.rectangle(GAUCHE, HAUT, DROITE - GAUCHE, BAS - HAUT, 0x000000, 0.001);
    fermer.setOrigin(0, 0).setInteractive();
    fermer.on('pointerup', () => this.rafraichir());
    this.dyn.addAt(fermer, this.dyn.getIndex(c));
    if (this.ctrl.phase !== 'jeu') fermer.destroy();
    return c;
  }

  /** Pendant un choix, la consigne est une bulle au-dessus de l'élève ou de l'îlot qui le déclenche. */
  private bulleConsigne(): void {
    const a = this.etat.attente;
    if (!a || this.fiche) return;
    const p = this.pos(a.effet.ilot);
    // Au-dessus de l'îlot, sauf si elle y cacherait un goûter et que le dessous est libre : sur la
    // piscine, les goûters du bas sont juste au-dessus des îlots du bord (DH.2).
    const gouters = this.cour.regions.map((r) => this.positionGouter(r.id));
    const couvre = (haut: number, bas: number) =>
      gouters.some((g) => Math.abs(g.x - p.x) < 260 && g.y > haut && g.y < bas);
    const dessous =
      couvre(p.y - RAYON_ILOT - 150, p.y - RAYON_ILOT) && !couvre(p.y, p.y + RAYON_ILOT + 150);
    const ancre = dessous ? { x: p.x, y: p.y + RAYON_ILOT } : { x: p.x, y: p.y - RAYON_ILOT };
    const c = this.bulle(null, this.consigne(), ancre, COULEURS.jaune, 470, dessous);
    this.tweens.add({
      targets: c,
      y: -5,
      duration: 500,
      yoyo: true,
      repeat: -1,
      ease: 'Sine.easeInOut',
    });
  }

  /** Les consignes des choix, didactiques ou pour rire selon le ton. */
  private choixTextes(): Record<keyof typeof FUN.choix, string> {
    const d = TEXTES.choix;
    const f = FUN.choix;
    const g = this.etat.tour;
    const r = {} as Record<keyof typeof FUN.choix, string>;
    for (const k of Object.keys(f) as (keyof typeof FUN.choix)[]) r[k] = aide(d[k], f[k], g);
    return r;
  }

  private consigne(): string {
    const a = this.etat.attente;
    if (!a) return '';
    const c = this.choixTextes();
    if (a.effet.type === 'pouvoir') {
      switch (a.effet.role) {
        case 'populaire':
          return c.populaire;
        case 'chouchou':
          return c.chouchou;
        case 'rapporteuse':
          return c.rapporteuse;
        case 'contagieux':
          return c.contagieux;
        case 'fouine':
          return c.fouine;
        case 'delegue':
          return c.delegue;
        case 'bagarreur':
          return this.departToboggan ? c.bagarreurArrivee : c.bagarreurDepart;
        default:
          return '';
      }
    }
    switch (a.effet.equipement) {
      case 'banc':
        return c.banc;
      case 'cabanePerchee':
        return c.cabanePerchee;
      case 'porteVieScolaire':
        return c.porteVieScolaire;
      case 'buts':
        return c.buts;
      case 'toboggan':
        return this.departToboggan ? c.tobogganArrivee : c.tobogganDepart;
      default:
        return '';
    }
  }

  private rangeeBoutons(
    y: number,
    boutons: { texte: string; action: () => void; couleur?: number }[],
  ): void {
    const n = boutons.length;
    if (n === 0) return;
    const ecart = 12;
    const largeur = Math.min(300, (LARGEUR - 40 - ecart * (n - 1)) / n);
    boutons.forEach((b, i) => {
      const x = LARGEUR / 2 + (i - (n - 1) / 2) * (largeur + ecart);
      this.ajouter(
        creerBouton(this, x, y, b.texte, b.action, {
          largeur,
          hauteur: 58,
          taille: largeur < 140 ? 20 : 24,
          ...(b.couleur !== undefined ? { couleur: b.couleur } : {}),
        }),
      );
    });
  }

  /** Le pupitre en bas de l'écran : un grand papier sous les boutons et le rang. */
  private dessinerActions(): void {
    const ctrl = this.ctrl;

    const attente = this.etat.attente;
    // Hors choix, plus de bouton ici : appeler des copains se fait par la carte « +2 copains »
    // au début de la main (DL.8), dessinée avec le rang.
    if (!attente) return;

    // Choix d'un pouvoir ou d'un équipement : il se joue en touchant sa cible sur la cour
    // (voir `ciblesDesPouvoirs`) ; il ne reste ici que « Passer ».
    const options: { texte: string; action: () => void; couleur?: number }[] = [];
    const lignes: (typeof options)[] = [];
    for (let i = 0; i < options.length; i += 4) lignes.push(options.slice(i, i + 4));
    // « Passer » ne sert presque jamais (demande de Clément) : on le garde pour le Délégué.
    // Ailleurs, on touche la cible.
    // Filet de sécurité : sans surveillante à toucher, le mot d'excuse se passe aussi.
    const sansCible = attente.options.length === 0;
    // Le mot d'excuse du Délégué peut aussi se garder (demande de Clément) : éloigner Mme Josiane
    // n'arrange pas toujours.
    // Même chose pour la bousculade du Bagarreur, facultative (DS.2).
    const passerUtile = pouvoirFacultatif(attente.effet) || sansCible;
    const fin = passerUtile
      ? [
          {
            texte: TEXTES.boutons.passer,
            action: () => {
              this.departToboggan = null;
              this.agir(() => ctrl.passer());
            },
          },
        ]
      : [];
    if (this.attenteHorsRang()) {
      if (fin.length > 0) lignes.push(fin);
      lignes.forEach((l, i) => this.rangeeBoutons(Y_ACTIONS + i * 72, l));
    } else {
      // Chouchou : on garde le rang visible pour y prendre le 2e élève.
      this.rangeeBoutons(Y_ACTIONS, fin);
    }
  }

  // -------------------------------------------------------------------------
  // Le rang et le glisser-déposer
  // -------------------------------------------------------------------------

  /**
   * Le bouton « +2 copains » (DL.8) : un gros rond jaune qui respire, juste au-dessus du coin droit
   * de la main, sous le pouce. Le toucher appelle les copains.
   */
  /**
   * Le rond « +2 copains » (DL.11) : un gros jeton jaune au trait noir, deux cartes de la pioche en
   * éventail qui en sortent, le « +2 » en autocollant et « copains » sur un ruban à la couleur de
   * l'équipe. Un halo respire autour tant qu'on peut appeler ; il s'enfonce sous le pouce.
   */
  private boutonAppel(n: number): Phaser.GameObjects.Container {
    const rayon = 60;
    const bande = this.bandeActive;
    const couleur = equipeDe(bande).couleur;
    const halo = this.add.graphics();
    halo.fillStyle(COULEURS.jaune, 0.45);
    halo.fillCircle(0, 0, rayon + 10);
    const g = this.add.graphics();
    forme(g, contourRond(0, 0, rayon, graineDe(n, 41)), {
      remplissage: COULEURS.jaune,
      trait: 5,
      ombre: 7,
    });
    // Reflet en haut à gauche, comme sur un bouton en plastique.
    g.fillStyle(0xffffff, 0.55);
    g.fillEllipse(-26, -34, 30, 14);
    // Deux cartes de la pioche, face cachée, en éventail.
    const L = 34;
    const H = 48;
    const dos = (
      [
        [-14, -16, -0.32],
        [8, -20, 0.18],
      ] as const
    ).map(([x, y, r], k) => {
      const d = this.add.graphics();
      forme(d, contourRect(-L / 2, -H / 2, L, H, 6, graineDe(k, 53), 0.4), {
        remplissage: couleur,
        trait: 3,
      });
      forme(d, contourRect(-L / 2 + 5, -H / 2 + 5, L - 10, H - 10, 4, graineDe(k, 54), 0.3), {
        remplissage: bande === 'rouge' ? 0xf4a29b : 0xa9bdf0,
        trait: 2,
      });
      d.fillStyle(0xffffff, 0.9);
      d.fillCircle(0, -2, 7);
      d.lineStyle(2, COULEURS.encre, 1);
      d.strokeCircle(0, -2, 7);
      return d.setPosition(x, y).setRotation(r);
    });
    // Le « +2 » en autocollant : blanc, gros trait noir.
    const nombre = this.add
      .text(14, 10, `+${n}`, {
        fontFamily: POLICE,
        fontSize: '46px',
        color: '#ffffff',
        fontStyle: '700',
        stroke: '#1d1d1b',
        strokeThickness: 10,
      })
      .setOrigin(0.5)
      .setRotation(-0.08);
    // « copains » sur un ruban à la couleur de l'équipe, à cheval sur le bas du rond.
    const mot = this.add
      .text(0, rayon - 4, TEXTES.boutons.appelerBas(n), {
        fontFamily: POLICE,
        fontSize: '21px',
        color: COULEURS.texteSombre,
        fontStyle: '700',
      })
      .setOrigin(0.5);
    const ruban = this.add.graphics();
    const lr = mot.width + 26;
    forme(ruban, contourRect(-lr / 2, rayon - 21, lr, 34, 12, graineDe(n, 47), 0.5), {
      remplissage: couleur,
      trait: 3,
      ombre: 3,
    });
    const c = this.add.container(CENTRE_APPEL.x, CENTRE_APPEL.y, [
      halo,
      g,
      ...dos,
      nombre,
      ruban,
      mot,
    ]);
    c.setSize(rayon * 2 + 10, rayon * 2 + 30);
    c.setInteractive({ useHandCursor: true });
    c.on('pointerdown', () => c.setScale(0.9));
    c.on('pointerout', () => c.setScale(1));
    c.on('pointerup', () => {
      c.setScale(1);
      jouerSon('bouton');
      this.agir(() => this.ctrl.appeler());
    });
    this.ajouter(c);
    // Le halo respire ; les deux cartes se dandinent un peu, comme si elles voulaient sortir.
    this.tweens.add({
      targets: halo,
      scale: 1.22,
      alpha: 0,
      duration: 1100,
      repeat: -1,
      ease: 'Sine.easeOut',
    });
    this.tweens.add({
      targets: dos,
      y: '-=5',
      duration: 520,
      yoyo: true,
      repeat: -1,
      ease: 'Sine.easeInOut',
    });
    return c;
  }

  /**
   * Le rang d'une bande, en bas. `interactif` : ses cartes se touchent et se glissent ; sinon il
   * reste juste visible (pendant un choix hors du rang, ou le temps de voir la fin de son coup).
   */
  private dessinerRang(bande: Bande, interactif: boolean, auRepos = false): void {
    this.rangVisible = bande;
    const e = this.etat;
    const j = e.joueurs[bande];
    // Le couloir et la CPE sont dessinés autour de la cour (portail, bureau) : plus de compteurs ici.
    // Plus de « Touche un élève » au-dessus du rang (DF.24) : le tuto l'expliquera.
    // Appeler des copains (DL.8, DL.11) : un rond « +2 copains » au-dessus du coin droit de la main,
    // là où le pouce cherche ses cartes.
    const appel =
      interactif && !e.attente && this.ctrl.phase === 'jeu' && bande === this.bandeActive
        ? this.ctrl.nombreAppel
        : 0;
    if (appel > 0) this.boutonAppel(appel);
    if (j.rang.length === 0 && interactif) {
      this.texte(
        LARGEUR / 2,
        appel > 0 ? RANG.y - RANG.hauteurCarte / 2 - 40 : RANG.y,
        aide(TEXTES.hud.rangVide, FUN.hud.rangVide, this.etat.tour),
        22,
        COULEURS.texteSombre,
        {
          fontStyle: '600',
          align: 'center',
          wordWrap: { width: LARGEUR - 80 },
          stroke: '#fff6e4',
          strokeThickness: 6,
        },
      ).setOrigin(0.5);
      return;
    }
    const attente = interactif ? e.attente : null;
    const optionsChouchou =
      attente?.options.filter((o): o is Extract<Option, { type: 'poser' }> => o.type === 'poser') ??
      null;

    // Les nouveaux venus volent jusqu'à leur place : copains appelés depuis le portail, élève
    // rappelé depuis son îlot, élève repêché depuis le bureau de la CPE.
    const avant = this.rangAvant?.bande === bande ? this.rangAvant : null;
    const portailBande = positionLieu(this.cour, bande, 'portail');
    let nouveaux = 0;
    // Distribution ou main qui remonte : une seule fois, au premier dessin du rang qui suit.
    const distribuer = this.distribuer && this.animations;
    const lever = !distribuer && this.leverMain && this.animations && !auRepos;
    this.distribuer = false;
    this.leverMain = false;
    if (distribuer && j.rang.length > 0) jouerSon('pioche');
    j.rang.forEach((el, i) => {
      const malade = j.infirmerie.includes(el.id);
      const cibles = !interactif
        ? []
        : optionsChouchou
          ? optionsChouchou.filter((o) => o.eleveId === el.id).map((o) => o.cible)
          : malade
            ? []
            : this.tuto !== null
              ? ciblesTuto(e, this.tuto, el.id)
              : ciblesPossibles(e, el.id);
      const pose = poseCarteRang(i, j.rang.length);
      const { x } = pose;
      const carte = this.carte(el, x, pose.y, malade, !interactif || cibles.length > 0);
      carte.setRotation(pose.rotation);
      // Au repos (tour d'en face) : la main descend et pâlit, on voit qu'on ne joue pas (DL.7).
      if (auRepos) carte.setY(pose.y + DESCENTE_REPOS).setAlpha(0.6);
      if (interactif) {
        this.rendreTouchable(carte, el, malade, cibles.length > 0);
        if (cibles.length > 0) this.rendreDeplacable(carte, el, cibles, optionsChouchou !== null);
      }
      if (avant && !avant.ids.has(el.id) && this.animations) {
        const portail = avant.origines.get(el.id) ?? portailBande;
        const delai = avant.debut + DUREE_ARRIVEE_CARTE * 0.25 * nouveaux++;
        const angle = carte.rotation;
        carte.setPosition(portail.x, portail.y).setScale(0.4).setAngle(-30).setAlpha(0);
        this.tweens.add({
          targets: carte,
          alpha: 1,
          duration: 80,
          delay: delai,
        });
        this.tweens.addCounter({
          from: 0,
          to: 1,
          delay: delai,
          duration: DUREE_ARRIVEE_CARTE,
          ease: 'Sine.easeInOut',
          onUpdate: (tw) => {
            const v = tw.getValue() ?? 0;
            carte.setPosition(
              portail.x + (x - portail.x) * v,
              portail.y + (pose.y - portail.y) * v - Math.sin(v * Math.PI) * 140,
            );
            carte.setScale(0.4 + 0.6 * v);
            carte.setRotation(angle + (1 - v) * -0.5);
          },
          onComplete: () => {
            this.tweens.add({
              targets: carte,
              scaleY: 0.85,
              scaleX: 1.12,
              duration: 70,
              yoyo: true,
            });
          },
        });
      } else if (distribuer) {
        this.distribuerCarte(carte, i, portailBande);
      } else if (lever) {
        // La main rangée remonte, carte après carte, quand le tour revient au joueur.
        const alpha = carte.alpha;
        carte.setY(carte.y + DESCENTE_REPOS).setAlpha(0.6);
        this.tweens.add({
          targets: carte,
          y: carte.y - DESCENTE_REPOS,
          alpha,
          delay: i * 45,
          duration: 300,
          ease: 'Back.easeOut',
        });
      }
    });
  }

  /**
   * Une carte distribuée (DX.3) : elle sort de la pioche, petite et de travers, file à sa place
   * en tournant, rebondit en s'écrasant un peu à l'arrivée. Les cartes partent l'une après
   * l'autre, de gauche à droite, comme données par une main.
   */
  private distribuerCarte(carte: Phaser.GameObjects.Container, i: number, depart: Point): void {
    const cible = { x: carte.x, y: carte.y, rotation: carte.rotation, alpha: carte.alpha };
    const tourne = (i % 2 === 0 ? -1 : 1) * 0.7;
    const delai = 120 + i * 85;
    carte
      .setPosition(depart.x, depart.y)
      .setRotation(cible.rotation + tourne)
      .setScale(0.45)
      .setAlpha(0);
    this.tweens.add({ targets: carte, alpha: cible.alpha, delay: delai, duration: 60 });
    this.tweens.addCounter({
      from: 0,
      to: 1,
      delay: delai,
      duration: 420,
      ease: 'Back.easeOut',
      onStart: () => {
        if (i > 0) vibrer('prise');
      },
      onUpdate: (tw) => {
        const v = tw.getValue() ?? 0;
        const w = Math.min(1, v);
        carte.setPosition(
          depart.x + (cible.x - depart.x) * w,
          depart.y + (cible.y - depart.y) * v - Math.sin(w * Math.PI) * 90,
        );
        carte.setRotation(cible.rotation + tourne * (1 - v));
        carte.setScale(0.45 + 0.55 * w);
      },
      onComplete: () => {
        carte.setPosition(cible.x, cible.y).setRotation(cible.rotation).setScale(1);
        this.tweens.add({
          targets: carte,
          scaleY: 0.88,
          scaleX: 1.08,
          duration: 70,
          yoyo: true,
        });
      },
    });
  }

  /**
   * Le fond d'une carte de la main (DL.15) : une carte de collection, cadre épais à la couleur de
   * l'équipe, panneau clair avec un éclat derrière la tête.
   */
  private fondCollection(
    bande: Bande,
    contour: { x: number; y: number }[],
    interieur: { x: number; y: number }[],
  ): Phaser.GameObjects.Graphics {
    const { largeurCarte: l, hauteurCarte: h } = RANG;
    const eq = equipeDe(bande);
    const k = Phaser.Display.Color.IntegerToColor(eq.couleur);
    const pale = (v: number): number => Math.round(v + (255 - v) * 0.3);
    const g = this.add.graphics();
    forme(g, contour, { remplissage: eq.couleur, ombre: 6, trait: 3.5 });
    forme(g, interieur, { remplissage: eq.clair, trait: 2.5 });
    const cy = -h / 2 + 70;
    g.fillStyle(Phaser.Display.Color.GetColor(pale(k.red), pale(k.green), pale(k.blue)), 1);
    // Les rayons s'arrêtent au bord du panneau clair.
    const m = MARGE_CADRE + 2;
    const dedans = (pts: { x: number; y: number }[]): { x: number; y: number }[] =>
      decouperRect(pts, -l / 2 + m, -h / 2 + m, l / 2 - m, h / 2 - m);
    const n = 16;
    const R = 120;
    for (let i = 0; i < n; i += 2) {
      const a = (i / n) * Math.PI * 2;
      const b = ((i + 1) / n) * Math.PI * 2;
      const rayon = dedans([
        { x: 0, y: cy },
        { x: Math.cos(a) * R, y: cy + Math.sin(a) * R },
        { x: Math.cos(b) * R, y: cy + Math.sin(b) * R },
      ]);
      if (rayon.length > 2) g.fillPoints(rayon, true);
    }
    // Reflet brillant sur le bord gauche.
    g.fillStyle(0xffffff, 0.5);
    g.fillRoundedRect(-l / 2 + 2, -h / 2 + 34, 4, 40, 2);
    return g;
  }

  /**
   * Le cadre de la carte repasse sur le buste à gauche, en bas et à droite ; en haut, la tête sort
   * de la carte (DL.15).
   */
  /**
   * Le bas du cadre repasse sur le débardeur : l'élève s'appuie dessus (DL.18). Sur les côtés, le
   * buste passe devant le cadre (bras et épaules ne sont pas coupés, DL.19) ; en haut, la tête sort.
   */
  private basCadreCollection(bande: Bande): Phaser.GameObjects.Graphics {
    const { largeurCarte: l, hauteurCarte: h } = RANG;
    const m = MARGE_CADRE;
    const g = this.add.graphics();
    g.fillStyle(equipeDe(bande).couleur, 1);
    g.fillRect(-l / 2 + 1, h / 2 - m, l - 2, m - 1);
    g.lineStyle(2.5, COULEURS.encre, 1);
    g.lineBetween(-l / 2 + m, h / 2 - m, l / 2 - m, h / 2 - m);
    g.lineStyle(3.5, COULEURS.encre, 1);
    g.lineBetween(-l / 2 - 1, h / 2, l / 2 + 1, h / 2);
    return g;
  }

  private carte(
    el: Eleve,
    x: number,
    y: number,
    malade: boolean,
    jouable: boolean,
  ): Phaser.GameObjects.Container {
    const { largeurCarte: l, hauteurCarte: h } = RANG;
    const graine = graineDe(x, y) + el.role.length;
    const contour = contourRect(-l / 2, -h / 2, l, h, 12, graine, 0.6);
    const m = MARGE_CADRE;
    const interieur = contourRect(-l / 2 + m, -h / 2 + m, l - 2 * m, h - 2 * m, 8, graine + 3, 0.4);
    const g = this.fondCollection(el.bande, contour, interieur);
    // Tête et débardeur seulement : la carte montre la chasuble de l'élève. La tête sort du haut
    // de la carte (DL.14) ; le cadre repasse sur les côtés et en bas (DL.15).
    const skin = skinActif();
    // Plus de nom écrit sous le portrait (DL.1) : le visage et le chiffre suffisent, la loupe
    // montre le nom et le pouvoir en grand.
    const badge = skin.buste
      ? skin.buste(this, el.bande, el.role, l - 8, HAUTEUR_BUSTE)
      : skin.eleve(this, el.bande, el.role, 84);
    // Bras levés, l'élève déborde sur les cartes voisines : la sienne passe devant elles le temps
    // du geste, sinon la carte de droite recouvrait sa main (DY.2).
    badge.on(EVENEMENT_GESTE, () => this.passerDevant(carte));
    // Le bas du débardeur glisse juste sous le cadre du bas : l'élève s'appuie dessus (DL.18).
    badge.setPosition(0, skin.buste ? h / 2 - m + 3 - HAUTEUR_BUSTE / 2 : -10);
    const trait = this.basCadreCollection(el.bande);
    const enfants: Phaser.GameObjects.GameObject[] = [g, badge, trait];
    if (malade) {
      const voile = this.add.graphics();
      voile.fillStyle(0xbfe3b0, 0.8);
      voile.fillPoints(contour, true);
      const t = this.add
        .text(0, 0, TEXTES.hud.infirmerie, {
          fontFamily: POLICE,
          fontSize: '24px',
          color: COULEURS.texteSombre,
          fontStyle: '700',
          backgroundColor: '#ffffff',
          padding: { x: 6, y: 3 },
        })
        .setOrigin(0.5)
        .setRotation(-0.5);
      enfants.push(voile, t);
    } else if (!jouable) {
      enfants.forEach((o) => (o as unknown as { setAlpha(a: number): void }).setAlpha(0.5));
    }
    const carte = this.add.container(x, y, enfants);
    carte.setSize(l, h).setData(CARTE_MAIN, true);
    // Les cartes sont posées un peu de travers, comme sur une table.
    carte.setRotation(((Math.round(x) % 3) - 1) * 0.03);
    this.ajouter(carte);
    return carte;
  }

  /** Passe la carte devant les autres cartes de la main, sans passer devant le reste de l'écran. */
  private passerDevant(carte: Phaser.GameObjects.Container): void {
    const parent = carte.parentContainer;
    if (!parent) return;
    let derniere: Phaser.GameObjects.GameObject | null = null;
    // Une carte qu'on glisse reste au-dessus de tout.
    for (const o of parent.list) {
      if (o !== carte && o.getData?.(CARTE_MAIN) && !(o.input?.dragState ?? 0)) derniere = o;
    }
    if (derniere && parent.getIndex(derniere) > parent.getIndex(carte))
      parent.moveAbove(carte, derniere);
  }

  private texteFicheEleve(el: Eleve, malade: boolean, jouable: boolean): string {
    const F = TEXTES.fiche;
    const D = FUN.fiche;
    const g = this.etat.tour;
    const suite = malade
      ? aide(F.infirmerie, D.infirmerie, g)
      : jouable
        ? aide(F.glisser, D.glisser, g)
        : aide(F.nonJouable, D.nonJouable, g);
    return `${TEXTES.pouvoirs[el.role]} ${suite}`;
  }

  /** Toucher une carte (sans la glisser) ouvre la fiche de l'élève. */
  private rendreTouchable(
    carte: Phaser.GameObjects.Container,
    el: Eleve,
    malade: boolean,
    jouable: boolean,
  ): void {
    if (!carte.input) carte.setInteractive({ useHandCursor: true });
    let glisse = false;
    const titre = TEXTES.fiche.eleve(el.role, valeur(el.role));
    const texte = this.texteFicheEleve(el, malade, jouable);
    // Doigt posé (DL.3) : la loupe s'ouvre tant qu'on tient la carte ; glisser la referme.
    let loupe: Phaser.GameObjects.Container | null = null;
    let minuteur: Phaser.Time.TimerEvent | null = null;
    const fermerLoupe = (): void => {
      minuteur?.remove();
      minuteur = null;
      loupe?.destroy();
      loupe = null;
    };
    carte.on('pointerdown', () => {
      glisse = false;
      fermerLoupe();
      minuteur = this.time.delayedCall(DELAI_LOUPE, () => {
        minuteur = null;
        if (!glisse && carte.active) loupe = this.dessinerLoupe(el, titre, texte);
      });
      // Le doigt peut se lever ailleurs que sur la carte.
      this.input.once('pointerup', () => {
        if (!glisse) fermerLoupe();
      });
    });
    carte.on('dragstart', () => {
      glisse = true;
      fermerLoupe();
    });
    carte.on('pointerup', () => {
      if (glisse) return;
      fermerLoupe();
      // Toucher (ou lâcher sans glisser) : la loupe reste ouverte jusqu'au toucher suivant.
      this.montrerFiche(
        titre,
        texte,
        { x: carte.x, y: carte.y - RANG.hauteurCarte / 2 },
        { eleve: el },
      );
    });
  }

  private rendreDeplacable(
    carte: Phaser.GameObjects.Container,
    el: Eleve,
    cibles: string[],
    chouchou: boolean,
  ): void {
    this.input.setDraggable(carte, true);
    const depart = { x: carte.x, y: carte.y };
    let ficheGlisse: Phaser.GameObjects.Container | null = null;
    let pantin: PantinVisuel | null = null;
    let doigt = { x: carte.x, y: carte.y };
    // Pastille sous l'élève tenu : l'îlot où il tombera si on le lâche maintenant.
    let survol: Phaser.GameObjects.Arc | null = null;
    // Ombre portée de l'élève soulevé (DX.4) : elle suit le doigt avec un peu de retard.
    let ombre: Phaser.GameObjects.Ellipse | null = null;
    // Aperçu du coup sous le doigt : plaquage, goûters, chemin, victoire.
    let dernierVise: string | null = null;
    let objetsApercu: Phaser.GameObjects.GameObject[] = [];
    const effacerApercu = (): void => {
      for (const o of objetsApercu) {
        this.tweens.killTweensOf(o);
        o.destroy();
      }
      objetsApercu = [];
    };
    const animer = (_t: number, delta: number): void => {
      pantin?.suivre(doigt.x, doigt.y, Math.min(delta, 50) / 1000);
      if (ombre) {
        const k = Math.min(1, delta / 60);
        const ox = doigt.x + DECALAGE_OMBRE.x;
        const oy = doigt.y + DECALAGE_OMBRE.y;
        ombre.setPosition(ombre.x + (ox - ombre.x) * k, ombre.y + (oy - ombre.y) * k);
        // Plus le doigt va vite, plus l'ombre s'étire.
        const v = Math.min(1, Math.abs(ox - ombre.x) / 40);
        ombre.setScale(1 + v * 0.35, 1 - v * 0.2);
      }
      const vise = noeudSous(this.cour, cibles, { x: doigt.x, y: doigt.y - VISEE }, RAYON_DEPOT);
      if (survol) {
        survol.setVisible(vise !== null);
        if (vise) survol.setPosition(this.pos(vise).x, this.pos(vise).y);
      }
      if (vise !== dernierVise) {
        dernierVise = vise;
        effacerApercu();
        // Un petit « tic » (son et vibration) : ici, on peut le lâcher (DX.8).
        if (vise) jouerSon('survol');
        if (vise) {
          objetsApercu = this.montrerApercu(
            chouchou
              ? { type: 'choisir', option: { type: 'poser', eleveId: el.id, cible: vise } }
              : { type: 'envoyer', eleveId: el.id, cible: vise },
            vise,
          );
          if (pantin) this.dyn.bringToTop(pantin.conteneur);
        }
      }
    };
    const lacher = (): void => {
      this.events.off('update', animer);
      effacerApercu();
      dernierVise = null;
      pantin?.destroy();
      pantin = null;
      survol?.destroy();
      survol = null;
      ombre?.destroy();
      ombre = null;
    };

    carte.on('dragstart', (p: Phaser.Input.Pointer) => {
      // Le doigt du joueur remplace celui du guide (tuto).
      this.mainGuide?.setVisible(false);
      // Pendant le glisser, la fiche est une simple bulle (rien à toucher pour la fermer).
      ficheGlisse = this.bulle(
        TEXTES.fiche.eleve(el.role, valeur(el.role)),
        this.texteFicheEleve(el, false, true),
      );
      this.montrerCibles(el, cibles);
      jouerSon('prise');
      doigt = { x: p.worldX, y: p.worldY };
      if (this.animations) {
        // La carte s'efface : c'est l'élève lui-même qu'on tient par le col.
        carte.setAlpha(0.01);
        // L'îlot visé grossit (DL.6) : un grand disque jaune qui respire sous l'élève tenu.
        survol = this.ajouter(this.add.circle(0, 0, RAYON_ILOT + 18, COULEURS.allume, 0.5));
        survol.setStrokeStyle(5, COULEURS.encre, 0.6);
        survol.setVisible(false);
        this.tweens.add({
          targets: survol,
          scale: 1.18,
          duration: 380,
          yoyo: true,
          repeat: -1,
          ease: 'Sine.easeInOut',
        });
        ombre = this.ajouter(
          this.add.ellipse(
            doigt.x + DECALAGE_OMBRE.x,
            doigt.y + DECALAGE_OMBRE.y,
            84,
            24,
            COULEURS.encre,
            0.22,
          ),
        );
        pantin = new PantinVisuel(this, el, doigt.x, doigt.y);
        this.ajouter(pantin.conteneur);
        this.events.on('update', animer);
      } else {
        this.dyn.bringToTop(carte);
        carte.setScale(1.15);
      }
    });
    carte.on('drag', (p: Phaser.Input.Pointer, x: number, y: number) => {
      doigt = { x: p.worldX, y: p.worldY };
      // Sans animations, la carte passe au-dessus du doigt pour ne pas cacher l'îlot visé (DL.6).
      if (!pantin) carte.setPosition(x, y - 110);
    });
    carte.on('dragend', (p: Phaser.Input.Pointer) => {
      this.cacherCibles();
      ficheGlisse?.destroy();
      ficheGlisse = null;
      const avecPantin = pantin !== null;
      lacher();
      const visee = { x: p.worldX, y: p.worldY - (avecPantin ? VISEE : 110) };
      const cible = noeudSous(this.cour, cibles, visee, RAYON_DEPOT);
      const ok =
        cible !== null &&
        this.agir(
          () =>
            chouchou
              ? this.ctrl.choisir({ type: 'poser', eleveId: el.id, cible })
              : this.ctrl.envoyer(el.id, cible),
          chouchou,
        );
      if (!ok) {
        this.mainGuide?.setVisible(true);
        // Lâché sur la cour, mais pas là : la carte fait « non-non » en revenant (DX.11). Ramené
        // sur la main (on a changé d'avis), elle revient simplement.
        const surLaCour = p.worldY < RANG.y - RANG.hauteurCarte / 2;
        if (surLaCour && this.animations) {
          vibrerMotif([15, 60, 15]);
          const angle = carte.angle;
          this.time.delayedCall(200, () => {
            if (!carte.active) return;
            this.tweens.add({
              targets: carte,
              angle: { from: angle - 9, to: angle + 9 },
              duration: 70,
              yoyo: true,
              repeat: 2,
              ease: 'Sine.easeInOut',
              onComplete: () => carte.setAngle(angle),
            });
          });
        }
        // Retour au rang : la carte revient en rebondissant.
        if (avecPantin) {
          carte.setPosition(p.worldX, p.worldY - HAUTEUR_PRISE / 2);
          carte.setAlpha(1);
          carte.setScale(0.8);
        }
        this.tweens.add({
          targets: carte,
          x: depart.x,
          y: depart.y,
          scale: 1,
          duration: 260,
          ease: 'Back.easeOut',
        });
      }
    });
  }

  /**
   * Montre ce que ferait le coup avant qu'on lâche l'élève : l'adversaire qui serait plaqué, le
   * chemin à la craie qui s'allongerait, les goûters qui seraient ramassés, la victoire.
   */
  private montrerApercu(action: Action, cible: string): Phaser.GameObjects.GameObject[] {
    const a = apercu(this.etat, action);
    if (!a) return [];
    const objets: Phaser.GameObjects.GameObject[] = [];
    const bande = this.bandeActive;
    const couleur = equipeDe(bande).couleur;
    const p = this.pos(cible);

    // Le chemin gagné, en pointillés de la couleur de la bande.
    if (a.nouvellesAllees.length > 0) {
      const g = this.ajouter(this.add.graphics());
      g.lineStyle(14, couleur, 0.85);
      for (const i of a.nouvellesAllees) {
        const [u, v] = this.cour.allees[i] as [string, string];
        this.pointillesTrajet(g, this.trajetAllee(u, v), 16, 12);
      }
      this.tweens.add({ targets: g, alpha: 0.4, duration: 380, yoyo: true, repeat: -1 });
      objets.push(g);
    }

    const bulle = (x: number, y: number, mot: string, taille: number): void => {
      const t = this.texte(x, y, mot, taille, '#ffe066', {
        fontStyle: 'bold',
        stroke: COULEURS.texteSombre,
        strokeThickness: 6,
      })
        .setOrigin(0.5)
        .setAngle(-6);
      this.tweens.add({ targets: t, scale: 1.12, duration: 300, yoyo: true, repeat: -1 });
      objets.push(t);
    };

    if (a.victoire) {
      bulle(p.x, p.y - 96, TEXTES.animations.victoire, 40);
    } else if (a.plaque) {
      bulle(p.x, p.y - 82, TEXTES.animations.apercuPlaque(a.plaque), 26);
    }

    // Les goûters qui seraient ramassés sautillent avec leur valeur.
    for (const gouter of a.gouters) {
      const c = this.positionGouter(gouter.region);
      const anneau = this.ajouter(this.add.circle(c.x, c.y, 34));
      anneau.setStrokeStyle(6, COULEURS.allume, 1);
      this.tweens.add({
        targets: anneau,
        scale: 1.25,
        alpha: 0.4,
        duration: 320,
        yoyo: true,
        repeat: -1,
      });
      objets.push(anneau);
      bulle(c.x, c.y - 50, `+${gouter.bonsPoints}`, 30);
    }
    return objets;
  }

  private montrerCibles(el: Eleve, cibles: string[]): void {
    for (const id of cibles) {
      const n = this.cour.noeuds[id];
      const p = this.pos(id);
      this.surbrillances.push(this.anneauCible(p, n?.type === 'cabane' ? 78 : RAYON_ILOT + 8));
      const dessus = sommet(this.etat, id);
      const badge = this.badges.get(id);
      if (dessus && dessus.bande !== el.bande && badge) {
        this.trembler(badge);
        this.surbrillances.push(badge);
      }
    }
  }

  private cacherCibles(): void {
    for (const o of this.surbrillances) {
      this.tweens.killTweensOf(o);
      if (o instanceof Phaser.GameObjects.Arc) o.destroy();
    }
    // Remet les badges tremblants à leur place.
    for (const [id, badge] of this.badges) {
      const p = this.pos(id);
      badge.setPosition(p.x, p.y);
    }
    this.surbrillances = [];
  }

  /**
   * Juste après un coup : on laisse voir l'atterrissage un instant, rang caché et écran bloqué,
   * puis vient l'écran « Passe le téléphone ».
   */
  private dessinerFinDeTour(): void {
    // La bande qui vient de jouer voit encore son rang (le téléphone est toujours dans ses mains) :
    // les copains appelés y arrivent.
    this.dessinerRang(this.bandeVue, false, true);
    const suivante = this.etat.courant;
    const annonce = this.ordi
      ? suivante === this.ordi.humain
        ? TEXTES.passe.bientotToi
        : TEXTES.passe.bientotOrdi
      : TEXTES.passe.bientot(suivante);
    this.bandeauTour(annonce, suivante, false);
    const bloc = this.ajouter(
      this.add.rectangle(GAUCHE, HAUT, DROITE - GAUCHE, BAS - HAUT, 0x000000, 0.001),
    );
    bloc.setOrigin(0, 0).setInteractive();
  }

  private voile(alpha: number): void {
    const v = this.ajouter(
      this.add.rectangle(GAUCHE, HAUT, DROITE - GAUCHE, BAS - HAUT, COULEURS.fondSombre, alpha),
    );
    v.setOrigin(0, 0);
    v.setInteractive();
  }

  /**
   * Fiche de la cour, au lancement (demandes de Clément) : la vraie cour reste visible et se
   * légende elle-même par quelques bulles ; un bandeau en haut donne le nom et le contexte, un
   * volet en bas la règle spéciale et « C'est parti ! ». En ligne, le volet servira d'écran
   * d'attente (`attenteAdversaire`).
   */
  private dessinerPresentation(): void {
    const P = TEXTES.presentation;
    const infos = P.cours[this.cour.id];
    // La cour déjà dessinée passe dans un plateau qu'on recentre (et réduit si besoin) entre le
    // bandeau et le volet.
    const plateau = this.add.container(0, 0);
    const objets = [...this.dyn.list];
    this.dyn.removeAll(false);
    plateau.add(objets);
    this.dyn.add(plateau);
    // La cour ne se touche pas pendant la fiche.
    const bloc = this.ajouter(
      this.add.rectangle(GAUCHE, HAUT, DROITE - GAUCHE, BAS - HAUT, COULEURS.fondSombre, 0.12),
    );
    bloc.setOrigin(0, 0).setInteractive();
    const cx = LARGEUR / 2;

    // Bandeau du haut : le nom de la cour et le contexte, par-dessus le bandeau de jeu.
    const fondHaut = this.ajouter(this.add.graphics());
    const titre = this.texte(cx, HAUT + 22, this.cour.nom, 34, COULEURS.texteSombre, {
      fontFamily: POLICE_TITRE,
      fontStyle: '700',
    }).setOrigin(0.5, 0);
    let bas = titre.y + titre.height;
    if (infos) {
      const t = this.texte(cx, bas + 6, infos.contexte, 18, COULEURS.texteSombre, {
        fontStyle: '500',
        align: 'center',
        wordWrap: { width: LARGEUR - 90 },
      }).setOrigin(0.5, 0);
      bas = t.y + t.height;
    }
    forme(
      fondHaut,
      contourRect(GAUCHE - 20, HAUT - 30, DROITE - GAUCHE + 40, bas - HAUT + 50, 26, 5),
      {
        remplissage: COULEURS.papier,
        ombre: 6,
      },
    );

    // Volet du bas : la règle spéciale et le bouton (ou l'attente d'un adversaire).
    const regle = this.etat.equipements && infos ? infos.regle : P.sansRegle;
    const yBouton = Math.min(BAS - 64, 1210 + DESCENTE);
    // Le surveillant en pied se tient à gauche de la règle (DS.2) : le texte se pousse à droite.
    const { texture, rig, id } = this.visuel.surveillant;
    const garde = gouterSurveille(this.etat);
    const enPied = garde !== null && this.textures.exists(texture);
    const cxRegle = enPied ? cx + 75 : cx;
    const corps = this.texte(cxRegle, 0, regle, 18, COULEURS.texteSombre, {
      fontStyle: '500',
      align: 'center',
      wordWrap: { width: LARGEUR - (enPied ? 270 : 110) },
    }).setOrigin(0.5, 0);
    const enTete = this.texte(cxRegle, 0, P.regleTitre, 22, COULEURS.texteSombre, {
      fontStyle: '700',
    }).setOrigin(0.5, 0);
    const haut = yBouton - 64 - corps.height - enTete.height - 34;
    enTete.setY(haut + 22);
    corps.setY(enTete.y + enTete.height + 4);
    const fondBas = this.add.graphics();
    forme(fondBas, contourRect(GAUCHE - 20, haut, DROITE - GAUCHE + 40, BAS - haut + 40, 26, 9), {
      remplissage: COULEURS.jaune,
      ombre: 6,
    });
    this.dyn.addAt(fondBas, this.dyn.getIndex(corps));
    // Le plateau : de la toiture de la cabane du haut aux bureaux du bas, centré dans l'espace libre.
    const bleue = this.cour.cabanes.bleu[0];
    const rouge = this.cour.cabanes.rouge[0];
    const dessusCour = bleue ? this.pos(bleue).y - 80 : ZONE_HAUT_COUR;
    const dessousCour = rouge
      ? Math.max(this.pos(rouge).y + 50, positionLieu(this.cour, 'rouge', 'portail').y + 60)
      : haut;
    const libreHaut = bas + 24;
    const libreBas = haut - 12;
    const echelle = Math.min(1, (libreBas - libreHaut) / (dessousCour - dessusCour));
    plateau.setScale(echelle);
    plateau.setPosition(
      (LARGEUR * (1 - echelle)) / 2,
      (libreHaut + libreBas) / 2 - ((dessusCour + dessousCour) / 2) * echelle,
    );
    const surPlateau = (p: Point): Point => ({
      x: plateau.x + p.x * echelle,
      y: plateau.y + p.y * echelle,
    });

    // Les bulles posées sur la cour, qui apparaissent l'une après l'autre.
    const bulles: { ancre: Point; texte: string; dessous?: boolean; decalage?: number }[] = [];
    const cabane = this.cour.cabanes.bleu[0];
    if (cabane) {
      const p = this.pos(cabane);
      bulles.push({ ancre: { x: p.x, y: p.y + 34 }, texte: P.bulles.cabane, dessous: true });
    }
    // Le goûter le plus bas de la cour que personne ne garde : loin de la bulle de la cabane.
    const gardee = gouterSurveille(this.etat);
    const region =
      this.cour.regions.find((r) => r.id === 'bas') ??
      [...this.cour.regions]
        .filter((r) => r.id !== gardee)
        .sort((r1, r2) => this.positionGouter(r2.id).y - this.positionGouter(r1.id).y)[0];
    if (region) {
      const c = this.positionGouter(region.id);
      bulles.push({
        ancre: { x: c.x, y: region.id === 'bas' ? c.y + 22 : c.y - 26 },
        texte: P.bulles.gouter(this.cour.seuilBonsPoints),
        // Sous le goûter du bas de la récré ; ailleurs, au-dessus, pour ne pas cacher sa cabane.
        dessous: region.id === 'bas',
      });
    }
    const banc = this.etat.equipements
      ? [...this.cour.ilots].reverse().find((id) => this.cour.noeuds[id]?.equipement === 'banc')
      : undefined;
    if (banc) {
      const p = this.pos(banc);
      bulles.push({ ancre: { x: p.x, y: p.y - RAYON_ILOT }, texte: P.bulles.banc });
    }
    if (garde) {
      // Au-dessus de sa tête, pour ne pas la cacher ; en pied à côté, la bulle montre le goûter.
      const m = enPied ? this.positionGouter(garde) : this.positionSurveillante(garde);
      bulles.push({
        ancre: { x: m.x, y: m.y - (enPied ? 36 : 82) },
        texte: P.bulles.josiane,
        // Vers le bord le plus proche, pour ne pas cacher le goûter du milieu.
        decalage: m.x < LARGEUR / 2 ? -110 : 110,
      });
    }
    const posees: Phaser.Geom.Rectangle[] = [];
    const gouters = this.cour.regions.map((r) => surPlateau(this.positionGouter(r.id)));
    const cadre = (c: Phaser.GameObjects.Container): Phaser.Geom.Rectangle =>
      c.getData('cadre') as Phaser.Geom.Rectangle;
    bulles.forEach((b, i) => {
      const poser = (
        dessous: boolean | undefined,
        decalage?: number,
      ): Phaser.GameObjects.Container =>
        this.bulle(null, b.texte, surPlateau(b.ancre), COULEURS.papier, 300, dessous, decalage);
      // Une bulle ne cache ni une autre bulle ni un goûter : sinon elle passe de l'autre côté de
      // ce qu'elle montre, ou de côté (sa pointe reste sur sa cible).
      const gene = (r: Phaser.Geom.Rectangle): boolean =>
        posees.some((q) => Phaser.Geom.Intersects.RectangleToRectangle(q, r)) ||
        gouters.some((g) => Phaser.Geom.Rectangle.Contains(r, g.x, g.y));
      const essais: [boolean | undefined, number | undefined][] = [
        [b.dessous, b.decalage],
        [b.dessous, 150],
        [b.dessous, -150],
        [!b.dessous, b.decalage],
      ];
      let c = poser(b.dessous, b.decalage);
      for (const [dessous, decalage] of essais.slice(1)) {
        if (!gene(cadre(c))) break;
        const autre = poser(dessous, decalage);
        if (gene(cadre(autre))) {
          autre.destroy();
        } else {
          c.destroy();
          c = autre;
        }
      }
      posees.push(cadre(c));
      if (!this.animations) return;
      c.setAlpha(0);
      this.tweens.add({ targets: c, alpha: 1, duration: 220, delay: 300 + i * 450 });
      this.tweens.add({
        targets: c,
        y: { from: 14, to: 0 },
        duration: 320,
        delay: 300 + i * 450,
        ease: 'Back.easeOut',
      });
    });

    // Le surveillant entre, siffle, montre la règle du bras et trépigne en attendant (DS.2).
    if (enPied) {
      const deja = this.enPied !== null;
      const pied = new SurveillantEnPied(
        this,
        texture,
        rig,
        id,
        360,
        Math.max(GAUCHE, 0) + 112,
        haut + 92,
        () => jouerSon('sifflet'),
        !deja,
      );
      this.ajouter(pied.racine);
      this.enPied = pied;
    }

    if (this.attenteAdversaire) {
      const t = this.texte(cx, yBouton, `${P.attente}…`, 26, COULEURS.texteSombre, {
        fontStyle: '700',
      }).setOrigin(0.5);
      this.tweens.add({ targets: t, alpha: 0.4, duration: 700, yoyo: true, repeat: -1 });
      return;
    }
    this.ajouter(
      creerBouton(
        this,
        cx,
        yBouton,
        P.bouton,
        () => {
          if (this.rangement) return;
          const lancer = (): void => {
            this.rangement = false;
            this.presentation = false;
            this.distribuer = true;
            this.enPied = null;
            this.medaillonArrive = true;
            this.rafraichir();
          };
          // Il se range d'un bond à sa place sur la cour, puis la partie commence.
          const pied = this.enPied;
          if (pied && garde && this.animations) {
            this.rangement = true;
            const m = this.positionSurveillante(garde);
            pied.ranger({ x: m.x, y: m.y + 40 }, 0.3, lancer);
          } else {
            lancer();
          }
        },
        { largeur: 400, hauteur: 80, taille: 30, couleur: COULEURS.papier },
      ),
    );
  }

  /** Ce que l'adversaire vient de faire (remplace l'ancien journal en bas de l'écran). */
  private resumeCoupAdverse(cx: number, y: number): void {
    const journal = this.etat.journal;
    const dernier = journal.at(-1);
    if (!dernier) return;
    const lignes: string[] = [];
    for (let i = journal.length - 1; i >= 0; i--) {
      const ev = journal[i] as Evenement;
      if (ev.tour !== dernier.tour) break;
      const p = phraseEvenement(ev, this.cour, tonFun(), i);
      if (p) lignes.unshift(p);
    }
    if (lignes.length === 0) return;
    this.texte(cx, y, TEXTES.passe.resume, 22, COULEURS.texteSombre, {
      fontStyle: '700',
    }).setOrigin(0.5);
    this.texte(cx, y + 24, lignes.slice(-3).join('\n'), 21, COULEURS.texteSombre, {
      fontStyle: '500',
      align: 'center',
      lineSpacing: 6,
      wordWrap: { width: LARGEUR - 170 },
    }).setOrigin(0.5, 0);
  }

  private dessinerPasse(): void {
    const b = this.etat.courant;
    this.voile(0.9);
    const cx = LARGEUR / 2;
    const g = this.ajouter(this.add.graphics());
    panneau(g, 50, 250, LARGEUR - 100, 760, {
      remplissage: b === 'rouge' ? 0xffe1d9 : 0xe1e6ff,
      rayon: 34,
      ombre: 10,
    });
    this.texte(cx, 330, TEXTES.passe.titre, 52, COULEURS.texteSombre, {
      fontStyle: '700',
    }).setOrigin(0.5);
    this.texte(
      cx,
      400,
      TEXTES.passe.a(b),
      38,
      b === 'rouge' ? COULEURS.texteRouge : COULEURS.texteBleu,
      {
        fontStyle: '700',
      },
    ).setOrigin(0.5);
    // Un élève de la bande qui attend, tout content.
    const eleve = skinActif().eleve(this, b, b === 'rouge' ? 'grand' : 'petit', 100);
    eleve.setPosition(cx, 540);
    this.ajouter(eleve);
    this.tweens.add({
      targets: eleve,
      y: 528,
      angle: { from: -3, to: 3 },
      duration: 600,
      yoyo: true,
      repeat: -1,
      ease: 'Sine.easeInOut',
    });
    this.resumeCoupAdverse(cx, 690);
    this.texte(
      cx,
      840,
      aide(TEXTES.passe.cache, FUN.passe.cache, this.etat.tour),
      20,
      COULEURS.texteSombre,
      {
        fontStyle: '500',
        align: 'center',
        wordWrap: { width: LARGEUR - 160 },
      },
    ).setOrigin(0.5);
    this.ajouter(
      creerBouton(
        this,
        cx,
        925,
        TEXTES.boutons.pret(b),
        () => {
          this.ctrl.reprendre();
          this.distribuer = true;
          this.rafraichir();
        },
        { largeur: 440, hauteur: 92, taille: 32, couleur: COULEURS.jaune },
      ),
    );
  }

  private dessinerAide(): void {
    const A = TEXTES.aide;
    this.voile(0.85);
    const fondAide = this.ajouter(this.add.graphics());
    const x0 = 34;
    const largeur = LARGEUR - 68;
    let y = 40;
    this.texte(LARGEUR / 2, y, A.titre, 38, COULEURS.texteSombre, {
      fontFamily: POLICE_TITRE,
      fontStyle: '700',
    }).setOrigin(0.5, 0);
    y += 62;
    for (const para of [A.but, A.tour]) {
      const t = this.texte(x0, y, para, 17, COULEURS.texteSombre, {
        wordWrap: { width: largeur },
        fontStyle: '500',
      });
      y += t.height + 10;
    }
    this.texte(x0, y, A.eleves, 21, COULEURS.texteRouge, { fontStyle: '700' });
    y += 32;
    for (const r of ROLES) {
      const badge = creerBadge(this, 'rouge', r.id, 34);
      badge.setPosition(x0 + 20, y + 20);
      this.ajouter(badge);
      const nom = this.texte(x0 + 52, y, TEXTES.roles[r.id], 17, COULEURS.texteSombre, {
        fontStyle: '700',
      });
      const t = this.texte(
        x0 + 52,
        y + nom.height,
        TEXTES.pouvoirs[r.id],
        15,
        COULEURS.texteSombre,
        {
          wordWrap: { width: largeur - 52 },
        },
      );
      y += Math.max(48, nom.height + t.height + 6);
    }
    const speciaux = this.cour.ilots
      .map((id) => this.cour.noeuds[id])
      .filter((n) => n?.equipement && this.etat.equipements);
    if (speciaux.length > 0) {
      y += 4;
      this.texte(x0, y, A.special, 21, COULEURS.texteRouge, { fontStyle: '700' });
      y += 30;
      for (const n of speciaux) {
        if (!n?.equipement) continue;
        const t = this.texte(
          x0,
          y,
          `★ ${n.nom} : ${TEXTES.effetsEquipements[n.equipement]}`,
          16,
          COULEURS.texteSombre,
          { wordWrap: { width: largeur } },
        );
        y += t.height + 8;
      }
    }
    y += 6;
    for (const l of A.legende) {
      const t = this.texte(x0, y, `• ${l}`, 14, '#5b5346', { wordWrap: { width: largeur } });
      y += t.height + 4;
    }
    panneau(fondAide, 14, 24, LARGEUR - 28, Math.min(HAUTEUR - 40, y + 90), { rayon: 28 });
    const yBouton = Math.min(HAUTEUR - 50, y + 46);
    const enLigne = this.enLigne && this.ctrl.phase === 'jeu' ? this.enLigne : null;
    // Chacun son tour : trois boutons côte à côte (Fermer, Mes parties, Abandonner).
    const trois = enLigne?.correspondance === true;
    const ecart = trois ? 216 : 150;
    const largeurB = trois ? 200 : 260;
    this.ajouter(
      creerBouton(
        this,
        enLigne ? LARGEUR / 2 - ecart : LARGEUR / 2,
        yBouton,
        A.fermer,
        () => {
          this.aideOuverte = false;
          this.abandonDemande = false;
          this.rafraichir();
        },
        { largeur: enLigne ? largeurB : 300, hauteur: 64, couleur: COULEURS.jaune },
      ),
    );
    // Chacun son tour : quitter la partie sans l'abandonner, elle attend dans « Mes parties ».
    if (trois) this.boutonMesParties(yBouton, 200);
    // En ligne : abandonner la partie (l'ami gagne). Il faut toucher deux fois.
    if (enLigne) {
      this.ajouter(
        creerBouton(
          this,
          LARGEUR / 2 + ecart,
          yBouton,
          this.abandonDemande ? TEXTES.enLigne.abandonnerSur : TEXTES.enLigne.abandonner,
          () => {
            if (!this.abandonDemande) {
              this.abandonDemande = true;
              this.rafraichir();
              return;
            }
            this.abandonDemande = false;
            this.aideOuverte = false;
            enLigne.abandonner().catch(() => this.bulleErreur('reseau'));
            this.rafraichir();
          },
          { largeur: largeurB, hauteur: 64, taille: trois ? 18 : 22, couleur: COULEURS.rouge },
        ),
      );
    }
  }

  /**
   * Conseil pour débuter (DN.1) : une bulle posée à côté de ce dont elle parle, qui ne bloque pas
   * le jeu. Elle s'en va d'elle-même dès que le joueur joue (un coup, un choix), ou d'un toucher.
   */
  private dessinerConseil(): void {
    if (!this.conseilsActifs || this.tourOrdi || this.ctrl.phase !== 'jeu') return;
    const bande = this.bandeActive;
    const tour = this.etat.tour;
    const signature = `${bande}:${tour}:${this.etat.journal.length}:${this.etat.attente ? 1 : 0}`;
    let montre = this.conseilMontre;
    // Le joueur a joué depuis : le conseil a servi, il s'en va.
    if (montre && montre.signature !== signature) montre = this.conseilMontre = null;
    let nouveau = false;
    if (!montre) {
      const id = prochainConseil(
        this.etat,
        this.ctrl.phase,
        this.conseilsVus[bande],
        this.tourDernierConseil[bande] === tour,
      );
      // Le rond « +2 copains » n'est pas là (main pleine, pioche vide) : on en parlera plus tard.
      if (!id || (id === 'appeler' && this.ctrl.nombreAppel === 0)) return;
      this.conseilsVus[bande].add(id);
      if (this.conseilsVus.rouge.size + this.conseilsVus.bleu.size >= 2 * NB_CONSEILS) tutoPasse();
      if (id !== 'pouvoir') this.tourDernierConseil[bande] = tour;
      montre = this.conseilMontre = { id, signature };
      nouveau = true;
    }
    const id = montre.id;
    const C = TEXTES.conseils;
    const { ancre, dessous } = this.ancreConseil(id, bande);
    const c = this.bulle(C.titre, C[id], ancre ?? undefined, COULEURS.papier, 440, dessous);
    let cadre = c.getData('cadre') as Phaser.Geom.Rectangle;
    // Pendant un choix, la consigne jaune est déjà sur l'îlot : le conseil se met à l'autre bout
    // de la cour pour ne pas la cacher.
    const a = this.etat.attente;
    if (!ancre && a && this.pos(a.effet.ilot).y > (MONTEE + BAS) / 2) {
      c.y = MONTEE + 140 - cadre.top;
      cadre = new Phaser.Geom.Rectangle(cadre.x, cadre.y + c.y, cadre.width, cadre.height);
    }
    // La croix déborde du coin : la bulle se pousse un peu pour qu'elle reste à l'écran.
    const deborde = cadre.right + 24 - DROITE;
    if (deborde > 0) {
      c.x = -deborde;
      cadre = new Phaser.Geom.Rectangle(cadre.x - deborde, cadre.y, cadre.width, cadre.height);
    }
    // La croix pour fermer, sur le coin de la bulle.
    const fermer = this.add.container(cadre.right - 6, cadre.top + 6);
    const rond = this.add.graphics();
    rond.fillStyle(COULEURS.jaune, 1).fillCircle(0, 0, 22);
    rond.lineStyle(3, COULEURS.encre, 1).strokeCircle(0, 0, 22);
    rond.lineBetween(-7, -7, 7, 7).lineBetween(-7, 7, 7, -7);
    fermer.add(rond);
    fermer.setSize(56, 56).setInteractive({ useHandCursor: true });
    fermer.on('pointerup', () => {
      this.conseilMontre = null;
      // Fermé à la main : on garde le silence jusqu'au tour suivant.
      this.tourDernierConseil[bande] = tour;
      this.rafraichir(true);
    });
    c.add(fermer);
    // « Plus de conseils », en petit sous la bulle (ou dessus quand elle est en bas d'écran).
    const sous = cadre.bottom + 40 < BAS - 200;
    const couper = this.texte(
      cadre.right - 8,
      sous ? cadre.bottom + 8 : cadre.top - 8,
      C.couper,
      19,
      COULEURS.texteSombre,
      { fontStyle: '600', stroke: '#fff6e4', strokeThickness: 6 },
    ).setOrigin(1, sous ? 0 : 1);
    couper.setInteractive({ useHandCursor: true }).on('pointerup', () => {
      this.conseilMontre = null;
      this.conseilsActifs = false;
      ecrireConseils(false);
      this.rafraichir(true);
    });
    if (nouveau && this.animations) {
      c.setAlpha(0);
      couper.setAlpha(0);
      this.tweens.add({ targets: [c, couper], alpha: 1, duration: 260, delay: 250 });
    }
  }

  /** Le point vers lequel pointe la bulle d'un conseil, et si elle va dessous (DN.1). */
  private ancreConseil(id: ConseilId, bande: Bande): { ancre: Point | null; dessous: boolean } {
    const cible = cibleConseil(this.etat, id, bande);
    if (!cible) return { ancre: null, dessous: false };
    switch (cible.type) {
      case 'appel':
        return { ancre: { x: CENTRE_APPEL.x, y: CENTRE_APPEL.y - 54 }, dessous: false };
      case 'allee': {
        const a = this.pos(cible.de);
        const b = this.pos(cible.vers);
        return { ancre: { x: (a.x + b.x) / 2, y: (a.y + b.y) / 2 - 8 }, dessous: false };
      }
      case 'gouter': {
        const p = this.positionGouter(cible.region);
        return { ancre: { x: p.x, y: p.y - 40 }, dessous: false };
      }
      case 'surveillante': {
        const p = this.positionSurveillante(cible.region);
        return { ancre: { x: p.x, y: p.y - 70 }, dessous: false };
      }
      case 'noeud': {
        const p = this.pos(cible.id);
        const r = this.cour.noeuds[cible.id]?.type === 'cabane' ? 76 : RAYON_ILOT;
        // Une cabane en haut de l'écran : la bulle se met dessous pour rester visible.
        const dessous = p.y - r - 200 < MONTEE + 130;
        return { ancre: { x: p.x, y: dessous ? p.y + r : p.y - r }, dessous };
      }
    }
  }

  // -------------------------------------------------------------------------
  // Sensations : atterrissage, plaquage, secousses, goûters, cinématiques, sons
  // -------------------------------------------------------------------------

  /**
   * Met en scène un coup en trois temps : l'élève est annoncé (il se ramasse en l'air), il tombe
   * (impact, poussière, « BOUM »), puis chaque conséquence se joue sur la cour, l'une après
   * l'autre : l'adversaire file chez la CPE, le goûter vole au cartable, la surveillante marche,
   * les copains arrivent du portail… Les panneaux des moments marquants viennent après.
   */
  private animer(
    nouveaux: Evenement[],
    grandsFreres: boolean,
    duree: number,
    fouineLoin = false,
  ): void {
    const plan = planAnimations(nouveaux);
    // Origine des effets à distance (éternuement) : l'îlot où l'élève vient d'arriver.
    const derniereCible = [...nouveaux].reverse().find((ev) => ev.type === 'pose');
    const origine =
      derniereCible?.type === 'pose' && this.cour.noeuds[derniereCible.cible]
        ? this.pos(derniereCible.cible)
        : { x: LARGEUR / 2, y: 500 };
    for (const { ev, debut } of plan) {
      const jouer = (): void => this.animerEvenement(ev, origine);
      if (debut === 0 || !this.animations) {
        jouer();
        continue;
      }
      // Un 2e élève posé plus tard dans le coup (Chouchou appliqué tout seul) reste caché
      // jusqu'à son arrivée.
      const badge = ev.type === 'pose' ? this.badgeSur(ev.cible) : undefined;
      badge?.setAlpha(0);
      this.time.delayedCall(debut, () => {
        badge?.setAlpha(1);
        jouer();
      });
    }
    if (!this.animations) return;
    let suite = cinematiquesPour(nouveaux, grandsFreres, fouineLoin);
    // La vidéo de ce pouvoir est déjà passée à la pose : le choix qui le résout ne la remontre pas.
    const dejaMontre = this.pouvoirDejaMontre;
    this.pouvoirDejaMontre = null;
    if (dejaMontre) suite = suite.filter((c) => roleDuPouvoir(c) !== dejaMontre);
    // Vidéo du pouvoir dès que l'élève est posé, puis le pouvoir se résout (DV.7).
    const aLaPose = this.videoALaPose(nouveaux, suite);
    if (aLaPose) {
      suite = suite.filter((c) => c !== aLaPose);
      this.time.delayedCall(DELAI_VIDEO_POSE, () => {
        // Un panneau du coup d'avant est encore là : la vidéo passe juste après lui.
        if (this.cinematiqueEnCours) this.cinematiques.unshift(aLaPose);
        else this.cinematiqueVideo(aLaPose, true);
      });
    }
    if (suite.length === 0) return;
    // Les panneaux attendent que la cour ait montré le coup.
    this.time.delayedCall(duree, () => {
      this.cinematiques.push(...suite);
      if (!this.cinematiqueEnCours) this.cinematiqueSuivante();
    });
  }

  /**
   * Le moment de pouvoir à montrer dès la pose (DV.7) : celui de l'élève qui vient d'être posé,
   * que son pouvoir se soit appliqué tout seul (il est dans `suite`) ou qu'il attende un choix
   * (le joueur choisit après la vidéo). Seulement si le skin a la vidéo.
   */
  private videoALaPose(nouveaux: Evenement[], suite: Cinematique[]): Cinematique | undefined {
    const pose = nouveaux.find((ev) => ev.type === 'pose');
    if (pose?.type !== 'pose') return undefined;
    // La case de BD du pouvoir se pose à côté de cet élève (DU.9).
    this.lieuPouvoir = this.cour.noeuds[pose.cible] ? this.pos(pose.cible) : null;
    const skin = skinActif();
    const aUneVideo = (c: Cinematique): boolean => {
      const role = roleDuPouvoir(c);
      return !!role && !!c.bande && !!skin.videoPouvoir?.(c.bande, role);
    };
    const direct = suite.find((c) => roleDuPouvoir(c) === pose.role && aUneVideo(c));
    if (direct) return direct;
    const attente = this.etat.attente?.effet;
    if (attente?.type !== 'pouvoir' || attente.eleveId !== pose.eleveId) return undefined;
    const cin = cinematiqueDuPouvoir(attente.role, pose.bande);
    if (!cin || !aUneVideo(cin)) return undefined;
    this.pouvoirDejaMontre = attente.role;
    return cin;
  }

  private animerEvenement(ev: Evenement, origine: Point): void {
    switch (ev.type) {
      case 'pose':
        if (this.cour.noeuds[ev.cible]?.type === 'ilot') {
          this.atterrissage(ev.cible, ev.plaque);
          if (ev.plaque) this.reactionSurveillant('indigne');
        } else {
          jouerSon('pose');
        }
        break;
      case 'glissade':
        jouerSon('glissade');
        this.glissade(ev.depart, ev.arrivee);
        break;
      case 'region':
        this.ramasserGouter(ev.region, ev.bande, ev.bonsPoints);
        this.reactionSurveillant('surprise');
        break;
      case 'appel':
      case 'pioche':
        jouerSon('pioche');
        this.copainsArrivent(ev.bande);
        this.cartesVersMainAdverse(ev.bande, ev.nombre);
        break;
      case 'cpe':
        this.partirPunition(this.pos(ev.ilot), ev.bande, ev.role);
        this.reactionSurveillant('colere');
        break;
      case 'infirmerie':
        this.eternuement(origine, ev.bande);
        break;
      case 'rappel':
      case 'repechage':
        // La carte de l'élève vole elle-même jusqu'au rang (voir dessinerRang).
        jouerSon('pioche');
        break;
      case 'surveillante':
        this.marcheSurveillante(ev.position, ev.pas);
        break;
      case 'courant':
        this.tourbillon(ev.anneau);
        break;
      case 'fin':
        this.victoire(
          ev.raison === 'cabane',
          this.videoDeFin(ev.gagnant, ev.raison) !== undefined,
          this.aPerdu(ev.gagnant),
        );
        break;
      default:
        break;
    }
  }

  /** Le courant de la piscine (DB.3) : un tourbillon de flèches autour du grand bain. */
  private tourbillon(anneau: string[]): void {
    if (!this.animations || anneau.length === 0) return;
    const pts = anneau.map((id) => this.pos(id));
    const cx = pts.reduce((t, p) => t + p.x, 0) / pts.length;
    const cy = pts.reduce((t, p) => t + p.y, 0) / pts.length;
    const r = Math.max(...pts.map((p) => Math.hypot(p.x - cx, p.y - cy))) * 0.62;
    // Sens du courant (DQ.7) : 1 = sens des aiguilles d'une montre à l'écran, -1 = sens inverse.
    const [p0, p1] = pts as [Point, Point];
    const sens = (p0.x - cx) * (p1.y - cy) - (p0.y - cy) * (p1.x - cx) >= 0 ? 1 : -1;
    // Le tourbillon dessiné dans le sens horaire, retourné en miroir pour le sens inverse.
    const m = (x: number, y: number) => ({ x: sens * x, y });
    // Dans le calque du plateau : redessiner l'écran l'efface (sinon, ses tweens arrêtés, il restait
    // affiché pour toujours, jusque sur l'écran de fin).
    const g = this.ajouter(this.add.graphics()).setPosition(cx, cy);
    for (let k = 0; k < 4; k++) {
      const a0 = (k * Math.PI) / 2 + 0.2;
      const a1 = a0 + Math.PI / 2 - 0.5;
      for (const [l, c] of [
        [14, COULEURS.encre],
        [7, 0xffffff],
      ] as const) {
        g.lineStyle(l, c, 1);
        g.beginPath();
        for (let s = 0; s <= 16; s++) {
          const a = a0 + ((a1 - a0) * s) / 16;
          const q = m(Math.cos(a) * r, Math.sin(a) * r);
          if (s === 0) g.moveTo(q.x, q.y);
          else g.lineTo(q.x, q.y);
        }
        g.strokePath();
        const bout = { x: Math.cos(a1) * r, y: Math.sin(a1) * r };
        const t = { x: -Math.sin(a1), y: Math.cos(a1) };
        const n = { x: Math.cos(a1), y: Math.sin(a1) };
        const q1 = m(bout.x - t.x * 14 + n.x * 12, bout.y - t.y * 14 + n.y * 12);
        const q2 = m(bout.x + t.x * 6, bout.y + t.y * 6);
        const q3 = m(bout.x - t.x * 14 - n.x * 12, bout.y - t.y * 14 - n.y * 12);
        g.beginPath();
        g.moveTo(q1.x, q1.y);
        g.lineTo(q2.x, q2.y);
        g.lineTo(q3.x, q3.y);
        g.strokePath();
      }
    }
    g.setScale(0.6).setAlpha(0);
    this.tweens.add({ targets: g, alpha: 1, scale: 1, duration: 220, ease: 'Back.easeOut' });
    this.tweens.add({ targets: g, angle: 120 * sens, duration: 900, ease: 'Sine.easeInOut' });
    this.emporterPiles({ x: cx, y: cy }, 900);
    this.tweens.add({
      targets: g,
      alpha: 0,
      delay: 700,
      duration: 300,
      onComplete: () => g.destroy(),
    });
    jouerSon('glissade');
    this.onomatopee(cx, cy, 'GLOUGLOU !', 34, '#bfefff');
  }

  /**
   * Les piles de l'anneau suivent le tourbillon : chacune glisse en arc autour du grand bain,
   * de sa bouée jusqu'à la suivante, en tanguant un peu, en même temps que les flèches tournent.
   */
  private emporterPiles(centre: Point, duree: number): void {
    const vu = this.courantVu;
    if (!vu) return;
    const trajets = [...vu].map(([arrivee, depart]) => {
      const a = this.pos(depart);
      const b = this.pos(arrivee);
      const angA = Math.atan2(a.y - centre.y, a.x - centre.x);
      let d = Math.atan2(b.y - centre.y, b.x - centre.x) - angA;
      d = Math.atan2(Math.sin(d), Math.cos(d));
      const rA = Math.hypot(a.x - centre.x, a.y - centre.y);
      const rB = Math.hypot(b.x - centre.x, b.y - centre.y);
      return { arrivee, a, angA, d, rA, rB };
    });
    const placer = (v: number): void => {
      for (const t of trajets) {
        const ang = t.angA + t.d * v;
        const r = t.rA + (t.rB - t.rA) * v;
        const dx = centre.x + Math.cos(ang) * r - t.a.x;
        const dy = centre.y + Math.sin(ang) * r - t.a.y;
        const pieces = this.piecesPile.get(t.arrivee) ?? [];
        for (const o of pieces) {
          const base = (o as unknown as Phaser.GameObjects.GameObject).getData('base') as
            Point | undefined;
          if (base) o.setPosition(base.x + dx, base.y + dy);
        }
        // L'élève tangue sur sa bouée pendant le voyage.
        this.badges.get(t.arrivee)?.setAngle(Math.sin(v * Math.PI * 2) * 10);
      }
    };
    const finir = (): void => {
      if (this.courantVu !== vu) return;
      this.courantVu = null;
    };
    this.tweens.addCounter({
      from: 0,
      to: 1,
      duration: duree,
      ease: 'Sine.easeInOut',
      onUpdate: (tw) => placer(tw.getValue() ?? 0),
      onComplete: () => {
        placer(1);
        for (const t of trajets) this.badges.get(t.arrivee)?.setAngle(0);
        finir();
      },
      // Redessin en plein courant : la cour est redessinée avec les piles à leur nouvelle place.
      onStop: finir,
    });
  }

  private secousse(force: number, duree = 180): void {
    if (this.animations) this.cameras.main.shake(duree, force);
  }

  /** Grosse onomatopée dessinée qui surgit puis s'envole. */
  private onomatopee(x: number, y: number, mot: string, taille = 34, couleur = '#ffe066'): void {
    const t = this.texte(x, y, mot, taille, couleur, {
      fontStyle: 'bold',
      stroke: COULEURS.texteSombre,
      strokeThickness: 7,
    })
      .setOrigin(0.5)
      .setScale(0.3)
      .setAngle(Phaser.Math.Between(-10, 6));
    this.tweens.add({ targets: t, scale: 1, duration: 200, ease: 'Back.easeOut' });
    this.tweens.add({
      targets: t,
      alpha: 0,
      y: y - 34,
      delay: 620,
      duration: 280,
      onComplete: () => t.destroy(),
    });
  }

  /**
   * Les trois temps de l'arrivée : l'élève apparaît au-dessus de l'îlot et se ramasse (annonce),
   * tombe (action), s'écrase et rebondit (conséquence). S'il plaque, la chute est plus sèche,
   * l'image se fige un instant et l'adversaire s'aplatit dessous.
   */
  private atterrissage(id: string, plaque: RoleId | undefined): void {
    const badge = this.badgeSur(id);
    if (!badge || !this.animations) {
      jouerSon(plaque ? 'plaque' : 'pose');
      return;
    }
    const y0 = badge.y;
    // Annonce : en l'air, ramassé en boule, il prend son élan.
    badge.setY(y0 - 120).setScale(1.15, 0.85);
    this.tweens.add({
      targets: badge,
      y: y0 - 136,
      scaleX: 0.9,
      scaleY: 1.15,
      duration: ANNONCE,
      ease: 'Quad.easeOut',
      onComplete: () => {
        // Action : la chute.
        this.tweens.add({
          targets: badge,
          y: y0,
          scaleX: 1,
          scaleY: 1,
          duration: plaque ? 200 : 300,
          ease: 'Quad.easeIn',
          onComplete: () => {
            // Conséquence : écrasement, puis retour en forme.
            badge.setScale(1.3, 0.72);
            this.tweens.add({
              targets: badge,
              scaleX: 1,
              scaleY: 1,
              duration: 340,
              ease: 'Elastic.easeOut',
              easeParams: [1.2, 0.5],
            });
            if (plaque) this.plaquage(id, badge, plaque);
            else jouerSon('pose');
          },
        });
      },
    });
  }

  private plaquage(id: string, badge: Phaser.GameObjects.Container, role: RoleId): void {
    const p = this.pos(id);
    jouerSon('plaque');
    this.ambiance.effrayer();
    // Arrêt sur image (DX.5) : tout se fige 90 ms sur une image de choc (éclat blanc cerclé
    // d'encre), puis la secousse et le reste partent d'un coup : le choc a du poids.
    if (this.animations) {
      this.tweens.timeScale = 0;
      const eclat = this.ajouter(this.add.graphics());
      const pts: Point[] = [];
      for (let k = 0; k < 20; k++) {
        const r = k % 2 === 0 ? 92 : 46;
        const a = (k / 20) * Math.PI * 2 + 0.1;
        pts.push({ x: p.x + Math.cos(a) * r, y: p.y - 10 + Math.sin(a) * r * 0.8 });
      }
      forme(eclat, pts, { remplissage: 0xffffff, trait: 5 });
      this.time.delayedCall(90, () => {
        eclat.destroy();
        this.tweens.timeScale = 1;
        this.secousse(0.016, 260);
      });
    } else {
      this.secousse(0.014, 240);
    }
    // Le nuage de bagarre, par-dessus l'îlot (DF.38).
    jouerIncrust(this, 'plaquage', p.x, p.y - 10, 260);
    // L'adversaire plaqué : son badge s'aplatit sous l'élève, avec des étoiles qui tournent.
    const adv = this.bandeActive === 'rouge' ? 'bleu' : 'rouge';
    const plaqueBadge = this.ajouter(creerBadge(this, adv, role, 40));
    plaqueBadge.setPosition(p.x, p.y + 28).setScale(1.3, 0.4);
    this.dyn.moveBelow(plaqueBadge, badge);
    this.tweens.add({
      targets: plaqueBadge,
      x: p.x - RAYON_ILOT - 22,
      y: p.y - 30,
      scaleX: 0.65,
      scaleY: 0.65,
      delay: 380,
      duration: 260,
      ease: 'Quad.easeOut',
      onComplete: () => plaqueBadge.destroy(),
    });
    for (let k = 0; k < 3; k++) {
      const etoile = this.texte(p.x, p.y + 20, '★', 22, '#ffe066', {
        stroke: COULEURS.texteSombre,
        strokeThickness: 4,
      }).setOrigin(0.5);
      const a0 = (k / 3) * Math.PI * 2;
      this.tweens.addCounter({
        from: 0,
        to: 1,
        duration: 600,
        onUpdate: (tw) => {
          const v = tw.getValue() ?? 0;
          const a = a0 + v * Math.PI * 2;
          etoile.setPosition(p.x + Math.cos(a) * 44, p.y + 26 + Math.sin(a) * 12);
          etoile.setAlpha(1 - v * 0.6);
        },
        onComplete: () => etoile.destroy(),
      });
    }
    // Nuage de poussière.
    for (let k = 0; k < 10; k++) {
      const a = (k / 10) * Math.PI * 2;
      const nuage = this.ajouter(this.add.circle(p.x, p.y + 24, 10, 0xe6d8b4, 0.95));
      nuage.setStrokeStyle(2, COULEURS.encre, 0.8);
      this.tweens.add({
        targets: nuage,
        x: p.x + Math.cos(a) * 74,
        y: p.y + 24 + Math.sin(a) * 34,
        scale: 1.9,
        alpha: 0,
        duration: 480,
        ease: 'Quad.easeOut',
        onComplete: () => nuage.destroy(),
      });
    }
    this.onomatopee(p.x, p.y - 70, TEXTES.animations.boum, 40);
  }

  /** Toboggan : l'élève glisse d'un îlot à l'autre en tournoyant. */
  private glissade(depart: string, arrivee: string): void {
    const badge = this.badgeSur(arrivee);
    if (!badge) return;
    const a = this.pos(depart);
    const b = this.pos(arrivee);
    badge.setPosition(a.x, a.y);
    this.tweens.add({
      targets: badge,
      x: b.x,
      y: b.y,
      angle: 360,
      duration: 520,
      ease: 'Quad.easeInOut',
      onComplete: () => {
        badge.setAngle(0);
        this.secousse(0.006, 120);
      },
    });
  }

  /**
   * Fait voler un objet de `a` à `b` en cloche, en tournant un peu, puis le détruit et appelle
   * `arrivee`.
   */
  private volerEnCloche(
    objet: Phaser.GameObjects.Container | Phaser.GameObjects.Graphics,
    a: Point,
    b: Point,
    duree: number,
    arrivee?: () => void,
  ): void {
    const hauteur = Math.min(160, 60 + Math.hypot(b.x - a.x, b.y - a.y) * 0.3);
    objet.setPosition(a.x, a.y);
    this.tweens.addCounter({
      from: 0,
      to: 1,
      duration: duree,
      ease: 'Sine.easeInOut',
      onUpdate: (tw) => {
        const v = tw.getValue() ?? 0;
        objet.setPosition(
          a.x + (b.x - a.x) * v,
          a.y + (b.y - a.y) * v - Math.sin(v * Math.PI) * hauteur,
        );
        objet.setAngle(Math.sin(v * Math.PI * 2) * 14);
      },
      onComplete: () => {
        objet.destroy();
        arrivee?.();
      },
    });
  }

  /**
   * Un élève part à la punition (DL.13) : il sursaute sous un carton rouge brandi au-dessus de
   * lui, puis traîne les pieds, tête basse et bras ballants, jusqu'à la pioche (ou au bureau des
   * punis) où il disparaît. Petits nuages de poussière à chaque pas.
   */
  private partirPunition(depuis: Point, bande: Bande, role: RoleId): void {
    jouerSon('cpe');
    const arrivee = positionLieu(this.cour, bande, 'cpe');
    const acteur = skinActif().acteur(this, bande, role, 100);
    const corps = acteur.objet;
    const h = acteur.hauteur;
    // L'acteur a son origine aux pieds : on le pose pour que son milieu soit sur l'îlot.
    const sol = { x: depuis.x, y: depuis.y + h * 0.45 };
    const fin = { x: arrivee.x, y: arrivee.y + h * 0.3 };
    const c = this.ajouter(this.add.container(sol.x, sol.y, [corps]));
    c.setDepth(30);
    // Le carton rouge brandi au-dessus de sa tête.
    const carton = this.add.graphics();
    forme(carton, contourRect(-20, -28, 40, 56, 6, graineDe(sol.x, 3), 0.5), {
      remplissage: 0xe8463c,
      trait: 4,
      ombre: 3,
    });
    carton.fillStyle(0xffffff, 0.5);
    carton.fillRoundedRect(-14, -22, 6, 34, 3);
    carton
      .setPosition(0, -h - 44)
      .setScale(0)
      .setRotation(-0.2);
    c.add(carton);
    const regard = fin.x < sol.x ? -1 : 1;
    const pose = poseRepos();
    pose.regard = regard;
    acteur.poser(pose);

    // 1. Le sursaut et le carton (0 → 0,5 s).
    this.tweens.add({ targets: carton, scale: 1, duration: 220, ease: 'Back.easeOut' });
    this.tweens.add({
      targets: carton,
      rotation: 0.2,
      duration: 90,
      yoyo: true,
      repeat: 2,
      delay: 220,
    });
    this.tweens.addCounter({
      from: 0,
      to: 1,
      duration: 420,
      onUpdate: (tw) => {
        const v = tw.getValue() ?? 0;
        const p = poseRepos();
        p.regard = regard;
        // Bras en l'air et petit saut de surprise, puis il retombe, tout penaud.
        const choc = Math.sin(Math.min(1, v * 2) * Math.PI);
        p.saut = -choc * 0.12;
        p.brasG = choc * 1.2;
        p.brasD = -choc * 1.2;
        p.tete = v * 0.18;
        acteur.poser(p);
      },
    });

    // 2. La marche de la honte jusqu'à la pioche (0,5 → 1,4 s).
    const pas = 4;
    let dernierPas = -1;
    this.tweens.addCounter({
      from: 0,
      to: 1,
      delay: 480,
      duration: 900,
      ease: 'Sine.easeIn',
      onStart: () => {
        this.tweens.add({ targets: carton, alpha: 0, y: carton.y - 30, duration: 260 });
      },
      onUpdate: (tw) => {
        const v = tw.getValue() ?? 0;
        const phase = v * pas * Math.PI * 2;
        const p = poseRepos();
        p.regard = regard;
        p.jambeG = Math.sin(phase) * 0.45;
        p.jambeD = -Math.sin(phase) * 0.45;
        p.brasG = -Math.sin(phase) * 0.12;
        p.brasD = -Math.sin(phase) * 0.12;
        p.tete = 0.22;
        p.tronc = regard * 0.08;
        p.rebond = -Math.abs(Math.sin(phase)) * 0.04;
        acteur.poser(p);
        c.setPosition(sol.x + (fin.x - sol.x) * v, sol.y + (fin.y - sol.y) * v);
        c.setScale(1 - v * 0.45);
        const k = Math.floor(v * pas * 2);
        if (k !== dernierPas) {
          dernierPas = k;
          this.poussiere(c.x - regard * 14, c.y);
        }
      },
      onComplete: () => {
        // 3. Il rentre dans la pioche, qui rebondit.
        this.tweens.add({
          targets: c,
          scale: 0,
          alpha: 0,
          duration: 160,
          ease: 'Back.easeIn',
          onComplete: () => {
            c.destroy();
            this.rebondLieu(bande, 'cpe');
          },
        });
      },
    });
  }

  /** Un petit nuage de poussière sous un pas, qui s'efface. */
  private poussiere(x: number, y: number): void {
    const g = this.ajouter(this.add.graphics());
    g.fillStyle(0xffffff, 0.85);
    g.lineStyle(2.5, COULEURS.encre, 0.7);
    for (const [dx, dy, r] of [
      [-8, 0, 7],
      [4, -3, 9],
      [13, 1, 6],
    ] as const) {
      g.fillCircle(dx, dy, r);
      g.strokeCircle(dx, dy, r);
    }
    g.setPosition(x, y).setDepth(29).setScale(0.6);
    this.tweens.add({
      targets: g,
      scale: 1.1,
      alpha: 0,
      y: y - 10,
      duration: 380,
      ease: 'Quad.easeOut',
      onComplete: () => g.destroy(),
    });
  }

  /** Le panneau d'un lieu fait un petit bond : quelqu'un vient d'y arriver ou d'en partir. */
  private rebondLieu(bande: Bande, lieu: Lieu): void {
    const c =
      this.panneauxLieux.get(`${bande}:${lieu}`) ?? this.panneauxLieux.get(`${bande}:portail`);
    if (!c) return;
    this.tweens.add({
      targets: c,
      scaleX: 1.15,
      scaleY: 0.9,
      duration: 90,
      yoyo: true,
      ease: 'Quad.easeOut',
    });
  }

  /**
   * Les copains appelés : la pioche rebondit (leurs cartes volent jusqu'au rang). Plus de
   * mégaphone par-dessus, jugé superflu par Clément (DQ.9).
   */
  private copainsArrivent(bande: Bande): void {
    this.rebondLieu(bande, 'portail');
  }

  /** Atchoum : un nuage de microbes part de l'élève vers le portail de la bande adverse. */
  private eternuement(depuis: Point, bande: Bande): void {
    jouerSon('infirmerie');
    this.onomatopee(depuis.x, depuis.y - 70, TEXTES.animations.atchoum, 32, '#b9f0a0');
    const nuage = this.ajouter(this.add.graphics());
    for (let k = 0; k < 5; k++) {
      const a = (k / 5) * Math.PI * 2;
      nuage.fillStyle(0x9fe08a, 0.95);
      nuage.lineStyle(3, COULEURS.encre, 1);
      nuage.fillCircle(Math.cos(a) * 14, Math.sin(a) * 9, 13);
      nuage.strokeCircle(Math.cos(a) * 14, Math.sin(a) * 9, 13);
    }
    nuage.fillStyle(0x9fe08a, 1);
    nuage.fillCircle(0, 0, 16);
    this.volerEnCloche(nuage, depuis, positionLieu(this.cour, bande, 'portail'), 620, () =>
      this.rebondLieu(bande, 'portail'),
    );
  }

  /**
   * Mme Josiane marche jusqu'au goûter qu'elle va garder, à petits pas sautillants, en suivant
   * sa ronde (elle longe les goûters qu'elle saute). Plusieurs marches dans un même coup (le
   * Délégué, puis le pas de fin de tour) se suivent : chacune part de là où l'autre s'arrête.
   */
  private marcheSurveillante(position: number, pas: number): void {
    const ronde = this.cour.ronde;
    if (ronde.length === 0 || pas === 0) return;
    const etapes = rondeParcourue(ronde.length, position, pas).map((k) => {
      const id = this.cour.regions.at(ronde[k] as number)?.id;
      return id ? this.positionSurveillante(id) : null;
    });
    if (etapes.some((p) => p === null)) return;
    const points = etapes as Point[];
    const depart = points[0] as Point;
    const fini = (): void => {
      this.marchesEnCours = Math.max(0, this.marchesEnCours - 1);
      // La dernière marche finie, on la montre de nouveau là où le moteur la place.
      this.surveillanteVue = this.marchesEnCours > 0 ? position : null;
    };
    this.marchesEnCours += 1;
    // On la place au départ (elle y est peut-être déjà), puis on la déplace d'autant.
    const deplacer = (p: Point): void => {
      const ici = this.ancreJosiane;
      if (!ici) return;
      const dx = p.x - ici.x;
      const dy = p.y - ici.y;
      for (const o of this.objetsJosiane) {
        const t = o as unknown as Phaser.GameObjects.Components.Transform;
        if (o.active) t.setPosition(t.x + dx, t.y + dy);
      }
      this.ancreJosiane = p;
    };
    deplacer(depart);
    // Le coup de sifflet est sur son médaillon ; à défaut, l'onomatopée sur la cour.
    if (this.medaillon?.racine.active) this.medaillon.reagir('sifflet');
    else this.onomatopee(depart.x, depart.y - 40, TEXTES.animations.sifflet, 26, '#e2c8ff');
    jouerSon('sifflet');
    const segments = points.length - 1;
    const arrivee = points[segments] as Point;
    this.tweens.addCounter({
      from: 0,
      to: 1,
      duration: DUREE_CONSEQUENCE,
      ease: 'Sine.easeInOut',
      onUpdate: (tw) => {
        const v = tw.getValue() ?? 0;
        const k = Math.min(segments - 1, Math.floor(v * segments));
        const a = points[k] as Point;
        const b = points[k + 1] as Point;
        const u = v * segments - k;
        // Petits pas : elle sautille 5 fois par goûter.
        const saut = Math.abs(Math.sin(v * Math.PI * 5 * segments)) * 10;
        // Il regarde où il va.
        if (Math.abs(b.x - a.x) > 2) this.medaillon?.regarder(b.x - a.x);
        deplacer({ x: a.x + (b.x - a.x) * u, y: a.y + (b.y - a.y) * u - saut });
      },
      onComplete: () => {
        deplacer(arrivee);
        this.medaillon?.regarder(1);
        if (this.marchesEnCours <= 1) this.reactionSurveillant('content');
        fini();
      },
    });
  }

  /** Le goûter ramassé s'envole de la cour jusqu'au cartable de la bande, qui se remplit. */
  private ramasserGouter(regionId: string, bande: Bande, n: number): void {
    jouerSon('gouter');
    if (!this.animations) return;
    const c = this.positionGouter(regionId);
    this.secousse(0.005, 140);
    const anneau = this.ajouter(this.add.circle(c.x, c.y, 20));
    anneau.setStrokeStyle(5, COULEURS.allume, 1);
    this.tweens.add({
      targets: anneau,
      scale: 3.2,
      alpha: 0,
      duration: 500,
      ease: 'Quad.easeOut',
      onComplete: () => anneau.destroy(),
    });
    this.onomatopee(c.x, c.y - 40, TEXTES.animations.gouter(n), 30);
    // Les cases à remplir : celles qui suivent les goûters déjà rangés dans le cartable.
    const cases = this.cartables[bande];
    const total = this.etat.joueurs[bande].bonsPoints;
    for (let k = 0; k < n; k++) {
      const index = total - n + k;
      const cible = cases[Math.min(index, cases.length - 1)];
      if (!cible) continue;
      const biscuit = this.ajouter(this.add.graphics());
      this.dessinerBiscuit(biscuit, 0, 0, 14);
      biscuit.setVisible(false);
      this.time.delayedCall(k * 140, () => {
        biscuit.setVisible(true);
        this.volerEnCloche(biscuit, c, { x: cible.x, y: cible.y + MONTEE }, 700, () => {
          this.secousse(0.003, 80);
          this.gouterArrive(bande);
        });
      });
    }
  }

  /**
   * La vidéo qui suivra la transition, s'il y en a une : la fête du gagnant, ou, sur le téléphone
   * qui a perdu, notre Grand qui boude (DW.7). Elle a sa propre bande son : la fanfare ou le son
   * de défaite ne joue alors pas en plus (sinon on l'entend deux fois).
   */
  private videoDeFin(gagnant: Bande, raison: RaisonFin): string | undefined {
    if (!this.animations || this.tuto !== null) return undefined;
    // Le perdant ne voit pas la fête de l'autre bande : il voit la sienne bouder.
    if (this.aPerdu(gagnant)) return skinActif().videoDefaite?.(adversaire(gagnant));
    if (raison === 'sonnerie') return undefined;
    return skinActif().videoVictoire?.(gagnant, raison, this.donnees.carte);
  }

  /** Notre bande, quand ce téléphone joue un camp (contre l'ordinateur ou en ligne). */
  private maBande(): Bande | null {
    return this.enLigne ? this.enLigne.bande : this.ordi ? adversaire(this.ordi.bande) : null;
  }

  /** Ce téléphone a perdu la partie (jamais à deux sur le même téléphone). */
  private aPerdu(gagnant: Bande): boolean {
    const moi = this.maBande();
    return moi !== null && moi !== gagnant;
  }

  private victoire(parCabane: boolean, videoAVenir = false, perdu = false): void {
    // Le tutoriel joue la fanfare sur son propre écran de fin de leçon.
    if (!videoAVenir && this.tuto === null) jouerSon(perdu ? 'defaite' : 'victoire');
    // Pas de confettis pour le perdant : son Grand boude dans la vidéo de défaite.
    if (!this.animations || perdu) return;
    if (parCabane) this.secousse(0.02, 400);
    const couleurs = [COULEURS.rouge, COULEURS.bleu, COULEURS.allume, COULEURS.craie, 0x8fbf6a];
    for (let k = 0; k < 50; k++) {
      const x = Phaser.Math.Between(20, LARGEUR - 20);
      const c = this.ajouter(
        this.add.rectangle(x, -20, 10, 16, couleurs[k % couleurs.length] as number),
      );
      c.setAngle(Phaser.Math.Between(0, 180));
      this.tweens.add({
        targets: c,
        y: BAS + 30,
        x: x + Phaser.Math.Between(-80, 80),
        angle: c.angle + Phaser.Math.Between(200, 600),
        delay: Phaser.Math.Between(0, 700),
        duration: Phaser.Math.Between(1600, 2600),
        onComplete: () => c.destroy(),
      });
    }
  }

  private tweenCinematique(config: Phaser.Types.Tweens.TweenBuilderConfig): void {
    const t = this.tweens.add(config);
    this.tweensCinematique.add(t);
    t.once('complete', () => this.tweensCinematique.delete(t));
  }

  /**
   * Cinématique provisoire : un bandeau qui traverse l'écran avec un pictogramme. L'emplacement
   * (`dessinerPictogramme`) est prêt à recevoir l'animation définitive. Toucher la passe.
   */
  private cinematiqueSuivante(): void {
    const cin = this.cinematiques.shift();
    if (!cin) {
      this.cinematiqueEnCours = null;
      return;
    }
    const id = cin.id;
    if (!cin.sansVideo && this.cinematiqueVideo(cin)) return;
    // Moment qui n'existe qu'en vidéo (Fouine, Petit) : sans vidéo, on ne montre rien.
    if (CINEMATIQUES_VIDEO_SEULE.includes(id)) {
      this.cinematiqueSuivante();
      return;
    }
    const T = TEXTES.cinematiques;
    const C =
      id === 'gouter'
        ? T.gouter(
            cin.bande ?? 'rouge',
            nomGouter(this.cour, cin.region ?? ''),
            cin.bonsPoints ?? 1,
          )
        : T[id];
    const SONS: Record<CinematiqueId, SonId> = {
      cpe: 'cpe',
      infirmerie: 'infirmerie',
      grandsFreres: 'grandsFreres',
      sonnerie: 'sonnerie',
      gouter: 'gouter',
      toboggan: 'glissade',
      delegue: 'pioche',
      fouine: 'pose',
      petit: 'plaque',
      populaire: 'pioche',
      bagarreur: 'glissade',
      teleporteur: 'pose',
    };
    jouerSon(SONS[id]);
    const fond = this.add.rectangle(
      GAUCHE,
      HAUT,
      DROITE - GAUCHE,
      BAS - HAUT,
      COULEURS.fondSombre,
      0.55,
    );
    fond.setOrigin(0, 0).setInteractive();
    const bandeau = this.add.graphics();
    const COULEURS_PANNEAU: Record<CinematiqueId, number> = {
      cpe: 0xc9a7f0,
      infirmerie: 0xff9f9f,
      sonnerie: 0xffd84d,
      grandsFreres: 0x9fb3ff,
      gouter: 0xffc48a,
      toboggan: 0x8fe3cf,
      delegue: 0xb8c2ff,
      fouine: 0xc8e6a0,
      petit: 0xffb3d1,
      populaire: 0xffc8e6,
      bagarreur: 0xffb38a,
      teleporteur: 0xc9b3ff,
    };
    const couleur = COULEURS_PANNEAU[id];
    forme(bandeau, contourRect(-40, 470, LARGEUR + 80, 340, 30, 31, 3), {
      remplissage: couleur,
      trait: 7,
      ombre: 12,
    });
    const picto = this.add.graphics();
    this.dessinerPictogramme(picto, id, 150, 640, cin);
    if (id === 'sonnerie') picto.setVisible(false);
    const style = { fontFamily: POLICE, color: COULEURS.texteSombre };
    const titre = this.add
      .text(270, 610, C.titre, {
        ...style,
        fontSize: '46px',
        fontStyle: '700',
        wordWrap: { width: LARGEUR - 290 },
      })
      .setOrigin(0, 0.5);
    const sous = this.add
      .text(270, 700, C.sous, {
        ...style,
        fontSize: '24px',
        fontStyle: '500',
        wordWrap: { width: LARGEUR - 300 },
      })
      .setOrigin(0, 0.5);
    const passer = this.add
      .text(LARGEUR / 2, 860, TEXTES.cinematiques.passer, {
        ...style,
        color: COULEURS.texteClair,
        fontSize: '18px',
      })
      .setOrigin(0.5)
      .setAlpha(0.8);
    const scene = this.add.container(-LARGEUR, 0, [bandeau, picto, titre, sous]);
    const gouter = picto.getData('gouter') as number | undefined;
    if (gouter !== undefined) {
      scene.add(this.add.image(picto.x, picto.y, cleGouter(gouter)).setScale(170 / 512));
    }
    const imagePicto = picto.getData('image') as string | undefined;
    if (imagePicto) scene.add(this.add.image(picto.x, picto.y, imagePicto).setScale(190 / 512));
    // Le réveil qui sonne remplace le pictogramme de la sonnerie (DF.38).
    if (id === 'sonnerie') jouerIncrust(this, 'sonnerie', 150, 640, 240, { parent: scene });
    const tout = this.add.container(0, 0, [fond, scene, passer]).setDepth(1000);
    this.cinematiqueEnCours = tout;

    let fini = false;
    const finir = (): void => {
      if (fini) return;
      fini = true;
      this.tweenCinematique({
        targets: scene,
        x: LARGEUR,
        duration: 220,
        ease: 'Quad.easeIn',
        onComplete: () => {
          tout.destroy();
          this.cinematiqueSuivante();
        },
      });
      this.tweenCinematique({ targets: [fond, passer], alpha: 0, duration: 220 });
    };
    this.tweenCinematique({ targets: scene, x: 0, duration: 280, ease: 'Back.easeOut' });
    this.tweenCinematique({
      targets: picto,
      angle: { from: -6, to: 6 },
      duration: 180,
      yoyo: true,
      repeat: 5,
    });
    if (id === 'sonnerie') this.secousse(0.01, 700);
    fond.on('pointerup', finir);
    this.time.delayedCall(1100, finir);
  }

  /**
   * Vidéo du pouvoir, si le skin actif en a une (pour l'instant : le Contagieux). Elle couvre
   * l'écran, le titre du panneau s'affiche par-dessus après l'éternuement, et toucher la passe.
   * Si la vidéo ne démarre pas (réseau, navigateur), on retombe sur le panneau habituel.
   * Renvoie `false` quand il n'y a pas de vidéo à jouer.
   */
  private cinematiqueVideo(cin: Cinematique, figer = false): boolean {
    const skin = skinActif();
    const gouter = cin.id === 'gouter';
    const role = roleDuPouvoir(cin);
    const creme = gouter
      ? skin.videoGouter?.(this.cour.regions.findIndex((r) => r.id === cin.region))
      : undefined;
    const url = gouter
      ? creme?.url
      : role
        ? cin.bande && skin.videoPouvoir?.(cin.bande, role)
        : undefined;
    if (!url) return false;

    // Pouvoir : plus de plein écran (DU.9). La vidéo joue dans une case de BD penchée, posée à
    // côté de l'élève, sur la cour juste assombrie ; toucher n'importe où la passe. Le goûter,
    // filmé en carré, joue de même dans une case carrée posée à côté de l'îlot où il était (DU.10).
    const fond = this.add
      .rectangle(GAUCHE, HAUT, DROITE - GAUCHE, BAS - HAUT, 0x000000, 0.35)
      .setOrigin(0, 0)
      .setInteractive();
    const video = this.add.video(0, 0);
    const CASE_L = creme ? 460 : 420;
    const CASE_H = creme ? 460 : 560;
    const lieu = creme && cin.region ? this.positionGouter(cin.region) : this.lieuPouvoir;
    // Le goûter garde la place de « Miam ! » sous sa case, au-dessus de la main.
    const sousCase = creme ? 150 : 0;
    // Goûter détouré (DU.11) : la vidéo est plus grande que la case, la gourmandise peut en sortir.
    const detouree = creme?.detouree === true;
    const coteVideo = detouree ? CASE_L / (1 - 2 * DEBORD_GOURMANDISE) : CASE_L;
    const debord = (coteVideo - CASE_L) / 2;
    const place = this.placeCasePouvoir(CASE_L + 2 * debord, CASE_H + 2 * debord + sousCase, lieu);
    const placeCase = { ...place, y: place.y - sousCase / 2 };
    this.lieuPouvoir = null;
    const laCase = this.add
      .container(placeCase.x, placeCase.y, [
        ombreCaseManga(this, CASE_L, CASE_H),
        video,
        cadreMangaRect(this, CASE_L, CASE_H),
      ])
      .setAngle(placeCase.angle);
    const decor: Phaser.GameObjects.GameObject[] = [laCase];
    const T = TEXTES.cinematiques;
    const C =
      cin.id === 'gouter'
        ? T.gouter(
            cin.bande ?? 'rouge',
            nomGouter(this.cour, cin.region ?? ''),
            cin.bonsPoints ?? 1,
          )
        : T[cin.id];
    const style = { fontFamily: POLICE, color: COULEURS.texteClair, align: 'center' };
    const yTitre = placeCase.y + CASE_H / 2 + 70;
    const titre = this.add
      .text(LARGEUR / 2, yTitre, C.titre, {
        ...style,
        fontSize: '64px',
        fontStyle: '700',
        stroke: '#1d1a16',
        strokeThickness: 10,
      })
      .setOrigin(0.5)
      .setAlpha(0);
    const sous = this.add
      .text(LARGEUR / 2, yTitre + 80, C.sous, {
        ...style,
        fontSize: '30px',
        fontStyle: '600',
        stroke: '#1d1a16',
        strokeThickness: 7,
        wordWrap: { width: LARGEUR - 80 },
      })
      .setOrigin(0.5)
      .setAlpha(0);
    const passer = this.add
      .text(LARGEUR / 2, placeCase.y - CASE_H / 2 - 40, TEXTES.cinematiques.passer, {
        ...style,
        fontSize: '18px',
        stroke: '#1d1a16',
        strokeThickness: 4,
      })
      .setOrigin(0.5)
      .setAlpha(0.7);
    const tout = this.add
      .container(0, 0, [fond, ...decor, titre, sous, passer])
      .setDepth(1000)
      // À peine visible plutôt qu'invisible : elle capte déjà les touchers pendant que la vidéo
      // se prépare (sinon, à la pose, on pourrait choisir la cible sous la vidéo).
      .setAlpha(figer ? 0.001 : 0);
    this.cinematiqueEnCours = tout;

    // Vidéo à la pose (DV.7) : la partie se fige derrière elle (conséquences du coup, tour de
    // l'ordi, téléphone à passer) et reprend quand elle se termine. Ses propres délais passent
    // donc par l'horloge du navigateur, pas par celle de la scène.
    const figees = figer
      ? this.tweens.getTweens().filter((tw) => !this.tweensCinematique.has(tw) && tw.isPlaying())
      : [];
    for (const tw of figees) tw.pause();
    if (figer) this.time.paused = true;
    const reprendre = (): void => {
      if (!figer) return;
      this.time.paused = false;
      for (const tw of figees) tw.resume();
    };
    const attendre = (ms: number, fn: () => void): void => {
      window.setTimeout(() => {
        if (tout.scene) fn();
      }, ms);
    };
    tout.once(Phaser.GameObjects.Events.DESTROY, reprendre);

    let fini = false;
    let demarree = false;
    const finir = (repli = false): void => {
      if (fini) return;
      fini = true;
      this.tweenCinematique({
        targets: tout,
        alpha: 0,
        duration: repli ? 0 : 260,
        onComplete: () => {
          video.stop();
          tout.destroy();
          reprendre();
          // La vidéo n'a pas pu démarrer : le panneau prend le relais.
          if (repli) this.cinematiques.unshift({ ...cin, sansVideo: true });
          this.cinematiqueSuivante();
        },
      });
    };
    const demarrer = (): void => {
      if (demarree || fini) return;
      demarree = true;
      // La vidéo couvre tout l'écran, quelle que soit sa forme, sans être déformée.
      const w = video.width || LARGEUR;
      const h = video.height || HAUTEUR;
      if (detouree) {
        // En haut l'image, en bas le masque : la case montre le milieu de l'image, et la
        // gourmandise détourée est redessinée par-dessus le cadre, libre d'en sortir.
        const cote = h / 2;
        const echelle = coteVideo / w;
        const marge = w * DEBORD_GOURMANDISE;
        video
          .setScale(echelle)
          .setCrop(marge, cote * DEBORD_GOURMANDISE, w - 2 * marge, cote - 2 * marge);
        video.setPosition(0, (cote / 2) * echelle);
        const calque = calqueGourmandise(this, video, coteVideo);
        if (calque) laCase.add(calque);
      } else {
        // La vidéo remplit la case en largeur ; on n'en garde que le haut (tête et buste). Le
        // goûter, carré dans une case carrée, est montré entier.
        const echelle = CASE_L / w;
        const hVisible = Math.min(h, CASE_H / echelle);
        const haut = Math.min(h - hVisible, h * 0.04);
        video.setScale(echelle).setCrop(0, haut, w, hVisible);
        video.setPosition(0, -(haut + hVisible / 2 - h / 2) * echelle);
      }
      // La case arrive d'un coup, en se penchant, comme une case de manga.
      this.tweenCinematique({
        targets: laCase,
        scale: { from: 1.35, to: 1 },
        angle: { from: -placeCase.angle * 2, to: placeCase.angle },
        duration: 320,
        ease: 'Back.easeOut',
      });
      this.tweenCinematique({ targets: tout, alpha: 1, duration: 160 });
      // Le titre arrive avec l'éternuement, vers la fin : on suit l'horloge de la vidéo, pas
      // celle du jeu, pour rester calé même si le téléphone rame.
      const duree = Math.max(1, video.getDuration() || 4);
      const guetter = (): void => {
        if (fini || video.getCurrentTime() < duree - 0.9) return;
        this.events.off(Phaser.Scenes.Events.UPDATE, guetter);
        this.tweenCinematique({ targets: [titre, sous], alpha: 1, duration: 160 });
        this.tweenCinematique({
          targets: titre,
          scale: { from: 1.6, to: 1 },
          duration: 260,
          ease: 'Back.easeOut',
        });
      };
      this.events.on(Phaser.Scenes.Events.UPDATE, guetter);
      tout.once(Phaser.GameObjects.Events.DESTROY, () =>
        this.events.off(Phaser.Scenes.Events.UPDATE, guetter),
      );
      // Filet de sécurité si la fin de la vidéo n'est jamais annoncée.
      attendre(duree * 1000 + 2000, () => finir());
    };

    // Première image prête : on montre la vidéo.
    video.on(Phaser.GameObjects.Events.VIDEO_PLAY, demarrer);
    video.on(Phaser.GameObjects.Events.VIDEO_COMPLETE, () => {
      if (!fini) attendre(700, () => finir());
    });
    video.on(Phaser.GameObjects.Events.VIDEO_ERROR, () => finir(!demarree));
    // La vidéo est toujours muette : sa bande son passe à part (DV.9). Si la bande n'est pas
    // encore prête, on garde le son de la vidéo quand le navigateur l'accepte.
    const bandeAPart = bandeSonPrete(url);
    let couperBande = (): void => undefined;
    let bandeLancee = false;
    video.on(Phaser.GameObjects.Events.VIDEO_PLAY, () => {
      if (bandeAPart && !bandeLancee) {
        bandeLancee = true;
        couperBande = jouerBandeSon(url);
      }
    });
    tout.once(Phaser.GameObjects.Events.DESTROY, () => couperBande());
    // Le navigateur refuse le son sans geste récent : on rejoue la vidéo en muet.
    video.on(Phaser.GameObjects.Events.VIDEO_LOCKED, () => {
      video.setMute(true);
      video.play();
    });
    fond.on('pointerup', () => finir());
    // La vidéo est d'habitude déjà en mémoire (DV.6) et démarre tout de suite. Sinon, on la
    // prend sur le réseau et on lui laisse un peu plus de temps ; le coup reste visible pendant
    // l'attente. Rien après ce délai : le panneau prend le relais.
    const enMemoire = videoEnMemoire(url);
    attendre(enMemoire ? 2500 : 5000, () => {
      if (!demarree) finir(true);
    });
    const muette = bandeAPart || !lireSons();
    if (enMemoire) video.loadHandler(enMemoire, muette);
    else video.loadURL(url, muette);
    video.play();
    return true;
  }

  /**
   * Où poser la case de BD d'un pouvoir (DU.9) : à côté de l'élève qui vient d'arriver, sans le
   * cacher. Loin du milieu, la case va de l'autre côté ; au milieu, au-dessus ou en dessous.
   * Elle reste entre le haut de l'écran et la main.
   */
  private placeCasePouvoir(
    l: number,
    h: number,
    lieu: Point | null = this.lieuPouvoir,
  ): Point & { angle: number } {
    const p = lieu ?? { x: LARGEUR / 2, y: HAUTEUR / 2 };
    const yMin = HAUT + h / 2 + 90;
    const yMax = RANG.y - RANG.hauteurCarte / 2 - h / 2 - 150;
    const borne = (v: number, a: number, b: number): number => Math.min(Math.max(v, a), b);
    if (Math.abs(p.x - LARGEUR / 2) > 110) {
      const droite = p.x < LARGEUR / 2;
      return {
        x: droite ? Math.min(LARGEUR, DROITE) - l / 2 - 26 : Math.max(0, GAUCHE) + l / 2 + 26,
        y: borne(p.y, yMin, Math.max(yMin, yMax)),
        angle: droite ? 3 : -3,
      };
    }
    const dessous = p.y < HAUTEUR / 2;
    return {
      x: LARGEUR / 2,
      y: borne(dessous ? p.y + h / 2 + 90 : p.y - h / 2 - 90, yMin, Math.max(yMin, yMax)),
      angle: -3,
    };
  }

  /** Emplacement de l'animation de chaque cinématique : pictogramme provisoire. */
  private dessinerPictogramme(
    g: Phaser.GameObjects.Graphics,
    id: CinematiqueId,
    x: number,
    y: number,
    cin?: Cinematique,
  ): void {
    g.setPosition(x, y);
    g.lineStyle(5, COULEURS.encre, 1);
    switch (id) {
      case 'cpe': // Le carton rouge (DF.36), ou à défaut le bonnet d'âne
        if (this.textures.exists(PLATEAU.carton)) g.setData('image', PLATEAU.carton);
        else this.dessinerBonnetAne(g, 0, -10, 1.9);
        break;
        g.fillStyle(0x8a5a2b, 1);
        g.fillRoundedRect(-55, -90, 110, 180, 8);
        g.strokeRoundedRect(-55, -90, 110, 180, 8);
        g.fillStyle(COULEURS.papier, 1);
        g.fillRect(-35, -70, 70, 30);
        g.fillStyle(0xffe066, 1);
        g.fillCircle(35, 10, 8);
        break;
      case 'infirmerie': // Croix rouge
        g.fillStyle(0xffffff, 1);
        g.fillCircle(0, 0, 80);
        g.strokeCircle(0, 0, 80);
        g.fillStyle(0xc0392b, 1);
        g.fillRect(-18, -55, 36, 110);
        g.fillRect(-55, -18, 110, 36);
        break;
      case 'grandsFreres': // Une grande silhouette : le Chouchou n'appelle qu'un renfort
        for (const dx of [0]) {
          g.fillStyle(COULEURS.bleu, 1);
          g.fillRoundedRect(dx - 30, -30, 60, 110, 14);
          g.strokeRoundedRect(dx - 30, -30, 60, 110, 14);
          g.fillStyle(0xf2c9a0, 1);
          g.fillCircle(dx, -60, 28);
          g.strokeCircle(dx, -60, 28);
        }
        break;
      case 'gouter': {
        // Le goûter ramassé, en grand.
        const i = Math.max(
          0,
          this.cour.regions.findIndex((r) => r.id === cin?.region),
        );
        g.setScale(2.6);
        if (this.textures.exists(cleGouter(i))) g.setData('gouter', i);
        else this.dessinerFriandise(g, i, 0, 0);
        break;
      }
      case 'toboggan':
        g.fillStyle(0xe0b84a, 1);
        g.fillRect(-70, -80, 14, 160);
        g.strokeRect(-70, -80, 14, 160);
        g.fillStyle(COULEURS.rouge, 1);
        g.fillTriangle(-56, -80, -56, -60, 80, 80);
        g.fillTriangle(-56, -60, 80, 80, 60, 80);
        g.lineBetween(-56, -80, 80, 80);
        break;
      case 'delegue': // Mot d'excuse
        g.fillStyle(COULEURS.papier, 1);
        g.fillRect(-60, -75, 120, 150);
        g.strokeRect(-60, -75, 120, 150);
        g.lineStyle(4, 0x8a8a7a, 1);
        for (let k = 0; k < 5; k++) g.lineBetween(-45, -45 + k * 25, 45, -45 + k * 25);
        g.lineStyle(5, COULEURS.rouge, 1);
        g.lineBetween(10, 50, 45, 30);
        break;
      default: // Cloche de la sonnerie
        g.fillStyle(0xffe066, 1);
        g.fillTriangle(-70, 50, 70, 50, 0, -80);
        g.fillCircle(0, -20, 55);
        g.strokeCircle(0, -20, 55);
        g.fillStyle(COULEURS.fondSombre, 1);
        g.fillCircle(0, 65, 16);
        break;
    }
  }

  private dessinerFin(): void {
    const issue = this.enLigne?.issue ?? null;
    const fin = issue ?? this.etat.fin;
    if (!fin) return;
    // Transition (DW.1) : on montre d'abord sur la cour comment la partie s'est gagnée.
    if (
      this.animations &&
      !this.transitionFinJouee &&
      (fin.raison === 'cabane' || fin.raison === 'bonsPoints' || fin.raison === 'sonnerie')
    ) {
      this.transitionFinJouee = true;
      const raison = fin.raison;
      jouerTransitionFin(
        this,
        {
          gagnant: fin.gagnant,
          raison,
          lieu: this.lieuDeLaVictoire(fin.gagnant, raison),
          cri: TEXTES.fin.cri[raison],
        },
        () => {
          const url = this.videoDeFin(fin.gagnant, raison);
          const son = this.aPerdu(fin.gagnant) ? 'defaite' : 'victoire';
          if (url) this.videoFin(url, son, () => this.rafraichir());
          else this.rafraichir();
        },
        // La vidéo de fin joue en case sur la cour (pas de plein écran) : pas de rideau.
        { rideau: this.videoDeFin(fin.gagnant, raison) === undefined },
      );
      return;
    }
    this.transitionFinJouee = true;
    if (this.tuto !== null) {
      this.dessinerFinLecon(this.tuto);
      return;
    }
    const moi = this.maBande();
    const vue = moi === null ? 'neutre' : moi === fin.gagnant ? 'gagne' : 'perdu';
    const qui = this.enLigne
      ? TEXTES.enLigne.gagnant(fin.gagnant === this.enLigne.bande, this.enLigne.vue.adversaire)
      : this.ordi
        ? TEXTES.fin.gagnantSolo(fin.gagnant === this.ordi.bande)
        : TEXTES.fin.gagnant(fin.gagnant);
    const raisonTexte =
      fin.raison === 'abandon' || fin.raison === 'temps'
        ? TEXTES.enLigne.raison[fin.raison]
        : tonFun()
          ? FUN.fin.raison[fin.raison]
          : TEXTES.fin.raison(fin.raison);
    // Une partie terminée : le tuto est passé, les aides suivantes seront pour rire.
    tutoPasse();
    const e = this.etat;
    const entree = !this.finMontree;
    this.finMontree = true;
    this.ajouter(
      ecranFin(
        this,
        {
          gagnant: fin.gagnant,
          raison: fin.raison,
          vue,
          gouters: { rouge: e.joueurs.rouge.bonsPoints, bleu: e.joueurs.bleu.bonsPoints },
          objectif: this.cour.seuilBonsPoints,
          tours: e.tour,
          phrase: `${qui} ${raisonTexte}`,
          cabane: this.visuel.cabane ?? { image: PLATEAU.cabaneBleue, murs: PLATEAU.mursBleue },
        },
        {
          libelleRejouer: TEXTES.boutons.revanche,
          libelleAccueil: TEXTES.boutons.accueil,
          // Revanche : même carte, mêmes bandes, sans repasser par la fiche. En ligne, on
          // rouvre une partie et on la propose au même ami (choix de la carte et de la bande).
          rejouer: () => (this.enLigne ? void this.revancheEnLigne() : this.revanche()),
          accueil: () => allerA(this, 'accueil'),
          bouton: (x, y, t, f, st) => creerBouton(this, x, y, t, f, st),
        },
        entree,
      ),
    );
  }

  // -------------------------------------------------------------------------
  // Tutoriel jouable (DJ.1–DJ.5)
  // -------------------------------------------------------------------------

  /** Le guide de la leçon : sa carte d'ouverture, puis la bulle et la main qui montre le geste. */
  private dessinerTuto(lecon: number): void {
    this.mainGuide = null;
    if (this.tutoIntro) {
      this.carteLecon(lecon);
      return;
    }
    if (this.ctrl.phase !== 'jeu' || this.etat.fin) return;
    const etape = guideTuto(this.etat, lecon);
    for (const id of etape.reperes) this.repereTuto(id);
    const bulle = this.ajouter(
      bulleGuide(this, {
        etiquette: `${TEXTES_TUTO.etiquette(lecon + 1, NB_LECONS)} · ${TEXTES_TUTO.lecons[lecon]?.titre ?? ''}`,
        texte: etape.texte,
        y: 0,
      }),
    );
    const h = bulle.getBounds().height;
    bulle.setY(MONTEE + 34 + h / 2);
    if (this.animations) {
      bulle.setScale(0.96);
      this.tweens.add({ targets: bulle, scale: 1, duration: 220, ease: 'Back.easeOut' });
    }
    // « Passer le tuto », discret, sous la bulle à droite.
    const passer = this.texte(
      DROITE - 24,
      bulle.y + h / 2 + 14,
      TEXTES_TUTO.passer,
      20,
      COULEURS.texteSombre,
      { fontStyle: '600', stroke: '#fff6e4', strokeThickness: 6 },
    ).setOrigin(1, 0);
    passer.setInteractive({ useHandCursor: true }).on('pointerup', () => this.quitterTuto());
    if (!this.tourOrdi) this.gesteGuide(etape.geste);
  }

  /** Un rond jaune qui respire autour d'un îlot à regarder. */
  private repereTuto(id: string): void {
    const p = this.pos(id);
    const r = this.cour.noeuds[id]?.type === 'cabane' ? 84 : RAYON_ILOT + 16;
    const c = this.ajouter(this.add.circle(p.x, p.y, r));
    c.setStrokeStyle(7, COULEURS.allume, 1);
    if (!this.animations) return;
    this.tweens.add({
      targets: c,
      scale: 1.12,
      alpha: 0.55,
      duration: 650,
      yoyo: true,
      repeat: -1,
      ease: 'Sine.easeInOut',
    });
  }

  /** La main du guide fait le geste attendu, en boucle. */
  private gesteGuide(geste: Geste): void {
    if (geste.type === 'regarder') return;
    const main = this.ajouter(creerMain(this));
    this.mainGuide = main;
    if (geste.type === 'appeler') {
      const p = CENTRE_APPEL;
      main.setPosition(p.x + 10, p.y + 10);
      if (!this.animations) return;
      const rond = this.ajouter(onde(this, p.x, p.y)).setAlpha(0);
      this.dyn.bringToTop(main);
      this.tweens.addCounter({
        from: 0,
        to: 1,
        duration: 1300,
        repeat: -1,
        onUpdate: (tw) => {
          const t = tw.getValue() ?? 0;
          const appui = Math.sin(Math.min(1, t / 0.4) * Math.PI);
          main.setPosition(p.x + 10, p.y + 34 - appui * 24);
          main.setScale(1 - appui * 0.08);
          const o = Math.max(0, (t - 0.2) / 0.8);
          rond.setScale(1 + o * 3).setAlpha(t > 0.2 ? 1 - o : 0);
        },
      });
      return;
    }
    const rang = this.etat.joueurs.rouge.rang;
    const i = rang.findIndex((el) => el.id === geste.eleveId);
    if (i < 0) return;
    const pose = poseCarteRang(i, rang.length);
    const de = { x: pose.x, y: pose.y - 30 };
    const vers = this.pos(geste.vers);
    main.setPosition(de.x, de.y);
    if (!this.animations) {
      main.setPosition(vers.x, vers.y);
      return;
    }
    const rond = this.ajouter(onde(this, vers.x, vers.y)).setAlpha(0);
    this.dyn.bringToTop(main);
    const doux = Phaser.Math.Easing.Sine.InOut;
    this.tweens.addCounter({
      from: 0,
      to: 1,
      duration: 2400,
      repeat: -1,
      onUpdate: (tw) => {
        const t = tw.getValue() ?? 0;
        if (t < 0.14) {
          // Le doigt se pose sur la carte et appuie.
          main.setPosition(de.x, de.y).setAlpha(Math.min(1, t / 0.07));
          main.setScale(1 - Math.sin((t / 0.14) * Math.PI) * 0.1);
        } else if (t < 0.62) {
          const k = doux((t - 0.14) / 0.48);
          // Une petite courbe, comme un vrai geste.
          main.setPosition(
            de.x + (vers.x - de.x) * k + Math.sin(k * Math.PI) * 40,
            de.y + (vers.y - de.y) * k,
          );
          main.setScale(0.92).setAlpha(1);
        } else if (t < 0.8) {
          main.setPosition(vers.x, vers.y).setScale(1);
          const o = (t - 0.62) / 0.18;
          rond.setScale(1 + o * 3).setAlpha(1 - o);
        } else {
          main.setAlpha(1 - (t - 0.8) / 0.2);
          rond.setAlpha(0);
        }
      },
    });
  }

  /** La carte d'ouverture d'une leçon : son titre, son but, et « C'est parti ! ». */
  private carteLecon(lecon: number): void {
    const textes = TEXTES_TUTO.lecons[lecon];
    if (!textes) return;
    const voile = this.ajouter(
      this.add.rectangle(
        LARGEUR / 2,
        HAUTEUR / 2,
        DROITE - GAUCHE,
        BAS - HAUT,
        COULEURS.fondSombre,
        0.55,
      ),
    );
    voile.setInteractive();
    const l = 620;
    const corps = this.add
      .text(0, 0, textes.intro, {
        fontFamily: POLICE,
        fontSize: '29px',
        color: COULEURS.texteSombre,
        fontStyle: '600',
        align: 'center',
        lineSpacing: 4,
        wordWrap: { width: l - 70 },
      })
      .setOrigin(0.5, 0);
    const h = 170 + corps.height + 130;
    const y0 = HAUTEUR / 2 - h / 2;
    const fond = this.add.graphics();
    panneau(fond, -l / 2, 0, l, h, { rayon: 30, ombre: 9, trait: 5 });
    const numero = this.add
      .text(0, 44, TEXTES_TUTO.etiquette(lecon + 1, NB_LECONS), {
        fontFamily: POLICE,
        fontSize: '26px',
        color: COULEURS.texteSombre,
        fontStyle: '700',
      })
      .setOrigin(0.5);
    const lo = numero.width + 40;
    const onglet = this.add.graphics();
    forme(onglet, contourRect(-lo / 2, 22, lo, 44, 16, graineDe(lo, 7), 0.8), {
      remplissage: COULEURS.jaune,
      trait: 4,
    });
    const titre = this.add
      .text(0, 112, textes.titre, {
        fontFamily: POLICE_TITRE,
        fontSize: '52px',
        color: COULEURS.texteSombre,
        fontStyle: '700',
      })
      .setOrigin(0.5);
    corps.setY(160);
    const c = this.ajouter(
      this.add.container(LARGEUR / 2, y0, [fond, onglet, numero, titre, corps]).setRotation(-0.015),
    );
    const bouton = creerBouton(
      this,
      LARGEUR / 2,
      y0 + h - 64,
      TEXTES_TUTO.commencer,
      () => {
        this.tutoIntro = false;
        this.distribuer = true;
        this.rafraichir();
      },
      { largeur: 340, hauteur: 84, taille: 34, couleur: COULEURS.jaune },
    );
    this.ajouter(bouton);
    const passer = this.texte(
      LARGEUR / 2,
      y0 + h + 40,
      TEXTES_TUTO.passer,
      24,
      COULEURS.texteClair,
      {
        fontStyle: '600',
      },
    ).setOrigin(0.5);
    passer.setInteractive({ useHandCursor: true }).on('pointerup', () => this.quitterTuto());
    if (this.animations) {
      c.setScale(0.6).setAlpha(0);
      bouton.setAlpha(0);
      this.tweens.add({ targets: c, scale: 1, alpha: 1, duration: 320, ease: 'Back.easeOut' });
      this.tweens.add({ targets: bouton, alpha: 1, delay: 250, duration: 200 });
    }
  }

  /** Fin d'une leçon gagnée : bravo, ce qu'on retient, et la suite. */
  private dessinerFinLecon(lecon: number): void {
    const textes = TEXTES_TUTO.lecons[lecon];
    if (!textes) return;
    const derniere = lecon + 1 >= NB_LECONS;
    if (derniere) ecrireTutoAFaire(false);
    const voile = this.ajouter(
      this.add.rectangle(
        LARGEUR / 2,
        HAUTEUR / 2,
        DROITE - GAUCHE,
        BAS - HAUT,
        COULEURS.fondSombre,
        0.6,
      ),
    );
    voile.setInteractive();
    const l = 620;
    const bravo = typeof textes.bravo === 'function' ? textes.bravo() : textes.bravo;
    const corpsTexte = derniere ? `${bravo}\n\n${TEXTES_TUTO.finTexte}` : bravo;
    const corps = this.add
      .text(0, 150, corpsTexte, {
        fontFamily: POLICE,
        fontSize: '28px',
        color: COULEURS.texteSombre,
        fontStyle: '600',
        align: 'center',
        lineSpacing: 4,
        wordWrap: { width: l - 70 },
      })
      .setOrigin(0.5, 0);
    const h = 150 + corps.height + (derniere ? 220 : 140);
    const y0 = HAUTEUR / 2 - h / 2;
    const fond = this.add.graphics();
    panneau(fond, -l / 2, 0, l, h, { rayon: 30, ombre: 9, trait: 5 });
    // Les étoiles des leçons : une par leçon réussie.
    const etoiles = this.add.graphics();
    for (let k = 0; k < NB_LECONS; k++) {
      const x = (k - (NB_LECONS - 1) / 2) * 70;
      this.etoile(etoiles, x, 0, 30, k <= lecon ? COULEURS.jaune : 0xe8e0cc);
    }
    const titre = this.add
      .text(0, 86, derniere ? TEXTES_TUTO.fini : TEXTES_TUTO.reussie, {
        fontFamily: POLICE_TITRE,
        fontSize: '50px',
        color: COULEURS.texteSombre,
        fontStyle: '700',
      })
      .setOrigin(0.5);
    const c = this.ajouter(
      this.add.container(LARGEUR / 2, y0, [fond, etoiles, titre, corps]).setRotation(0.012),
    );
    const suite = (): void => {
      if (derniere) {
        // La première vraie partie : contre l'ordi facile, on choisit sa carte et sa bande.
        const d: DonneesPartie = { ...this.donnees, graine: Date.now(), ordi: 'facile' };
        delete d.tuto;
        allerA(this, 'choix', d);
      } else {
        allerA(this, 'partie', { ...this.donnees, graine: Date.now(), tuto: lecon + 1 });
      }
    };
    const yb = y0 + h - (derniere ? 150 : 64);
    const b1 = creerBouton(
      this,
      LARGEUR / 2,
      yb,
      derniere ? TEXTES_TUTO.premierePartie : TEXTES_TUTO.suivante,
      suite,
      {
        largeur: 400,
        hauteur: 84,
        taille: 32,
        couleur: COULEURS.jaune,
      },
    );
    this.ajouter(b1);
    const boutons: Phaser.GameObjects.Container[] = [b1];
    if (derniere) {
      boutons.push(
        this.ajouter(
          creerBouton(
            this,
            LARGEUR / 2,
            yb + 92,
            TEXTES_TUTO.accueilRetour,
            () => allerA(this, 'accueil'),
            {
              largeur: 260,
              hauteur: 64,
              taille: 26,
            },
          ),
        ),
      );
    }
    jouerSon('victoire');
    if (this.animations) {
      c.setScale(0.5).setAlpha(0);
      this.tweens.add({ targets: c, scale: 1, alpha: 1, duration: 360, ease: 'Back.easeOut' });
      for (const b of boutons) {
        b.setAlpha(0);
        this.tweens.add({ targets: b, alpha: 1, delay: 300, duration: 200 });
      }
      etoiles.setScale(0.2);
      this.tweens.add({
        targets: etoiles,
        scale: 1,
        delay: 200,
        duration: 420,
        ease: 'Back.easeOut',
      });
    }
  }

  /** Une étoile pleine au trait d'encre. */
  private etoile(
    g: Phaser.GameObjects.Graphics,
    x: number,
    y: number,
    r: number,
    couleur: number,
  ): void {
    const pts: { x: number; y: number }[] = [];
    for (let i = 0; i < 10; i++) {
      const a = -Math.PI / 2 + (i * Math.PI) / 5;
      const rr = i % 2 === 0 ? r : r * 0.48;
      pts.push({ x: x + Math.cos(a) * rr, y: y + Math.sin(a) * rr });
    }
    forme(g, pts, { remplissage: couleur, trait: 4, ombre: 4 });
  }

  /** On passe le tuto : il ne sera plus proposé, retour à l'accueil. */
  private quitterTuto(): void {
    ecrireTutoAFaire(false);
    allerA(this, 'accueil');
  }

  /** Revanche en solo ou à deux : la même partie, nouvelle donne, tout de suite. */
  private revanche(): void {
    const donnees: DonneesPartie = { ...this.donnees, graine: Date.now(), revanche: true };
    delete donnees.reprise;
    allerA(this, 'partie', donnees);
  }

  /**
   * Revanche en ligne : l'adversaire est devenu un ami en jouant ensemble (DR.12). On retrouve
   * son nom dans la liste d'amis et on lui propose une nouvelle partie ; s'il est introuvable
   * (ou deux amis portent ce nom), on retombe sur le menu en ligne.
   */
  private async revancheEnLigne(): Promise<void> {
    const pseudo = this.enLigne?.vue.adversaire ?? null;
    let ami: { id: string; pseudo: string } | undefined;
    try {
      const serveur = await serveurParties();
      const amis = (await serveur.amis()).filter((a) => a.pseudo === pseudo);
      if (amis.length === 1 && amis[0]) ami = { id: amis[0].id, pseudo: amis[0].pseudo };
    } catch {
      ami = undefined;
    }
    const mode = this.enLigne?.vue.reglages.mode ?? 'direct';
    const enLigne: EtapeEnLigne = ami ? { etape: 'hote', ami, mode } : { etape: 'menu' };
    allerA(this, ami ? 'choix' : 'enLigne', { ...this.donnees, enLigne });
  }

  /**
   * La vidéo de victoire (DW.4) : plus de plein écran (demande de Clément). Elle joue dans une
   * case de manga penchée, au milieu de la cour juste assombrie, comme les pouvoirs (DU.9), puis
   * l'écran de fin. Toucher la passe. Si elle ne démarre pas vite (pas encore téléchargée,
   * navigateur), on passe à l'écran de fin.
   */
  /** La vidéo de victoire ou de défaite, dans une case de BD sur la cour (DW.6, DW.7). */
  private videoFin(url: string, sonDeSecours: 'victoire' | 'defaite', suite: () => void): void {
    const fond = this.add
      .rectangle(GAUCHE, HAUT, DROITE - GAUCHE, BAS - HAUT, 0x000000, 0.35)
      .setOrigin(0, 0)
      .setInteractive();
    // La vidéo est filmée en 9:16 : la case garde toute l'image (le Grand en entier).
    const CASE_L = 400;
    const CASE_H = (CASE_L * 16) / 9;
    const video = this.add.video(0, 0);
    const laCase = this.add
      .container(LARGEUR / 2, HAUTEUR / 2, [
        ombreCaseManga(this, CASE_L, CASE_H),
        video,
        cadreMangaRect(this, CASE_L, CASE_H),
      ])
      .setAngle(-3);
    const tout = this.add.container(0, 0, [fond, laCase]).setDepth(890).setAlpha(0);
    let fini = false;
    let demarree = false;
    let couperBande = (): void => undefined;
    const finir = (): void => {
      if (fini) return;
      fini = true;
      // La vidéo n'a pas pu démarrer : le son de fin, gardé pour elle, joue à sa place.
      if (!demarree) jouerSon(sonDeSecours);
      couperBande();
      video.stop();
      suite();
      // L'écran de fin est dessous : la vidéo s'efface par-dessus.
      this.tweens.add({
        targets: tout,
        alpha: 0,
        duration: 260,
        onComplete: () => tout.destroy(),
      });
    };
    const attendre = (ms: number, fn: () => void): void => {
      window.setTimeout(() => {
        if (tout.scene) fn();
      }, ms);
    };
    const bandeAPart = bandeSonPrete(url);
    video.on(Phaser.GameObjects.Events.VIDEO_PLAY, () => {
      if (demarree || fini) return;
      demarree = true;
      const w = video.width || LARGEUR;
      const h = video.height || HAUTEUR;
      video.setScale(Math.max(CASE_L / w, CASE_H / h));
      // La case arrive d'un coup, en se penchant, comme une case de manga.
      this.tweens.add({ targets: tout, alpha: 1, duration: 160 });
      this.tweens.add({
        targets: laCase,
        scale: { from: 1.35, to: 1 },
        angle: { from: 6, to: -3 },
        duration: 320,
        ease: 'Back.easeOut',
      });
      if (bandeAPart) couperBande = jouerBandeSon(url);
      attendre(Math.max(1, video.getDuration() || 4) * 1000 + 1500, finir);
    });
    video.on(Phaser.GameObjects.Events.VIDEO_COMPLETE, () => attendre(400, finir));
    video.on(Phaser.GameObjects.Events.VIDEO_ERROR, finir);
    video.on(Phaser.GameObjects.Events.VIDEO_LOCKED, () => {
      video.setMute(true);
      video.play();
    });
    fond.on('pointerup', finir);
    const enMemoire = videoEnMemoire(url);
    attendre(enMemoire ? 2000 : 3500, () => {
      if (!demarree) finir();
    });
    const muette = bandeAPart || !lireSons();
    if (enMemoire) video.loadHandler(enMemoire, muette);
    else video.loadURL(url, muette);
    video.play();
  }

  /** Là où la partie s'est gagnée : la cabane prise, la boîte à goûter pleine, la pendule. */
  private lieuDeLaVictoire(gagnant: Bande, raison: 'cabane' | 'bonsPoints' | 'sonnerie'): Point {
    if (raison === 'cabane') {
      // La cabane où l'élève gagnant vient d'entrer (la dernière pose du journal).
      const cabanes = this.cour.cabanes[adversaire(gagnant)];
      const pose = [...this.etat.journal]
        .reverse()
        .find((ev) => ev.type === 'pose' && cabanes.includes(ev.cible));
      const id = pose?.type === 'pose' ? pose.cible : cabanes[0];
      if (id) return this.pos(id);
    }
    if (raison === 'bonsPoints') {
      const boite = this.cartables[gagnant][0];
      if (boite) return boite;
    }
    return { x: LARGEUR / 2, y: 24 };
  }
}

/** Découpe un polygone convexe par un rectangle (Sutherland-Hodgman). */
function decouperRect(
  pts: { x: number; y: number }[],
  x0: number,
  y0: number,
  x1: number,
  y1: number,
): { x: number; y: number }[] {
  type P = { x: number; y: number };
  const bords: [(p: P) => boolean, (a: P, b: P) => P][] = [
    [(p) => p.x >= x0, (a, b) => ({ x: x0, y: a.y + ((b.y - a.y) * (x0 - a.x)) / (b.x - a.x) })],
    [(p) => p.x <= x1, (a, b) => ({ x: x1, y: a.y + ((b.y - a.y) * (x1 - a.x)) / (b.x - a.x) })],
    [(p) => p.y >= y0, (a, b) => ({ x: a.x + ((b.x - a.x) * (y0 - a.y)) / (b.y - a.y), y: y0 })],
    [(p) => p.y <= y1, (a, b) => ({ x: a.x + ((b.x - a.x) * (y1 - a.y)) / (b.y - a.y), y: y1 })],
  ];
  let res = pts;
  for (const [dans, coupe] of bords) {
    const entree = res;
    res = [];
    entree.forEach((a, i) => {
      const b = entree[(i + 1) % entree.length] as P;
      if (dans(b)) {
        if (!dans(a)) res.push(coupe(a, b));
        res.push(b);
      } else if (dans(a)) res.push(coupe(a, b));
    });
  }
  return res;
}
