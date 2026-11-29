import Phaser from 'phaser';
import { TEXTES } from '../../data/textes';
import { tenuesPour } from '../../data/equipes';
import { CARTES, estCarte, type CarteId } from '../../data/cartes';
import {
  etatMaPartie,
  nombreATonTour,
  normaliserCode,
  PSEUDO_MAX,
  Refus,
  trierMesParties,
  type Ami,
  type Invitation,
  type ModeEnLigne,
  type ServeurParties,
  type VueJoueur,
} from '../../reseau/index';
import { COULEURS, HAUTEUR, LARGEUR, POLICE, POLICE_TITRE } from '../config';
import { preparerCarte } from '../cartes';
import { preparerEquipes } from '../skins/index';
import { creerBouton } from '../ui/bouton';
import { cadrer, decorPlein } from '../ui/ecran';
import { contourRect, forme } from '../ui/style';
import { ecrirePartieEnCours, lienInvitation, serveurParties } from '../enLigne/session';
import type { AmiInvite } from '../enLigne/etapes';
import { DECOR } from './ChargementScene';
import type { DonneesPartie } from './AccueilScene';
import { allerA } from '../ui/transitionScene';

/**
 * Le jeu en ligne avant la partie : le menu (inviter, taper un code, reprendre), la salle
 * d'attente de l'hôte avec son code et son lien, et l'arrivée de l'invité.
 * Le choix de la carte et des bandes passe par l'écran de choix habituel.
 */
export class EnLigneScene extends Phaser.Scene {
  private donnees!: DonneesPartie;
  private ecran: Phaser.GameObjects.Container | null = null;
  private champ: HTMLInputElement | null = null;
  private arreterSuivi: (() => void) | null = null;
  /** Le menu écoute les invitations qui arrivent ; « Mes parties », les coups des amis. */
  private arreterInvitations: (() => void) | null = null;
  private lance = false;

  constructor() {
    super('enLigne');
  }

  init(donnees: DonneesPartie): void {
    this.donnees = donnees;
    this.ecran = null;
    this.lance = false;
  }

  create(): void {
    cadrer(this);
    this.cameras.main.setBackgroundColor(COULEURS.fond);
    if (this.textures.exists(DECOR)) decorPlein(this.add.image(LARGEUR / 2, HAUTEUR / 2, DECOR));
    this.events.once(Phaser.Scenes.Events.SHUTDOWN, () => this.nettoyer());
    const etape = this.donnees.enLigne ?? { etape: 'menu' };
    switch (etape.etape) {
      case 'ouvrir':
        void this.ouvrir(etape.ami, etape.mode);
        break;
      case 'mode':
        this.montrerMode(etape.ami);
        break;
      case 'parties':
        void this.montrerParties();
        break;
      case 'amis':
        void this.montrerAmis();
        break;
      case 'code':
        this.montrerSaisie();
        break;
      case 'rejoindre':
        void this.rejoindre(etape.code, etape.equipe);
        break;
      case 'reprendre':
        void this.reprendre(etape.partieId);
        break;
      default:
        this.montrerMenu(etape.etape === 'menu' ? etape.message : undefined);
    }
  }

  private nettoyer(): void {
    this.champ?.remove();
    this.champ = null;
    this.arreterSuivi?.();
    this.arreterSuivi = null;
    this.arreterInvitations?.();
    this.arreterInvitations = null;
  }

  // -------------------------------------------------------------------------
  // Outils de dessin
  // -------------------------------------------------------------------------

  private vider(): Phaser.GameObjects.Container {
    this.champ?.remove();
    this.champ = null;
    this.arreterInvitations?.();
    this.arreterInvitations = null;
    this.ecran?.destroy();
    this.ecran = this.add.container(0, 0);
    return this.ecran;
  }

  private titre(c: Phaser.GameObjects.Container, texte: string): void {
    const t = this.add
      .text(LARGEUR / 2, 140, texte, {
        fontFamily: POLICE_TITRE,
        fontSize: '46px',
        color: COULEURS.texteSombre,
        fontStyle: '700',
        align: 'center',
        wordWrap: { width: 560 },
      })
      .setOrigin(0.5);
    const g = this.add.graphics();
    const l = Math.max(400, t.width + 70);
    const h = t.height + 44;
    forme(g, contourRect(LARGEUR / 2 - l / 2, 140 - h / 2, l, h, 28, 7, 2), {
      remplissage: COULEURS.jaune,
      ombre: 8,
      trait: 5,
    });
    c.add([g, t]);
  }

  private texte(
    c: Phaser.GameObjects.Container,
    y: number,
    contenu: string,
    taille = 30,
  ): Phaser.GameObjects.Text {
    const t = this.add
      .text(LARGEUR / 2, y, contenu, {
        fontFamily: POLICE,
        fontSize: `${taille}px`,
        color: COULEURS.texteSombre,
        fontStyle: '600',
        align: 'center',
        wordWrap: { width: 580 },
        backgroundColor: '#fff4dcdd',
        padding: { x: 14, y: 8 },
      })
      .setOrigin(0.5);
    c.add(t);
    return t;
  }

  private bouton(
    c: Phaser.GameObjects.Container,
    y: number,
    texte: string,
    action: () => void,
    couleur: number = COULEURS.papier,
    x = LARGEUR / 2,
    largeur = 480,
  ): void {
    c.add(
      creerBouton(this, x, y, texte, action, {
        largeur,
        hauteur: largeur < 480 ? 76 : 92,
        taille: largeur < 480 ? 26 : 32,
        couleur,
      }),
    );
  }

  /** Un vrai champ du navigateur (clavier du téléphone, copier-coller), posé sur l'écran. */
  private champTexte(options: {
    indice: string;
    etiquette: string;
    longueur: number;
    code: boolean;
    valeur?: string;
    /** Hauteur du centre du champ, en coordonnées du jeu. */
    y: number;
    valider: (texte: string) => void;
  }): HTMLInputElement {
    const champ = document.createElement('input');
    champ.type = 'text';
    champ.autocomplete = 'off';
    champ.autocapitalize = options.code ? 'characters' : 'words';
    champ.spellcheck = false;
    champ.maxLength = options.longueur;
    champ.placeholder = options.indice;
    champ.value = options.valeur ?? '';
    champ.setAttribute('aria-label', options.etiquette);
    Object.assign(champ.style, {
      position: 'fixed',
      transform: 'translate(-50%, -50%)',
      fontSize: options.code ? '40px' : '34px',
      fontFamily: 'Fredoka, sans-serif',
      fontWeight: '700',
      letterSpacing: options.code ? '8px' : '1px',
      textAlign: 'center',
      textTransform: options.code ? 'uppercase' : 'none',
      padding: '12px',
      border: '5px solid #2b2228',
      borderRadius: '20px',
      background: '#fff6e4',
      color: '#2b2228',
      zIndex: '10',
    } satisfies Partial<CSSStyleDeclaration>);
    // Posé à sa place sur le dessin du jeu, quelle que soit la taille de l'écran.
    const placer = (): void => {
      const r = this.game.canvas.getBoundingClientRect();
      champ.style.left = `${r.left + r.width / 2}px`;
      champ.style.top = `${r.top + (r.height * options.y) / HAUTEUR}px`;
      champ.style.width = `${Math.min(r.width * 0.68, 360)}px`;
    };
    placer();
    window.addEventListener('resize', placer);
    const retirer = champ.remove.bind(champ);
    champ.remove = () => {
      window.removeEventListener('resize', placer);
      retirer();
    };
    document.body.appendChild(champ);
    this.champ = champ;
    champ.focus();
    champ.addEventListener('keydown', (e) => {
      if (e.key === 'Enter') options.valider(champ.value);
    });
    return champ;
  }

  private allerAccueil(): void {
    allerA(this, 'accueil');
  }

  /** Le message à montrer, suivi d'une petite ligne technique pour nous aider à trouver la cause. */
  private message(err: unknown): string {
    const texte = TEXTES.enLigne.erreurs[codeErreur(err)] ?? TEXTES.enLigne.erreurs.autre ?? '';
    const e = err as { name?: string; message?: string; status?: number } | null;
    const detail = [e?.name, e?.status, e?.message].filter(Boolean).join(' · ').slice(0, 90);
    return detail ? `${texte}\n\n(${detail})` : texte;
  }

  private attente(texte: string): void {
    const c = this.vider();
    this.texte(c, HAUTEUR / 2, texte, 32);
  }

  // -------------------------------------------------------------------------
  // Les écrans
  // -------------------------------------------------------------------------

  /** Le menu : il faut d'abord un pseudo, puis on montre les invitations reçues et les choix. */
  private montrerMenu(message?: string): void {
    this.attente(TEXTES.enLigne.connexion);
    void (async () => {
      let serveur: ServeurParties;
      try {
        serveur = await serveurParties();
        const profil = await serveur.profil();
        if (!profil) {
          this.montrerPseudo(() => this.montrerMenu(message));
          return;
        }
        const [parties, invitations] = await Promise.all([
          this.chargerParties(serveur),
          serveur.invitations().catch(() => [] as Invitation[]),
        ]);
        this.dessinerMenu(message, profil.pseudo, parties, invitations[0] ?? null);
        // Une invitation qui arrive pendant qu'on regarde le menu : on le redessine.
        const ecran = this.ecran;
        this.arreterInvitations = serveur.suivreInvitations(() => {
          if (this.ecran === ecran) this.montrerMenu(message);
        });
      } catch (err) {
        this.dessinerMenu(message ?? this.message(err), null, [], null);
      }
    })();
  }

  /**
   * Toutes les parties de ce joueur, rangées (voir `trierMesParties`). Celles dont le temps du tour
   * est écoulé sont réglées au passage, même si les deux téléphones étaient fermés : en direct, la
   * partie est close ; chacun son tour, l'ordi prend la place de l'ami qui n'est pas revenu (le
   * serveur vérifie l'heure).
   */
  private async chargerParties(serveur: ServeurParties): Promise<VueJoueur[]> {
    const parties = await serveur.mesParties().catch(() => [] as VueJoueur[]);
    const maintenant = Date.now();
    const reglees = await Promise.all(
      parties.map(async (p) => {
        if (p.statut !== 'en_cours' || p.echeance === null || p.echeance >= maintenant) return p;
        const correspondance = p.reglages.mode === 'correspondance';
        // Chacun son tour : seul l'adversaire du retardataire fait venir l'ordi.
        if (correspondance && (p.ordi || p.etat?.courant === p.bande)) return p;
        return serveur.envoyer(p.id, { type: 'reclamer' }).catch(() => p);
      }),
    );
    return trierMesParties(reglees, maintenant);
  }

  private dessinerMenu(
    message: string | undefined,
    pseudo: string | null,
    parties: VueJoueur[],
    invitation: Invitation | null,
  ): void {
    const c = this.vider();
    this.titre(c, TEXTES.enLigne.titre);
    if (message) this.texte(c, 260, message, 22);
    else if (pseudo) this.texte(c, 255, TEXTES.enLigne.bonjour(pseudo), 28);
    // Les boutons forment un seul bloc, centré dans la place libre entre le titre et « Retour ».
    const boutons: [string, () => void, number][] = [
      [
        TEXTES.enLigne.inviter,
        () => this.montrerMode(),
        invitation ? COULEURS.papier : COULEURS.jaune,
      ],
      [TEXTES.enLigne.jaiUnCode, () => this.montrerSaisie(), 0xc9d3ff],
    ];
    if (pseudo) boutons.push([TEXTES.enLigne.mesAmis, () => void this.montrerAmis(), 0xffc9e0]);
    // Des parties sur ce compte : « Mes parties », avec celles où c'est à lui (DM.4).
    if (parties.length > 0) {
      const aToi = nombreATonTour(parties, Date.now());
      boutons.unshift([
        TEXTES.enLigne.mesPartiesBouton(aToi),
        () => void this.montrerParties(),
        aToi > 0 ? COULEURS.ilot : 0xd7f0c0,
      ]);
    }
    const PAS = 118;
    const hCarte = invitation ? 200 : 0;
    const hauteur = hCarte + (boutons.length - 1) * PAS;
    let y = Math.round((330 + 1060) / 2 - hauteur / 2);
    if (invitation) {
      // L'invitation d'un ami, dans un cadre, au-dessus des autres choix.
      const g = this.add.graphics();
      forme(g, contourRect(LARGEUR / 2 - 280, y - 60, 560, 200, 26, 9, 2), {
        remplissage: 0xffe7a8,
        ombre: 7,
        trait: 5,
      });
      c.add(g);
      const t = this.add
        .text(LARGEUR / 2, y - 10, TEXTES.enLigne.invitation(invitation.pseudo), {
          fontFamily: POLICE,
          fontSize: '30px',
          color: COULEURS.texteSombre,
          fontStyle: '700',
          align: 'center',
          wordWrap: { width: 520 },
        })
        .setOrigin(0.5);
      c.add(t);
      this.bouton(
        c,
        y + 72,
        TEXTES.enLigne.accepter,
        () =>
          allerA(this, 'choix', {
            ...this.donnees,
            enLigne: { etape: 'invite', code: invitation.code },
          }),
        COULEURS.jaune,
        LARGEUR / 2,
        320,
      );
      y += hCarte + 40;
    }
    for (const [texte, action, couleur] of boutons) {
      this.bouton(c, y, texte, action, couleur);
      y += PAS;
    }
    this.bouton(c, 1150, TEXTES.enLigne.retour, () => this.allerAccueil());
  }

  /** Inviter : en direct, ou chacun son tour (DM.1). Puis la carte et la bande. */
  private montrerMode(ami?: AmiInvite): void {
    const c = this.vider();
    this.titre(c, TEXTES.enLigne.modeTitre);
    const choisir = (mode: ModeEnLigne): void => {
      allerA(this, 'choix', {
        ...this.donnees,
        enLigne: { etape: 'hote', mode, ...(ami ? { ami } : {}) },
      });
    };
    const choix: [string, string, ModeEnLigne, number, number][] = [
      [
        TEXTES.enLigne.modeTour,
        TEXTES.enLigne.modeTourDetail,
        'correspondance',
        COULEURS.jaune,
        400,
      ],
      [TEXTES.enLigne.modeDirect, TEXTES.enLigne.modeDirectDetail, 'direct', 0xc9d3ff, 740],
    ];
    for (const [titre, detail, mode, couleur, y] of choix) {
      this.bouton(c, y, titre, () => choisir(mode), couleur);
      this.texte(c, y + 120, detail, 24);
    }
    this.bouton(c, 1150, TEXTES.enLigne.retour, () =>
      ami ? void this.montrerAmis() : this.montrerMenu(),
    );
  }

  /**
   * « Mes parties » (DM.4) : toutes ses parties, à qui c'est le tour, et le temps qu'il reste. Un
   * toucher sur une partie l'ouvre. La liste se met à jour quand un ami joue.
   */
  private async montrerParties(page = 0): Promise<void> {
    this.attente(TEXTES.enLigne.connexion);
    let serveur: ServeurParties;
    let parties: VueJoueur[];
    try {
      serveur = await serveurParties();
      parties = await this.chargerParties(serveur);
    } catch (err) {
      this.montrerMenu(this.message(err));
      return;
    }
    const c = this.vider();
    this.titre(c, TEXTES.enLigne.mesParties);
    if (parties.length === 0) this.texte(c, 520, TEXTES.enLigne.aucunePartie, 28);
    const PAR_PAGE = 5;
    const pages = Math.max(1, Math.ceil(parties.length / PAR_PAGE));
    const p = Math.min(Math.max(0, page), pages - 1);
    parties.slice(p * PAR_PAGE, (p + 1) * PAR_PAGE).forEach((vue, i) => {
      this.lignePartie(c, 330 + i * 136, vue, i);
    });
    if (pages > 1) {
      const yp = 330 + PAR_PAGE * 136 - 20;
      this.texte(c, yp, `${p + 1} / ${pages}`, 24);
      if (p > 0)
        this.bouton(
          c,
          yp,
          '‹',
          () => void this.montrerParties(p - 1),
          COULEURS.papier,
          LARGEUR / 2 - 110,
          76,
        );
      if (p < pages - 1)
        this.bouton(
          c,
          yp,
          '›',
          () => void this.montrerParties(p + 1),
          COULEURS.papier,
          LARGEUR / 2 + 110,
          76,
        );
    }
    this.bouton(c, 1150, TEXTES.enLigne.retour, () => this.montrerMenu());
    // Un ami joue, ou arrive : on redessine (une fois, après un court instant).
    const ecran = this.ecran;
    let prevu = false;
    this.arreterInvitations = serveur.suivreMesParties(() => {
      if (prevu) return;
      prevu = true;
      this.time.delayedCall(400, () => {
        if (this.ecran === ecran) void this.montrerParties(p);
      });
    });
  }

  /** Une partie de la liste : contre qui, sur quelle carte, et ce qu'elle attend. */
  private lignePartie(c: Phaser.GameObjects.Container, y: number, vue: VueJoueur, i: number): void {
    const etat = etatMaPartie(vue);
    const reste =
      vue.echeance !== null && vue.echeance > Date.now()
        ? TEXTES.enLigne.duree(Math.ceil((vue.echeance - Date.now()) / 1000))
        : null;
    const E = TEXTES.enLigne;
    let ligne: string;
    let fond: number;
    switch (etat) {
      case 'a_toi':
        ligne = vue.ordi
          ? E.ligneATonOrdi(vue.adversaire)
          : reste || vue.echeance === null
            ? E.ligneATon(reste)
            : E.ligneEnRetard;
        fond = COULEURS.jaune;
        break;
      case 'a_lui':
        ligne = vue.ordi ? E.ligneOrdiPour(vue.adversaire) : E.ligneALui(vue.adversaire, reste);
        fond = COULEURS.papier;
        break;
      case 'attente':
        ligne = E.ligneAttente(vue.code);
        fond = 0xc9d3ff;
        break;
      case 'remplace':
        ligne = E.ligneRemplace;
        fond = 0xe4ddd0;
        break;
      default:
        ligne = !vue.issue
          ? E.ligneAnnulee
          : vue.issue.gagnant === vue.bande
            ? E.ligneGagne
            : E.lignePerdu;
        fond = 0xe4ddd0;
    }
    const x0 = LARGEUR / 2 - 280;
    const g = this.add.graphics();
    forme(g, contourRect(x0, y - 56, 560, 112, 24, 21 + i, 2), {
      remplissage: fond,
      ombre: etat === 'a_toi' ? 7 : 5,
      trait: etat === 'a_toi' ? 5 : 4,
    });
    const qui = this.add
      .text(
        x0 + 28,
        y - 22,
        vue.statut === 'attente' && !vue.adversaire ? E.attenteSans : E.contre(vue.adversaire),
        {
          fontFamily: POLICE,
          fontSize: '28px',
          color: COULEURS.texteSombre,
          fontStyle: '700',
        },
      )
      .setOrigin(0, 0.5);
    if (qui.width > 330) qui.setScale(330 / qui.width);
    const carte = vue.reglages.carte;
    const ou = this.add
      .text(x0 + 532, y - 22, estCarte(carte) ? CARTES[carte].nom : '', {
        fontFamily: POLICE,
        fontSize: '20px',
        color: '#5b5346',
        fontStyle: '600',
      })
      .setOrigin(1, 0.5);
    const quoi = this.add
      .text(x0 + 28, y + 24, ligne, {
        fontFamily: POLICE,
        fontSize: '22px',
        color: COULEURS.texteSombre,
        fontStyle: etat === 'a_toi' ? '700' : '600',
      })
      .setOrigin(0, 0.5);
    if (quoi.width > 500) quoi.setScale(500 / quoi.width);
    const zone = this.add
      .zone(LARGEUR / 2, y, 560, 112)
      .setInteractive({ useHandCursor: true })
      .on('pointerup', () => void this.reprendre(vue.id));
    c.add([g, qui, ou, quoi, zone]);
    if (etat === 'a_toi') {
      // Elle attend ce joueur : elle respire doucement.
      this.tweens.add({ targets: g, alpha: 0.82, duration: 800, yoyo: true, repeat: -1 });
    }
  }

  /** Choisir son pseudo (la première fois, ou pour le changer). */
  private montrerPseudo(apres: () => void, erreur?: string, valeur?: string): void {
    const c = this.vider();
    this.titre(c, TEXTES.enLigne.pseudoTitre);
    this.texte(c, 280, TEXTES.enLigne.pseudoConsigne, 24);
    const valider = (texte: string): void => {
      void (async () => {
        this.attente(TEXTES.enLigne.connexion);
        try {
          await (await serveurParties()).nommer(texte);
          apres();
        } catch (err) {
          this.montrerPseudo(apres, this.message(err), texte);
        }
      })();
    };
    const champ = this.champTexte({
      indice: 'Léo',
      etiquette: TEXTES.enLigne.pseudoTitre,
      longueur: PSEUDO_MAX,
      code: false,
      valeur,
      y: 400,
      valider,
    });
    if (erreur) this.texte(c, 478, erreur, 22);
    this.bouton(c, 570, TEXTES.enLigne.pseudoValider, () => valider(champ.value), COULEURS.jaune);
    this.bouton(c, 1150, TEXTES.enLigne.retour, () => this.allerAccueil());
  }

  /** La liste d'amis : son code ami, ses amis (à inviter d'un toucher), et en ajouter un. */
  private async montrerAmis(message?: string, page = 0, confirmer?: string): Promise<void> {
    this.attente(TEXTES.enLigne.connexion);
    let amis: Ami[];
    let codeAmi: string;
    try {
      const serveur = await serveurParties();
      const profil = await serveur.profil();
      if (!profil) {
        this.montrerPseudo(() => void this.montrerAmis());
        return;
      }
      codeAmi = profil.codeAmi;
      amis = await serveur.amis();
    } catch (err) {
      this.montrerMenu(this.message(err));
      return;
    }
    const c = this.vider();
    this.titre(c, TEXTES.enLigne.mesAmis);
    this.texte(c, 245, TEXTES.enLigne.tonCodeAmi, 24);
    const code = this.add
      .text(LARGEUR / 2, 320, codeAmi.split('').join(' '), {
        fontFamily: POLICE_TITRE,
        fontSize: '60px',
        color: COULEURS.texteSombre,
        fontStyle: '700',
      })
      .setOrigin(0.5);
    const g = this.add.graphics();
    forme(g, contourRect(LARGEUR / 2 - 220, 270, 440, 100, 26, 13, 2), {
      remplissage: COULEURS.papier,
      ombre: 6,
      trait: 5,
    });
    c.add([g, code]);
    this.texte(c, 420, message ?? TEXTES.enLigne.consigneCodeAmi, 20);
    let yAjout = 640;
    if (amis.length === 0) {
      this.texte(c, 540, TEXTES.enLigne.aucunAmi, 24);
    }
    // 4 amis par page (par ordre alphabétique), flèches dessous s'il y en a plus. Une carte par
    // ami : son nom, une croix pour le retirer (en deux touchers), « Inviter » à droite.
    const PAR_PAGE = 4;
    const pages = Math.max(1, Math.ceil(amis.length / PAR_PAGE));
    const p = Math.min(Math.max(0, page), pages - 1);
    amis.slice(p * PAR_PAGE, (p + 1) * PAR_PAGE).forEach((ami, i) => {
      const y = 520 + i * 100;
      const g = this.add.graphics();
      forme(g, contourRect(LARGEUR / 2 - 280, y - 42, 560, 84, 22, 9 + i, 2), {
        remplissage: confirmer === ami.id ? 0xffd6d0 : COULEURS.papier,
        ombre: 5,
        trait: 4,
      });
      c.add(g);
      if (confirmer === ami.id) {
        const q = this.add
          .text(LARGEUR / 2 - 250, y, TEXTES.enLigne.retirerSur(ami.pseudo), {
            fontFamily: POLICE,
            fontSize: '24px',
            color: COULEURS.texteSombre,
            fontStyle: '700',
          })
          .setOrigin(0, 0.5);
        if (q.width > 300) q.setScale(300 / q.width);
        c.add(q);
        this.bouton(
          c,
          y,
          TEXTES.enLigne.oui,
          () => void this.retirerAmi(ami, p),
          0xff8a7a,
          LARGEUR / 2 + 125,
          110,
        );
        this.bouton(
          c,
          y,
          TEXTES.enLigne.non,
          () => void this.montrerAmis(undefined, p),
          COULEURS.papier,
          LARGEUR / 2 + 225,
          90,
        );
        yAjout = y + 125;
        return;
      }
      const nom = this.add
        .text(LARGEUR / 2 - 250, y, ami.pseudo, {
          fontFamily: POLICE,
          fontSize: '28px',
          color: COULEURS.texteSombre,
          fontStyle: '700',
        })
        .setOrigin(0, 0.5);
      if (nom.width > 230) nom.setScale(230 / nom.width);
      c.add(nom);
      this.bouton(
        c,
        y,
        '×',
        () => void this.montrerAmis(undefined, p, ami.id),
        COULEURS.papier,
        LARGEUR / 2 + 25,
        60,
      );
      this.bouton(
        c,
        y,
        TEXTES.enLigne.inviterAmi,
        () => {
          this.montrerMode({ id: ami.id, pseudo: ami.pseudo });
        },
        COULEURS.jaune,
        LARGEUR / 2 + 170,
        190,
      );
      yAjout = y + 125;
    });
    if (pages > 1) {
      const yp = 520 + PAR_PAGE * 100 - 20;
      this.texte(c, yp, `${p + 1} / ${pages}`, 24);
      if (p > 0)
        this.bouton(
          c,
          yp,
          '‹',
          () => void this.montrerAmis(undefined, p - 1),
          COULEURS.papier,
          LARGEUR / 2 - 110,
          76,
        );
      if (p < pages - 1)
        this.bouton(
          c,
          yp,
          '›',
          () => void this.montrerAmis(undefined, p + 1),
          COULEURS.papier,
          LARGEUR / 2 + 110,
          76,
        );
      yAjout = yp + 115;
    }
    this.bouton(c, yAjout, TEXTES.enLigne.ajouterAmi, () => this.montrerAjoutAmi(), 0xc9d3ff);
    this.bouton(c, 1150, TEXTES.enLigne.retour, () => this.montrerMenu());
  }

  /** Retire cet ami de la liste (dans les deux sens), puis réaffiche la même page. */
  private async retirerAmi(ami: Ami, page: number): Promise<void> {
    this.attente(TEXTES.enLigne.connexion);
    try {
      await (await serveurParties()).retirerAmi(ami.id);
      await this.montrerAmis(TEXTES.enLigne.retire(ami.pseudo), page);
    } catch (err) {
      await this.montrerAmis(this.message(err), page);
    }
  }

  /** Taper le code ami de quelqu'un pour l'ajouter. */
  private montrerAjoutAmi(erreur?: string): void {
    const c = this.vider();
    this.titre(c, TEXTES.enLigne.saisieAmi);
    const valider = (texte: string): void => {
      if (!normaliserCode(texte)) {
        this.montrerAjoutAmi(TEXTES.enLigne.codeFaux);
        return;
      }
      void (async () => {
        this.attente(TEXTES.enLigne.connexion);
        try {
          const ami = await (await serveurParties()).ajouterAmi(texte);
          await this.montrerAmis(TEXTES.enLigne.ajoute(ami.pseudo));
        } catch (err) {
          this.montrerAjoutAmi(this.message(err));
        }
      })();
    };
    const champ = this.champTexte({
      indice: 'ABCDEF',
      etiquette: TEXTES.enLigne.saisieAmi,
      longueur: 12,
      code: true,
      y: 400,
      valider,
    });
    if (erreur) this.texte(c, 478, erreur, 22);
    this.bouton(c, 570, TEXTES.enLigne.ajouterAmi, () => valider(champ.value), COULEURS.jaune);
    this.bouton(c, 1150, TEXTES.enLigne.retour, () => void this.montrerAmis());
  }

  /** Taper le code de partie reçu. */
  private montrerSaisie(erreur?: string): void {
    const c = this.vider();
    this.titre(c, TEXTES.enLigne.saisie);
    const valider = (texte: string): void => {
      const code = normaliserCode(texte);
      if (!code) {
        this.montrerSaisie(TEXTES.enLigne.codeFaux);
        return;
      }
      allerA(this, 'choix', { ...this.donnees, enLigne: { etape: 'invite', code } });
    };
    const champ = this.champTexte({
      indice: 'ABCDEF',
      etiquette: TEXTES.enLigne.saisie,
      longueur: 12,
      code: true,
      y: 400,
      valider,
    });
    if (erreur) this.texte(c, 478, erreur, 22);
    this.bouton(c, 570, TEXTES.enLigne.rejoindre, () => valider(champ.value), COULEURS.jaune);
    this.bouton(c, 1150, TEXTES.enLigne.retour, () => this.montrerMenu());
  }

  /** L'hôte ouvre la partie avec la carte et la bande choisies, puis attend son ami. */
  private async ouvrir(ami?: AmiInvite, mode?: ModeEnLigne): Promise<void> {
    this.attente(TEXTES.enLigne.ouverture);
    let serveur: ServeurParties;
    let vue: VueJoueur;
    try {
      serveur = await serveurParties();
      vue = await serveur.ouvrir(
        {
          carte: this.donnees.carte ?? 'cour-premier-jour',
          equipements: this.donnees.equipements,
          ...(this.donnees.equipes ? { equipes: this.donnees.equipes } : {}),
          ...(mode ? { mode } : {}),
        },
        ami?.id,
      );
    } catch (err) {
      this.montrerMenu(this.message(err));
      return;
    }
    ecrirePartieEnCours(vue.id);
    this.montrerCode(serveur, vue, ami);
    this.arreterSuivi = serveur.suivre(vue.id, (v) => {
      if (v.statut === 'en_cours') void this.lancer(v);
    });
  }

  private montrerCode(serveur: ServeurParties, vue: VueJoueur, ami?: AmiInvite): void {
    const c = this.vider();
    this.titre(c, TEXTES.enLigne.tonCode);
    // Le code en grosses lettres, espacées pour être dictées.
    const code = this.add
      .text(LARGEUR / 2, 340, vue.code.split('').join(' '), {
        fontFamily: POLICE_TITRE,
        fontSize: '84px',
        color: COULEURS.texteSombre,
        fontStyle: '700',
      })
      .setOrigin(0.5);
    const g = this.add.graphics();
    forme(g, contourRect(LARGEUR / 2 - 280, 270, 560, 140, 30, 13, 2), {
      remplissage: COULEURS.papier,
      ombre: 8,
      trait: 5,
    });
    c.add([g, code]);
    this.texte(
      c,
      490,
      ami ? TEXTES.enLigne.consigneInvite(ami.pseudo) : TEXTES.enLigne.consigneCode,
      26,
    );
    const lien = lienInvitation(vue.code);
    this.bouton(
      c,
      640,
      TEXTES.enLigne.partager,
      () => void this.partager(c, lien, vue.code),
      COULEURS.jaune,
    );
    const attente = this.texte(
      c,
      800,
      ami ? TEXTES.enLigne.attenteAmi(ami.pseudo) : TEXTES.enLigne.attente,
      28,
    );
    this.tweens.add({ targets: attente, alpha: 0.45, duration: 700, yoyo: true, repeat: -1 });
    // Chacun son tour : inutile de rester devant l'écran, la partie attend dans « Mes parties ».
    if (vue.reglages.mode === 'correspondance') {
      this.texte(c, 900, TEXTES.enLigne.fermerJeu, 22);
      this.bouton(c, 1030, TEXTES.enLigne.mesParties, () => void this.montrerParties(), 0xd7f0c0);
    }
    this.bouton(c, 1150, TEXTES.enLigne.annuler, () => {
      void serveur.envoyer(vue.id, { type: 'abandonner' }).catch(() => undefined);
      ecrirePartieEnCours(null);
      this.montrerMenu();
    });
  }

  private async partager(
    c: Phaser.GameObjects.Container,
    lien: string,
    code: string,
  ): Promise<void> {
    const texte = TEXTES.enLigne.messagePartage(code);
    try {
      if (navigator.share) {
        await navigator.share({ title: TEXTES.titre, text: texte, url: lien });
        return;
      }
      await navigator.clipboard.writeText(`${texte}\n${lien}`);
      const t = this.texte(c, 720, TEXTES.enLigne.copie, 22);
      this.time.delayedCall(1800, () => t.destroy());
    } catch {
      // Partage annulé ou refusé : le code reste à l'écran.
    }
  }

  private async rejoindre(
    code: string,
    equipe: NonNullable<DonneesPartie['equipes']>['bleu'],
  ): Promise<void> {
    this.attente(TEXTES.enLigne.arrivee);
    try {
      const serveur = await serveurParties();
      const vue = await serveur.rejoindre(code, equipe);
      await this.lancer(vue);
    } catch (err) {
      this.montrerMenu(this.message(err));
    }
  }

  private async reprendre(partieId: string): Promise<void> {
    this.attente(TEXTES.enLigne.connexion);
    try {
      const serveur = await serveurParties();
      const vue = await serveur.lire(partieId);
      if (vue.statut === 'attente') {
        this.montrerCode(serveur, vue);
        this.arreterSuivi = serveur.suivre(vue.id, (v) => {
          if (v.statut === 'en_cours') void this.lancer(v);
        });
        return;
      }
      await this.lancer(vue);
    } catch (err) {
      ecrirePartieEnCours(null);
      this.montrerMenu(this.message(err));
    }
  }

  /** Les deux joueurs sont là : on charge la carte et les bandes, puis la partie commence. */
  private async lancer(vue: VueJoueur): Promise<void> {
    if (this.lance) return;
    this.lance = true;
    this.arreterSuivi?.();
    this.arreterSuivi = null;
    ecrirePartieEnCours(vue.id);
    this.attente(TEXTES.choixPartie.chargement);
    const carte = vue.reglages.carte as CarteId;
    // L'invité voit la cour retournée, où il joue le camp du bas (DR.11) : les équipes aussi.
    const equipes =
      vue.bande === 'bleu'
        ? { rouge: vue.reglages.equipes.bleu, bleu: vue.reglages.equipes.rouge }
        : vue.reglages.equipes;
    await Promise.all([
      preparerEquipes(this, Object.values(tenuesPour(equipes))).catch(() => undefined),
      preparerCarte(this, carte),
    ]);
    const donnees: DonneesPartie = {
      ...this.donnees,
      equipements: vue.reglages.equipements,
      carte,
      equipes,
      enLigne: { etape: 'partie', vue },
    };
    allerA(this, 'partie', donnees);
  }
}

/** Range une erreur dans une des familles de messages (`TEXTES.enLigne.erreurs`). */
export function codeErreur(err: unknown): string {
  if (err instanceof Refus) return err.code;
  const e = err as { name?: string; message?: string } | null;
  const tout = `${e?.name ?? ''} ${e?.message ?? ''}`;
  if (/Timeout|Abort|signal timed out/i.test(tout)) return 'delai';
  if (err instanceof TypeError || /Fetch|network|Failed to fetch/i.test(tout)) return 'reseau';
  return 'autre';
}
