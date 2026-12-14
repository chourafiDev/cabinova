import { randomUUID } from 'node:crypto';
import type { Pool } from '@neondatabase/serverless';
import { Injectable, Logger } from '@nestjs/common';

const LIST_LIMIT = 30;
/** Older notifications are dropped. */
const KEEP_DAYS = 90;
const TZ = 'Africa/Casablanca';

/** The only things the bell tells (older kinds are no longer shown). */
export const KINDS = ['patient', 'appointment', 'payment', 'mutuelle'] as const;

type Notification = {
  userId: string;
  kind: (typeof KINDS)[number];
  title: string;
  body: string | null;
  code: string;
  params: Record<string, string | number | null>;
  href: string | null;
  dedupeKey: string;
};

const PATIENT = `upper(p.last_name) || ' ' || p.first_name`;

const mad = (centimes: number) =>
  new Intl.NumberFormat('fr-MA', { style: 'currency', currency: 'MAD' }).format(
    centimes / 100,
  );

/**
 * The bell: a new patient, a new appointment, a payment received and a
 * mutuelle switched. Told to the responsible doctor(s) and, for a visit, its
 * doctor; never to the person who did it. Writing one never breaks what
 * triggered it.
 */
@Injectable()
export class NotificationsService {
  private readonly logger = new Logger(NotificationsService.name);

  async list(
    db: Pool,
    tenantId: string,
    user: { id: string },
  ) {
    void tenantId;
    await db.query(
      `delete from notifications
        where user_id = $1 and created_at < now() - make_interval(days => $2)`,
      [user.id, KEEP_DAYS],
    );
    const [{ rows }, unread] = await Promise.all([
      db.query(
        `select id, kind, title, body, code, params, href, read_at as "readAt", created_at as "createdAt"
           from notifications where user_id = $1 and kind = any($2)
          order by created_at desc limit ${LIST_LIMIT}`,
        [user.id, KINDS],
      ),
      db.query<{ count: number }>(
        `select count(*)::int from notifications
          where user_id = $1 and read_at is null and kind = any($2)`,
        [user.id, KINDS],
      ),
    ]);
    return { data: rows, unread: unread.rows[0].count };
  }

  /** The Notifications page: every one kept (90 days), filtered, a page at a time. */
  async page(
    db: Pool,
    userId: string,
    query: { kind?: string; unread?: boolean; page: number; pageSize: number },
  ) {
    const kinds = query.kind ? [query.kind] : [...KINDS];
    const where = `user_id = $1 and kind = any($2) ${query.unread ? 'and read_at is null' : ''}`;
    const [{ rows }, counts] = await Promise.all([
      db.query(
        `select id, kind, title, body, code, params, href, read_at as "readAt", created_at as "createdAt"
           from notifications where ${where}
          order by created_at desc limit $3 offset $4`,
        [userId, kinds, query.pageSize, (query.page - 1) * query.pageSize],
      ),
      db.query<{ total: number; unread: number }>(
        `select (select count(*)::int from notifications where ${where}) as total,
                (select count(*)::int from notifications
                  where user_id = $1 and kind = any($3) and read_at is null) as unread`,
        [userId, kinds, [...KINDS]],
      ),
    ]);
    return { data: rows, ...counts.rows[0] };
  }

  async markRead(db: Pool, userId: string, id: string) {
    await db.query(
      `update notifications set read_at = coalesce(read_at, now())
        where id = $1 and user_id = $2`,
      [id, userId],
    );
  }

  async markAllRead(db: Pool, userId: string) {
    await db.query(
      `update notifications set read_at = now()
        where user_id = $1 and read_at is null`,
      [userId],
    );
  }

  /** The responsible doctor(s), and the visit's doctor; not the one who did it. */
  private async recipients(db: Pool, actorId: string, doctorId?: string | null) {
    const { rows } = await db.query<{ id: string }>(
      `select id from users
        where active and id <> $1 and (role = 'owner' or id = $2)`,
      [actorId, doctorId ?? null],
    );
    return rows.map((r) => r.id);
  }

  private async actorName(db: Pool, actorId: string) {
    const { rows } = await db.query<{ name: string }>(
      'select name from users where id = $1',
      [actorId],
    );
    return rows[0]?.name ?? '';
  }

  /** A new patient file. */
  async patientCreated(db: Pool, patientId: string, actorId: string) {
    try {
      const { rows } = await db.query<{ patient: string }>(
        `select ${PATIENT} as patient from patients p where p.id = $1`,
        [patientId],
      );
      if (!rows[0]) return;
      const [to, by] = await Promise.all([
        this.recipients(db, actorId),
        this.actorName(db, actorId),
      ]);
      await this.write(
        db,
        to.map((userId) => ({
          userId,
          kind: 'patient',
          title: `Nouveau patient : ${rows[0].patient}`,
          body: by ? `Par ${by}` : null,
          code: 'patient_created',
          params: { patient: rows[0].patient, by },
          href: `/patients?patient=${patientId}`,
          dedupeKey: `patient:${patientId}:created`,
        })),
      );
    } catch (err) {
      this.logger.error('Patient notification failed', err);
    }
  }

  /** A new appointment (booked, or a patient without one). */
  async appointmentBooked(db: Pool, appointmentId: string, actorId: string) {
    try {
      const { rows } = await db.query<{
        doctor: string;
        patient: string;
        time: string;
        day: string;
        walk_in: boolean;
      }>(
        `select a.practitioner_id as doctor, a.walk_in, ${PATIENT} as patient,
                to_char(a.starts_at at time zone '${TZ}', 'HH24:MI') as time,
                to_char(a.starts_at at time zone '${TZ}', 'YYYY-MM-DD') as day
           from appointments a join patients p on p.id = a.patient_id
          where a.id = $1`,
        [appointmentId],
      );
      const a = rows[0];
      if (!a) return;
      const [to, by] = await Promise.all([
        this.recipients(db, actorId, a.doctor),
        this.actorName(db, actorId),
      ]);
      await this.write(
        db,
        to.map((userId) => ({
          userId,
          kind: 'appointment',
          title: `Nouveau rendez-vous : ${a.patient}`,
          body: a.walk_in ? 'Sans rendez-vous' : `${a.day} à ${a.time}`,
          code: 'appointment_booked',
          params: {
            patient: a.patient,
            day: a.day,
            time: a.time,
            by,
            ...(a.walk_in && { walkIn: 1 }),
          },
          href: a.walk_in
            ? '/appointments?tab=waiting'
            : `/appointments?view=day&date=${a.day}`,
          dedupeKey: `appointment:${appointmentId}:booked`,
        })),
      );
    } catch (err) {
      this.logger.error('Appointment notification failed', err);
    }
  }

  /** Money received for a visit. */
  async paymentReceived(db: Pool, paymentId: string, actorId: string) {
    try {
      const { rows } = await db.query<{
        doctor: string | null;
        patient: string;
        amount: number;
      }>(
        `select a.practitioner_id as doctor, ${PATIENT} as patient, pay.amount
           from payments pay
           join patients p on p.id = pay.patient_id
           left join charges c on c.id = pay.charge_id
           left join appointments a on a.id = c.appointment_id
          where pay.id = $1`,
        [paymentId],
      );
      const pay = rows[0];
      if (!pay) return;
      const [to, by] = await Promise.all([
        this.recipients(db, actorId, pay.doctor),
        this.actorName(db, actorId),
      ]);
      await this.write(
        db,
        to.map((userId) => ({
          userId,
          kind: 'payment',
          title: `Paiement reçu : ${pay.patient}`,
          body: mad(pay.amount),
          code: 'payment_received',
          params: { patient: pay.patient, amount: Number(pay.amount), by },
          href: '/payments',
          dedupeKey: `payment:${paymentId}`,
        })),
      );
    } catch (err) {
      this.logger.error('Payment notification failed', err);
    }
  }

  /** The mutuelle of a visit switched to Oui or Non. */
  async mutuelleChanged(
    db: Pool,
    appointmentId: string,
    mutuelle: boolean,
    actorId: string,
  ) {
    try {
      const { rows } = await db.query<{ doctor: string; patient: string }>(
        `select a.practitioner_id as doctor, ${PATIENT} as patient
           from appointments a join patients p on p.id = a.patient_id
          where a.id = $1`,
        [appointmentId],
      );
      const a = rows[0];
      if (!a) return;
      const [to, by] = await Promise.all([
        this.recipients(db, actorId, a.doctor),
        this.actorName(db, actorId),
      ]);
      await this.write(
        db,
        to.map((userId) => ({
          userId,
          kind: 'mutuelle',
          title: `Mutuelle ${mutuelle ? 'Oui' : 'Non'} : ${a.patient}`,
          body: by ? `Par ${by}` : null,
          code: mutuelle ? 'mutuelle_on' : 'mutuelle_off',
          params: { patient: a.patient, by },
          href: '/appointments?tab=seen',
          // Each switch is told (it can go back and forth).
          dedupeKey: `mutuelle:${appointmentId}:${randomUUID()}`,
        })),
      );
    } catch (err) {
      this.logger.error('Mutuelle notification failed', err);
    }
  }

  /** One statement for all of them, however many. */
  private async write(db: Pool, items: Notification[]) {
    if (items.length === 0) return;
    const column = <K extends keyof Notification>(key: K) =>
      items.map((n) => n[key]);
    await db.query(
      `insert into notifications
         (user_id, kind, title, body, code, params, href, dedupe_key)
       select * from unnest($1::uuid[], $2::text[], $3::text[], $4::text[],
                            $5::text[], $6::jsonb[], $7::text[], $8::text[])
       on conflict (user_id, dedupe_key) do update
         set code = excluded.code, params = excluded.params
         where notifications.code is null`,
      [
        column('userId'),
        column('kind'),
        column('title'),
        column('body'),
        column('code'),
        items.map((n) => JSON.stringify(n.params)),
        column('href'),
        column('dedupeKey'),
      ],
    );
  }
}
