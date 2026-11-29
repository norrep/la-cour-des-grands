import { describe, expect, it } from 'vitest';
import { actionsLegales, tirerEntier, type Action } from '../../src/engine/index';
import {
  DELAI_CORRESPONDANCE,
  DUREE_PARTIES_FINIES,
  etatMaPartie,
  nombreATonTour,
  Refus,
  restaurer,
  SalleMemoire,
  trierMesParties,
  type ServeurParties,
  type VueJoueur,
} from '../../src/reseau/index';

const JOUR = DELAI_CORRESPONDANCE * 1000;

function salle(graine = 1) {
  let maintenant = 1_000_000;
  let r = graine;
  const s = new SalleMemoire(
    () => maintenant,
    () => {
      const [v, suivant] = tirerEntier(r, 4294967296);
      r = suivant;
      return v;
    },
  );
  return {
    s,
    alice: s.client('alice'),
    bob: s.client('bob'),
    avancer: (ms: number) => (maintenant += ms),
    maintenant: () => maintenant,
  };
}

async function refus(p: Promise<unknown>): Promise<string> {
  try {
    await p;
  } catch (e) {
    if (e instanceof Refus) return e.code;
    throw e;
  }
  throw new Error('aucun refus');
}

/** Ouvre une partie « chacun son tour » entre Alice (rouge) et Bob (bleu). */
async function partie(t: ReturnType<typeof salle>) {
  const v = await t.alice.ouvrir({ carte: 'cour-premier-jour', mode: 'correspondance' });
  await t.bob.rejoindre(v.code);
  const tel = { rouge: t.alice, bleu: t.bob } as Record<'rouge' | 'bleu', ServeurParties>;
  const vue = await t.alice.lire(v.id);
  const courant = vue.etat?.courant ?? 'rouge';
  return {
    id: v.id,
    joueur: tel[courant],
    autre: tel[courant === 'rouge' ? 'bleu' : 'rouge'],
  };
}

/** Joue un tour entier (toutes les actions jusqu'au changement de joueur). */
async function jouerTour(t: ServeurParties, id: string): Promise<VueJoueur> {
  let vue = await t.lire(id);
  const moi = vue.bande;
  for (let n = 0; vue.statut === 'en_cours' && vue.etat?.courant === moi; n++) {
    if (n > 50) throw new Error('tour sans fin');
    const action = actionsLegales(restaurer(vue.etat))[0] as Action;
    vue = await t.envoyer(id, { type: 'jouer', action, version: vue.version });
  }
  return vue;
}

describe('Chacun son tour (DM)', () => {
  it('donne 24 h par tour et ne clôt pas la partie au bout du temps', async () => {
    const t = salle();
    const { id, joueur } = await partie(t);
    const vue = await joueur.lire(id);
    expect(vue.reglages.mode).toBe('correspondance');
    expect(vue.reglages.delaiTour).toBe(DELAI_CORRESPONDANCE);
    expect(vue.echeance).toBe(t.maintenant() + JOUR);
    t.avancer(JOUR + 1000);
    t.s.verifierTemps();
    expect((await joueur.lire(id)).statut).toBe('en_cours');
  });

  it('le retardataire peut encore jouer tant que son ami ne s’est pas manifesté', async () => {
    const t = salle();
    const { id, joueur, autre } = await partie(t);
    t.avancer(JOUR * 2);
    const apres = await jouerTour(joueur, id);
    expect(apres.statut).toBe('en_cours');
    expect(apres.ordi).toBeNull();
    expect(apres.etat?.courant).not.toBe(apres.bande);
    expect((await autre.lire(id)).echeance).toBe(t.maintenant() + JOUR);
  });

  it('passé le temps, l’ordi joue pour l’absent dès que l’autre revient, jusqu’à la fin', async () => {
    const t = salle(3);
    const { id, joueur, autre } = await partie(t);
    // Trop tôt : rien ne se passe.
    expect(await refus(autre.envoyer(id, { type: 'reclamer' }))).toBe('pas_encore');
    t.avancer(JOUR + 1);
    // L'absent lui-même ne peut pas réclamer contre lui.
    expect(await refus(joueur.envoyer(id, { type: 'reclamer' }))).toBe('pas_encore');
    const relais = await autre.envoyer(id, { type: 'reclamer' });
    const absent = relais.bande === 'rouge' ? 'bleu' : 'rouge';
    expect(relais.ordi).toBe(absent);
    // L'ordi a joué son tour tout de suite : c'est au joueur resté (ou la partie est finie).
    if (relais.statut === 'en_cours') expect(relais.etat?.courant).toBe(relais.bande);
    // L'absent revient : il voit que l'ordi joue à sa place, et ne peut plus jouer.
    const vueAbsent = await joueur.lire(id);
    expect(etatMaPartie(vueAbsent)).toBe(relais.statut === 'finie' ? 'finie' : 'remplace');
    // Le joueur resté finit la partie contre l'ordi, qui répond à chaque coup.
    let vue = relais;
    for (let n = 0; vue.statut === 'en_cours'; n++) {
      expect(n).toBeLessThan(500);
      expect(vue.etat?.courant).toBe(vue.bande);
      vue = await jouerTour(autre, id);
    }
    expect(vue.issue).not.toBeNull();
  });

  it('l’absent remplacé ne peut plus jouer', async () => {
    const t = salle(5);
    const { id, joueur, autre } = await partie(t);
    t.avancer(JOUR + 1);
    const relais = await autre.envoyer(id, { type: 'reclamer' });
    if (relais.statut === 'finie') return;
    // Même quand ce serait son tour, son coup est refusé.
    await jouerTour(autre, id);
    const v = await joueur.lire(id);
    if (v.statut === 'finie') return;
    expect(
      await refus(
        joueur.envoyer(id, { type: 'jouer', action: { type: 'appeler' }, version: v.version }),
      ),
    ).toMatch(/remplace|pas_ton_tour/);
  });

  it('en direct, rien ne change : le retard fait perdre', async () => {
    const t = salle();
    const v = await t.alice.ouvrir({});
    expect(v.reglages.mode).toBe('direct');
    await t.bob.rejoindre(v.code);
    const courant = (await t.alice.lire(v.id)).etat?.courant ?? 'rouge';
    const attendant = courant === 'rouge' ? t.bob : t.alice;
    t.avancer(121_000);
    const fin = await attendant.envoyer(v.id, { type: 'reclamer' });
    expect(fin.issue).toEqual({ gagnant: fin.bande, raison: 'temps' });
  });
});

describe('Mes parties (DM.4)', () => {
  it('plusieurs parties avec des amis différents, rangées par ce qu’elles attendent', async () => {
    const t = salle();
    const carla = t.s.client('carla');
    const dan = t.s.client('dan');
    // Alice joue contre Bob et contre Carla, et attend Dan.
    const p1 = await t.alice.ouvrir({ mode: 'correspondance' });
    await t.bob.rejoindre(p1.code);
    const p2 = await t.alice.ouvrir({ mode: 'correspondance' });
    await carla.rejoindre(p2.code);
    const p3 = await t.alice.ouvrir({ mode: 'correspondance' });
    // Une partie finie avec Dan, il y a peu.
    const p4 = await t.alice.ouvrir({});
    await dan.rejoindre(p4.code);
    await dan.envoyer(p4.id, { type: 'abandonner' });

    let vues = trierMesParties(await t.alice.mesParties(), t.maintenant());
    expect(vues).toHaveLength(4);
    const etats = vues.map(etatMaPartie);
    // D'abord à toi, puis à lui, puis l'attente, puis la finie.
    const ordre = ['a_toi', 'a_lui', 'attente', 'remplace', 'finie'];
    expect([...etats].sort((a, b) => ordre.indexOf(a) - ordre.indexOf(b))).toEqual(etats);
    expect(vues.at(-1)?.id).toBe(p4.id);
    expect(vues.find((v) => v.id === p3.id)?.statut).toBe('attente');
    expect(nombreATonTour(vues, t.maintenant())).toBe(etats.filter((e) => e === 'a_toi').length);

    // Les parties finies disparaissent après 3 jours.
    t.avancer(DUREE_PARTIES_FINIES + 1000);
    vues = trierMesParties(await t.alice.mesParties(), t.maintenant());
    expect(vues.map((v) => v.id)).not.toContain(p4.id);
  });

  it('prévient quand une de ses parties change', async () => {
    const t = salle();
    let n = 0;
    const arret = t.alice.suivreMesParties(() => n++);
    const p = await t.alice.ouvrir({ mode: 'correspondance' });
    await t.bob.rejoindre(p.code);
    expect(n).toBe(2);
    arret();
    await t.bob.envoyer(p.id, { type: 'abandonner' });
    expect(n).toBe(2);
  });
});
