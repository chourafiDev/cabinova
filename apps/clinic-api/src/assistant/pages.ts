import type { ClinicUser } from '../auth/auth.types.js';
import { can, isMedical, type Permission } from '../auth/roles.js';

type Page = {
  href: string;
  title: string;
  /** What it is for, and how to do the usual things there. */
  role: string;
  /** Rights needed (none: everyone). */
  needs?: Permission[];
  ownerOnly?: boolean;
  medicalOnly?: boolean;
};

/**
 * The clinic app's pages, for "where do I…?" questions: the assistant only
 * points a person to pages their rights open.
 */
const PAGES: Page[] = [
  { href: '/', title: 'Tableau de bord', role: 'Chiffres clés du jour et alertes.' },
  {
    href: '/appointments?tab=waiting',
    title: 'Salle d’attente',
    role: 'Patients arrivés, temps d’attente ; ajouter un patient sans rendez-vous (bouton « Sans rendez-vous »).',
    needs: ['agenda'],
  },
  {
    href: '/appointments?tab=board',
    title: 'Patient aujourd’hui',
    role: 'Tableau des visites du jour par étape (à venir, en attente, en consultation, vus).',
    needs: ['agenda'],
  },
  {
    href: '/appointments?tab=seen',
    title: 'Patients vus',
    role: 'Patients vus aujourd’hui, règlement et mutuelle de chaque visite.',
    needs: ['agenda'],
  },
  {
    href: '/appointments?tab=day',
    title: 'État du jour',
    role: 'Liste imprimable des rendez-vous d’un jour.',
    needs: ['agenda'],
  },
  {
    href: '/appointments?tab=agenda',
    title: 'Calendrier',
    role: 'Agenda (jour, semaine, mois) : prendre, déplacer ou annuler un rendez-vous (clic sur un créneau).',
    needs: ['agenda'],
  },
  {
    href: '/patients',
    title: 'Patients',
    role: 'Liste et recherche des patients ; « Nouveau patient » pour créer un dossier.',
    needs: ['patients'],
  },
  { href: '/patients/new', title: 'Nouveau patient', role: 'Créer un dossier patient.', needs: ['patients'] },
  {
    href: '/payments',
    title: 'Encaissements',
    role: 'Caisse du jour : encaisser une visite, imprimer le reçu, clôturer la caisse. Onglet « Retards » pour les visites non réglées.',
    needs: ['collect'],
  },
  {
    href: '/accounting',
    title: 'Comptabilité',
    role: 'Toutes les visites d’une période : actes, montants payés, couverture, facture, mutuelle, mode de paiement ; export Excel et impression.',
    needs: ['cashReports'],
  },
  {
    href: '/reports',
    title: 'Statistiques',
    role: 'Activité, patients, affluence et encaissements d’une période.',
    needs: ['reports'],
  },
  { href: '/absences', title: 'Congés et absences', role: 'Fermetures du cabinet et absences de l’équipe.' },
  { href: '/messages', title: 'Messages', role: 'Messagerie interne de l’équipe.' },
  { href: '/meetings', title: 'Réunions', role: 'Réunions d’équipe (Google Meet).' },
  { href: '/expenses', title: 'Charges', role: 'Charges du cabinet, récurrentes et par type.', needs: ['expenses'] },
  { href: '/employees', title: 'Employés', role: 'Dossiers RH de l’équipe.', needs: ['employees'] },
  { href: '/payroll', title: 'Salaires', role: 'Paie mensuelle et bulletins.', needs: ['payroll'] },
  { href: '/my-payslips', title: 'Mes bulletins', role: 'Ses propres bulletins de paie.' },
  { href: '/staff', title: 'Équipe', role: 'Inviter un membre, ses droits (Permissions).', needs: ['team'] },
  { href: '/settings/profile', title: 'Mon profil', role: 'Nom, mot de passe, langue, double authentification.' },
  { href: '/settings/tarifs', title: 'Tarifs', role: 'Actes et leurs prix.', needs: ['tarifs'] },
  { href: '/settings/hours', title: 'Horaires & agenda', role: 'Horaires d’ouverture et réglages de l’agenda.', needs: ['settings'] },
  { href: '/settings/motifs', title: 'Motifs de rendez-vous', role: 'Liste des motifs proposés à la prise de rendez-vous.', needs: ['settings'] },
  { href: '/settings/coverages', title: 'Couvertures', role: 'Mutuelles et assurances proposées dans la fiche patient.', needs: ['settings'] },
  { href: '/settings/sources', title: 'Sources des patients', role: 'Comment les patients ont connu le cabinet.', needs: ['settings'] },
  { href: '/settings/cabinet', title: 'Cabinet', role: 'Nom, adresse, logo du cabinet.', needs: ['settings'] },
  { href: '/settings/spaces', title: 'Espaces', role: 'Les adresses (espaces) du cabinet.', needs: ['settings'] },
  { href: '/settings/letterhead', title: 'Papier à en-tête', role: 'En-tête et pied des documents imprimés.', medicalOnly: true },
  { href: '/settings/activity', title: 'Journal d’activité', role: 'Qui a fait quoi dans le cabinet.', needs: ['activity'] },
  { href: '/settings/integrations', title: 'Intégrations', role: 'Google (réunions) et autres connexions.', ownerOnly: true },
];

/** The pages this person may open, one per line, for the system prompt. */
export function pagesFor(user: ClinicUser) {
  return PAGES.filter(
    (p) =>
      (!p.ownerOnly || user.role === 'owner') &&
      (!p.medicalOnly || isMedical(user)) &&
      (p.needs ?? []).every((n) => can(user, n)),
  )
    .map((p) => `- [${p.title}](${p.href}) : ${p.role}`)
    .join('\n');
}
