import { moroccoDay, moroccoZone } from '@cabinova/morocco-time';
import type { Pool } from '@neondatabase/serverless';
import { Injectable } from '@nestjs/common';
import { ListAppointmentsQuery } from '../appointments/dto.js';
import { AppointmentsService } from '../appointments/appointments.service.js';
import type { ClinicUser } from '../auth/auth.types.js';
import { can, type Permission } from '../auth/roles.js';
import { AccountingQuery } from '../payments/dto.js';
import { PaymentsService } from '../payments/payments.service.js';
import { ListPatientsQuery } from '../patients/dto.js';
import { PatientsService } from '../patients/patients.service.js';
import { addDays, daysBetween, MAX_DAYS } from '../reports/period.js';
import { ReportsService } from '../reports/reports.service.js';
import type { Space } from '../spaces/spaces.service.js';

/** Who asks and where: every tool answers within it. */
export type ToolContext = {
  db: Pool;
  user: ClinicUser;
  /** The person's current space (agenda, desk and patients are per space). */
  space: Space;
  /** Every space they may enter (Comptabilité and statistics span them). */
  spaces: Space[];
};

/** An OpenAI-style function tool, as DeepSeek expects it. */
export type ToolSpec = {
  type: 'function';
  function: { name: string; description: string; parameters: Record<string, unknown> };
};

type Tool = {
  spec: ToolSpec;
  /** Offered only to those who have every one of these rights. */
  needs: Permission[];
  run: (ctx: ToolContext, args: Record<string, unknown>) => Promise<unknown>;
};

const DAY = { type: 'string', description: 'Date au format AAAA-MM-JJ.' };
const LIMIT = 15;

/** "0623038907" → "06••••••07": enough to recognise, not to call. */
export const masked = (phone: string | null | undefined) => {
  const digits = phone?.replace(/\s/g, '');
  return digits && digits.length > 4 ? `${digits.slice(0, 2)}••••••${digits.slice(-2)}` : null;
};
const day = (v: unknown) =>
  typeof v === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(v) ? v : undefined;
const text = (v: unknown, max = 100) =>
  typeof v === 'string' && v.trim() ? v.trim().slice(0, max) : undefined;
/** « NOM Prénom », as everywhere in the app. */
const name = (p: { firstName?: string | null; lastName?: string | null } | null | undefined) =>
  p ? [p.lastName, p.firstName].filter(Boolean).join(' ') : null;
const hour = (d: string | Date) => {
  const date = new Date(d);
  return date.toLocaleTimeString('fr-MA', {
    hour: '2-digit',
    minute: '2-digit',
    timeZone: moroccoZone(date),
  });
};
/** Amounts are kept in centimes; the assistant speaks dirhams. */
const mad = (centimes: number | null | undefined) =>
  centimes === null || centimes === undefined ? null : Math.round(centimes) / 100;

/** A period from the arguments: at most a year, the last 30 days by default. */
function period(a: Record<string, unknown>) {
  const to = day(a.au) ?? moroccoDay();
  let from = day(a.du) ?? addDays(to, -29);
  const days = daysBetween(from, to);
  if (days < 1 || days > MAX_DAYS) from = addDays(to, -29);
  return { from, to };
}

const STATUS: Record<string, string> = {
  scheduled: 'planifié',
  confirmed: 'confirmé',
  arrived: 'en salle d’attente',
  in_consultation: 'en consultation',
  completed: 'vu (terminé)',
  no_show: 'absent',
  cancelled: 'annulé',
};

type Visit = {
  id: string;
  startsAt: string;
  status: string;
  reason: string | null;
  walkIn: boolean;
  arrivedAt: string | null;
  patient: { id: string; firstName: string; lastName: string; fileNumber: string | null; coverage: string | null };
  practitioner: { name: string };
  charge: { total: number; paid: number } | null;
};

/**
 * The assistant's tools: read-only, each over an existing service, so the
 * answers follow the app's own rules (space, rights). A tool is offered only
 * to those whose rights allow what it reads, and returns administrative
 * fields only: never notes, motifs, consultations, prescriptions, bilans,
 * antécédents or vitals; no CIN; phones masked.
 */
@Injectable()
export class AssistantTools {
  constructor(
    private readonly appointments: AppointmentsService,
    private readonly patients: PatientsService,
    private readonly payments: PaymentsService,
    private readonly reports: ReportsService,
  ) {}

  /** A day's visits in the current space (the list overlaps the day; kept by Moroccan day). */
  private async dayVisits({ db, space }: ToolContext, d: string) {
    const rows = (await this.appointments.list(
      db,
      space.id,
      Object.assign(new ListAppointmentsQuery(), {
        from: `${addDays(d, -1)}T12:00:00.000Z`,
        to: `${addDays(d, 1)}T12:00:00.000Z`,
        includeCancelled: true,
      }),
    )) as Visit[];
    return rows.filter((v) => moroccoDay(v.startsAt) === d);
  }

  private readonly tools: Record<string, Tool> = {
    agenda: {
      needs: ['agenda'],
      spec: {
        type: 'function',
        function: {
          name: 'agenda',
          description:
            'Rendez-vous d’un jour dans l’espace actuel : heure, patient, médecin, acte, statut (planifié, confirmé, en salle d’attente, en consultation, vu, absent, annulé), sans rendez-vous ou non. Par défaut aujourd’hui.',
          parameters: { type: 'object', properties: { jour: DAY } },
        },
      },
      run: async (ctx, a) => {
        const d = day(a.jour) ?? moroccoDay();
        const visits = await this.dayVisits(ctx, d);
        const count = (s: string) => visits.filter((v) => v.status === s).length;
        return {
          jour: d,
          espace: ctx.space.name,
          total: visits.filter((v) => v.status !== 'cancelled').length,
          parStatut: Object.fromEntries(
            Object.entries(STATUS).map(([k, label]) => [label, count(k)]),
          ),
          rendezVous: visits.slice(0, 60).map((v) => ({
            heure: hour(v.startsAt),
            patient: name(v.patient),
            dossier: v.patient.fileNumber,
            medecin: v.practitioner.name,
            acte: v.reason,
            statut: STATUS[v.status] ?? v.status,
            sansRendezVous: v.walkIn,
          })),
          lien: `/appointments?tab=agenda&view=day&date=${d}`,
        };
      },
    },

    salle_attente: {
      needs: ['agenda'],
      spec: {
        type: 'function',
        function: {
          name: 'salle_attente',
          description:
            'Aujourd’hui dans l’espace actuel : qui attend en salle d’attente (depuis quand), qui est en consultation, et les patients déjà vus.',
          parameters: { type: 'object', properties: {} },
        },
      },
      run: async (ctx) => {
        const d = moroccoDay();
        const visits = await this.dayVisits(ctx, d);
        const line = (v: Visit) => ({
          patient: name(v.patient),
          dossier: v.patient.fileNumber,
          medecin: v.practitioner.name,
          rendezVous: v.walkIn ? 'sans rendez-vous' : hour(v.startsAt),
          arriveA: v.arrivedAt ? hour(v.arrivedAt) : null,
          acte: v.reason,
        });
        return {
          jour: d,
          espace: ctx.space.name,
          enAttente: visits.filter((v) => v.status === 'arrived').map(line),
          enConsultation: visits.filter((v) => v.status === 'in_consultation').map(line),
          vus: visits.filter((v) => v.status === 'completed').map(line),
          liens: {
            salleAttente: '/appointments?tab=waiting',
            patientsVus: '/appointments?tab=seen',
          },
        };
      },
    },

    rechercher_patient: {
      needs: ['patients'],
      spec: {
        type: 'function',
        function: {
          name: 'rechercher_patient',
          description:
            'Patients de l’espace actuel par nom, téléphone ou numéro de dossier : dossier, couverture, téléphone masqué, prochain et dernier rendez-vous. Aucune donnée médicale.',
          parameters: {
            type: 'object',
            properties: {
              recherche: { type: 'string', description: 'Nom, prénom, téléphone ou numéro de dossier.' },
            },
            required: ['recherche'],
          },
        },
      },
      run: async ({ db, space }, a) => {
        const search = text(a.recherche);
        if (!search) return { erreur: 'Indiquez un nom, un téléphone ou un numéro de dossier.' };
        const r = await this.patients.list(
          db,
          space.id,
          Object.assign(new ListPatientsQuery(), { search, perPage: 8 }),
        );
        const patients = r.data as {
          id: string;
          firstName: string;
          lastName: string;
          fileNumber: string | null;
          phone: string | null;
          coverage: string | null;
          noShows: number | null;
        }[];
        const ids = patients.map((p) => p.id);
        const visits = ids.length
          ? (
              await db.query<{ patient_id: string; last: Date | null; next: Date | null }>(
                `select patient_id,
                        max(starts_at) filter (where starts_at < now() and status = 'completed') as last,
                        min(starts_at) filter (where starts_at >= now() and status not in ('cancelled', 'no_show')) as next
                   from appointments where space_id = $1 and patient_id = any($2::uuid[])
                  group by patient_id`,
                [space.id, ids],
              )
            ).rows
          : [];
        const when = (d: Date | null | undefined) =>
          d ? `${moroccoDay(d)} ${hour(d)}` : null;
        return {
          trouves: r.total,
          patients: patients.map((p) => {
            const v = visits.find((x) => x.patient_id === p.id);
            return {
              nom: name(p),
              dossier: p.fileNumber,
              couverture: p.coverage && p.coverage !== 'none' ? p.coverage : 'aucune',
              telephone: masked(p.phone),
              absences: p.noShows ?? 0,
              dernierRendezVous: when(v?.last),
              prochainRendezVous: when(v?.next),
              lien: `/patients/${p.id}`,
            };
          }),
        };
      },
    },

    caisse_du_jour: {
      needs: ['collect'],
      spec: {
        type: 'function',
        function: {
          name: 'caisse_du_jour',
          description:
            'Encaissements d’aujourd’hui dans l’espace actuel : chaque visite avec son montant, ce qui est payé et ce qui reste, si la caisse est clôturée ; et (médecin responsable) le total encaissé du jour. Montants en dirhams.',
          parameters: { type: 'object', properties: {} },
        },
      },
      run: async ({ db, user, space }) => {
        const desk = await this.payments.desk(db, space.id, can(user, 'cashReports'));
        return {
          jour: desk.day,
          espace: space.name,
          caisseCloturee: desk.closed
            ? { a: hour(desk.closed.closedAt as string), par: desk.closed.closedBy }
            : false,
          resume: desk.summary && {
            encaisseNet: mad(desk.summary.received),
            visites: desk.summary.visits,
            annulees: desk.summary.cancelled,
            facture: mad(desk.summary.billed),
            encaisseSurLesVisites: mad(desk.summary.collected),
            visitesFacturees: desk.summary.billedVisits,
            visitesReglees: desk.summary.paidVisits,
          },
          visites: desk.visits.slice(0, 60).map((v) => ({
            heure: hour(v.startsAt as string),
            patient: name(v.patient as Visit['patient']),
            medecin: v.practitioner,
            montant: mad(v.total),
            paye: mad(v.paid),
            reste: mad(v.balance),
          })),
          lien: '/payments',
        };
      },
    },

    retards_paiement: {
      needs: ['collect'],
      spec: {
        type: 'function',
        function: {
          name: 'retards_paiement',
          description:
            'Visites pas encore réglées dans l’espace actuel (jours précédents, ou terminées aujourd’hui) : patient, date, montant, payé, reste. Montants en dirhams.',
          parameters: { type: 'object', properties: {} },
        },
      },
      run: async ({ db, space }) => {
        const desk = await this.payments.desk(db, space.id, false);
        const unpaid = desk.unpaid;
        return {
          visitesNonReglees: unpaid.length,
          resteTotal: mad(unpaid.reduce((s, v) => s + (v.balance ?? 0), 0)),
          visites: unpaid.slice(0, 30).map((v) => ({
            date: moroccoDay(v.startsAt as string),
            patient: name(v.patient as Visit['patient']),
            medecin: v.practitioner,
            montant: mad(v.total),
            paye: mad(v.paid),
            reste: mad(v.balance),
          })),
          lien: '/payments?vue=retard',
        };
      },
    },

    comptabilite: {
      needs: ['cashReports'],
      spec: {
        type: 'function',
        function: {
          name: 'comptabilite',
          description:
            'Comptabilité d’une période (tous les espaces de l’utilisateur) : totaux (facturé, payé, reste, visites, remises) et les visites avec patient, actes, montant payé, couverture, facture remise, mutuelle, mode de paiement. Montants en dirhams. Par défaut les 30 derniers jours.',
          parameters: {
            type: 'object',
            properties: {
              du: DAY,
              au: DAY,
              recherche: { type: 'string', description: 'Nom du patient (facultatif).' },
              reste: { type: 'string', enum: ['due', 'settled'], description: 'due : reste à payer ; settled : réglées.' },
            },
          },
        },
      },
      run: async ({ db, user, spaces }, a) => {
        const { from, to } = period(a);
        const r = await this.payments.accounting(
          db,
          user,
          spaces,
          Object.assign(new AccountingQuery(), {
            from,
            to,
            search: text(a.recherche),
            balance: a.reste === 'due' || a.reste === 'settled' ? a.reste : undefined,
          }),
        );
        const t = r.totals;
        return {
          periode: { du: from, au: to },
          totaux: {
            visites: t.visits,
            patients: t.patients,
            facture: mad(t.billed),
            remises: mad(t.discount),
            paye: mad(t.paid),
            reste: mad(t.due),
          },
          visites: r.visits.slice(0, LIMIT).map((v) => ({
            date: moroccoDay(v.startsAt),
            patient: name(v),
            actes: (v.acts as { label: string; quantity: number }[]).map((x) => (x.quantity > 1 ? `${x.label} ×${x.quantity}` : x.label)),
            paye: mad(v.paid),
            reste: mad(v.due),
            couverture: v.coverage,
            factureRemise: v.invoiced,
            mutuelle: v.mutuelle,
            modes: v.methods,
            medecin: v.practitioner,
          })),
          autresVisites: Math.max(0, t.visits - LIMIT),
          lien: `/accounting?du=${from}&au=${to}`,
        };
      },
    },

    statistiques: {
      needs: ['reports'],
      spec: {
        type: 'function',
        function: {
          name: 'statistiques',
          description:
            'Statistiques d’une période (tous les espaces de l’utilisateur) : rendez-vous, vus, absents, annulés, patients, nouveaux patients, évolution par rapport à la période précédente, par médecin ; et pour le médecin responsable les encaissements (net, par mode, par acte, reste dû). Par défaut les 30 derniers jours.',
          parameters: { type: 'object', properties: { du: DAY, au: DAY } },
        },
      },
      run: async ({ db, user }, a) => {
        const { from, to } = period(a);
        const r = await this.reports.report(db, user, { from, to });
        const t = r.activity.totals;
        return {
          periode: { du: from, au: to, precedente: r.period.previous },
          activite: {
            rendezVous: t.appointments,
            vus: t.completed,
            aVenir: t.pending,
            absents: t.noShow,
            annules: t.cancelled,
            patients: t.patients,
            nouveauxPatients: t.newPatients,
            tauxAbsence: t.noShowRate,
            tauxAnnulation: t.cancellationRate,
          },
          evolutionEnPourcent: r.activity.change,
          parMedecin: r.byPractitioner?.map((p) => ({
            medecin: p.name,
            rendezVous: p.appointments,
            vus: p.completed,
          })),
          encaissements: r.revenue && {
            net: mad(r.revenue.totals.net),
            recu: mad(r.revenue.totals.received),
            rembourse: mad(r.revenue.totals.refunded),
            evolutionEnPourcent: r.revenue.change,
            parMode: r.revenue.byMethod.map((m) => ({ mode: m.method, net: mad(m.net) })),
            parMedecin: r.revenue.byPractitioner.map((p) => ({ medecin: p.name, net: mad(p.net) })),
            parActe: r.revenue.byAct.slice(0, 10).map((x) => ({
              acte: x.label,
              nombre: x.count,
              montant: mad(x.amount),
            })),
            resteDu: { montant: mad(r.revenue.outstanding.amount), visites: r.revenue.outstanding.visits },
          },
          lien: `/reports?du=${from}&au=${to}`,
        };
      },
    },
  };

  /** The tools this person may use, for DeepSeek. */
  specsFor(user: ClinicUser) {
    return Object.values(this.tools)
      .filter((t) => t.needs.every((p) => can(user, p)))
      .map((t) => t.spec);
  }

  /** Runs one call; the answer (or the error) goes back to DeepSeek as JSON. */
  async run(ctx: ToolContext, name: string, rawArgs: string) {
    const tool = this.tools[name];
    // Asked for a tool it wasn't offered: same answer as an unknown one.
    if (!tool || !tool.needs.every((p) => can(ctx.user, p))) {
      return JSON.stringify({ erreur: 'Outil indisponible.' });
    }
    let args: Record<string, unknown> = {};
    try {
      const parsed: unknown = JSON.parse(rawArgs || '{}');
      if (parsed && typeof parsed === 'object') args = parsed as Record<string, unknown>;
    } catch {
      // Malformed arguments: run with none.
    }
    try {
      return JSON.stringify(await tool.run(ctx, args));
    } catch (err) {
      const message =
        (err as { response?: { message?: unknown } }).response?.message ??
        'Information indisponible.';
      return JSON.stringify({ erreur: typeof message === 'string' ? message : 'Information indisponible.' });
    }
  }
}
