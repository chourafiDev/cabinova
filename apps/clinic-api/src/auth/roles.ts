import { ForbiddenException } from '@nestjs/common';
import type { ClinicUser } from './auth.types.js';

export const ROLE_LABELS: Record<string, string> = {
  owner: 'Médecin responsable',
  doctor: 'Médecin',
  secretary: 'Secrétaire',
  employee: 'Employé',
};

/**
 * Someone on the payroll with no access to the app (Gestion des employés): no
 * e-mail, password or invitation, never in Équipe nor counted against the offer.
 */
export const EMPLOYEE_ROLE = 'employee';

/** Roles the owner gives in Équipe (there is one owner per cabinet). */
export const STAFF_ROLES = ['doctor', 'secretary'] as const;
export type StaffRole = (typeof STAFF_ROLES)[number];

/**
 * What a member may do. Each role comes with defaults; the responsible doctor can give or
 * take away any of them, member by member (Équipe › Permissions). The owner
 * has them all. Keep in sync with apps/clinic-web/src/lib/permissions.ts.
 */
export const PERMISSIONS = [
  /** Create, edit, move and cancel appointments; walk-ins. */
  'agenda',
  /** Create, edit and archive the patients' administrative files. */
  'patients',
  /** Take a payment at the desk. */
  'collect',
  /** Close the day's cash desk. */
  'cashClose',
  /** Antécédents, consultations, ordonnances, certificats, bilans, lettres. */
  'medical',
  /** Statistiques. */
  'reports',
  /** Grant a réduction. */
  'pricing',
  /** Encaissements › Historique, Clôtures, and the day's figures. */
  'cashReports',
  /** Refund a payment. */
  'refunds',
  /** Paramètres › Tarifs. */
  'tarifs',
  /** Charges du cabinet (loyer, salaires…), recurring ones and their types; Statistiques › Résultat. */
  'expenses',
  /** Paramètres du cabinet: cabinet, espaces, horaires, jours fériés, sources des patients. */
  'settings',
  /** Équipe: invite, edit, deactivate members (never the owner, never themself), their sessions. */
  'team',
  /** Abonnement: the offer, devis and factures. */
  'billing',
  /** Journal d'activité. */
  'activity',
  /** Employés: the staff's HR files (identity, contract, salary). */
  'employees',
  /** Salaires: the monthly pay runs and every payslip. */
  'payroll',
] as const;
export type Permission = (typeof PERMISSIONS)[number];

export const ROLE_PERMISSIONS: Record<StaffRole, readonly Permission[]> = {
  doctor: ['agenda', 'patients', 'collect', 'cashClose', 'medical', 'reports', 'pricing'],
  secretary: ['agenda', 'patients', 'collect', 'cashClose'],
};

export const isPermission = (key: string): key is Permission =>
  (PERMISSIONS as readonly string[]).includes(key);

/** The role's default for one right. */
export const roleGrants = (role: string, permission: Permission) =>
  role === 'owner' ||
  (ROLE_PERMISSIONS[role as StaffRole]?.includes(permission) ?? false);

/** Whether this member may: their own setting, else their role's. */
type Viewer = { role: string; permissions?: Record<string, boolean> | null };

export function can(user: Viewer, permission: Permission) {
  if (user.role === 'owner') return true;
  return user.permissions?.[permission] ?? roleGrants(user.role, permission);
}

/** Every right with its value for this member (GET /auth/me). */
export const effectivePermissions = (user: Viewer) =>
  Object.fromEntries(PERMISSIONS.map((p) => [p, can(user, p)])) as Record<
    Permission,
    boolean
  >;

/**
 * What is stored for a member: only the rights that differ from their role,
 * unknown keys dropped, so a later change of role keeps what was decided.
 */
export function overridesFor(
  role: string,
  wanted: Record<string, unknown> | null | undefined,
) {
  const out: Partial<Record<Permission, boolean>> = {};
  for (const [key, value] of Object.entries(wanted ?? {})) {
    if (!isPermission(key) || typeof value !== 'boolean') continue;
    if (value !== roleGrants(role, key)) out[key] = value;
  }
  return out;
}

export function assertCan(user: ClinicUser, permission: Permission) {
  if (!can(user, permission)) {
    throw new ForbiddenException({
      code: 'PERMISSION_DENIED',
      permission,
      message:
        'Le médecin responsable ne vous a pas donné accès à cette action.',
    });
  }
}

/** May read and write medical data (antécédents, consultations…). */
export const isMedical = (user: ClinicUser) => can(user, 'medical');

export function assertMedical(user: ClinicUser) {
  if (!isMedical(user)) {
    throw new ForbiddenException({
      code: 'MEDICAL_ONLY',
      message: 'Réservé aux médecins du cabinet.',
    });
  }
}

/** Cabinet-wide settings: the responsible doctor only. */
export function assertOwner(user: ClinicUser) {
  if (user.role !== 'owner') {
    throw new ForbiddenException({
      code: 'OWNER_ONLY',
      message: 'Réservé au médecin responsable du cabinet.',
    });
  }
}
