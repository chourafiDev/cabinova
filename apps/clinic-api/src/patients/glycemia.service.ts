import type { Pool } from '@neondatabase/serverless';
import {
  BadRequestException,
  ForbiddenException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import type { ClinicUser } from '../auth/auth.types.js';
import { isMedical } from '../auth/roles.js';
import { today } from '../reports/period.js';
import { GLYCEMIA_SLOTS, type GlycemiaDayDto, type GlycemiaSlot } from './dto.js';

const COLUMN: Record<GlycemiaSlot, string> = {
  fasting: 'fasting',
  afterBreakfast: 'after_breakfast',
  beforeLunch: 'before_lunch',
  afterLunch: 'after_lunch',
  beforeDinner: 'before_dinner',
  afterDinner: 'after_dinner',
};
const COLUMNS = GLYCEMIA_SLOTS.map((s) => COLUMN[s]);

const DAY = `
  g.id, to_char(g.day, 'YYYY-MM-DD') as day,
  ${GLYCEMIA_SLOTS.map((s) => `g.${COLUMN[s]}::float8 as "${s}"`).join(', ')},
  g.note, g.appointment_id as "appointmentId", g.updated_at as "updatedAt",
  u.name as "createdBy"`;

/**
 * Cycle glycémique of a patient of the request's space: the sheet the
 * patient fills at home, a row per day. The desk enters it (Salle d'attente),
 * like the constantes; a day is removed by whoever entered it or a doctor.
 */
@Injectable()
export class GlycemiaService {
  async list(db: Pool, spaceId: string, patientId: string) {
    await this.patient(db, spaceId, patientId);
    const { rows } = await db.query(
      `select ${DAY}
         from glycemia_days g left join users u on u.id = g.created_by
        where g.patient_id = $1
        order by g.day desc
        limit 366`,
      [patientId],
    );
    return rows;
  }

  /** Saves a day (one row per patient and day); a day left empty is removed. */
  async save(
    db: Pool,
    spaceId: string,
    patientId: string,
    day: string,
    dto: GlycemiaDayDto,
    userId: string,
  ) {
    await this.patient(db, spaceId, patientId);
    if (
      !/^\d{4}-\d{2}-\d{2}$/.test(day) ||
      Number.isNaN(Date.parse(`${day}T00:00:00Z`))
    ) {
      throw new BadRequestException({
        code: 'INVALID_DATE',
        message: 'Date invalide (AAAA-MM-JJ).',
      });
    }
    if (day > today()) {
      throw new BadRequestException({
        code: 'GLYCEMIA_IN_FUTURE',
        message: 'Le jour ne peut pas être dans le futur.',
      });
    }
    if (dto.appointmentId) {
      const { rowCount } = await db.query(
        'select 1 from appointments where id = $1 and patient_id = $2',
        [dto.appointmentId, patientId],
      );
      if (!rowCount) {
        throw new NotFoundException({
          code: 'APPOINTMENT_NOT_FOUND',
          message: 'Rendez-vous introuvable.',
        });
      }
    }
    const values = GLYCEMIA_SLOTS.map((s) => dto[s] ?? null);
    if (values.every((v) => v === null) && !dto.note) {
      await db.query(
        'delete from glycemia_days where patient_id = $1 and day = $2',
        [patientId, day],
      );
      return null;
    }
    const { rows } = await db.query<{ id: string }>(
      `insert into glycemia_days (patient_id, day, appointment_id, note, created_by, ${COLUMNS.join(', ')})
       values ($1, $2, $3, $4, $5, ${COLUMNS.map((_, i) => `$${i + 6}`).join(', ')})
       on conflict (patient_id, day) do update set
         ${COLUMNS.map((c) => `${c} = excluded.${c}`).join(', ')},
         note = excluded.note,
         appointment_id = coalesce(excluded.appointment_id, glycemia_days.appointment_id),
         updated_at = now()
       returning id`,
      [
        patientId,
        day,
        dto.appointmentId ?? null,
        dto.note ?? null,
        userId,
        ...values,
      ],
    );
    const { rows: saved } = await db.query(
      `select ${DAY} from glycemia_days g left join users u on u.id = g.created_by where g.id = $1`,
      [rows[0].id],
    );
    return saved[0];
  }

  async remove(
    db: Pool,
    spaceId: string,
    patientId: string,
    day: string,
    user: ClinicUser,
  ) {
    await this.patient(db, spaceId, patientId);
    const { rows } = await db.query<{ created_by: string | null }>(
      'select created_by from glycemia_days where patient_id = $1 and day = $2',
      [patientId, day],
    );
    if (!rows[0]) {
      throw new NotFoundException({
        code: 'GLYCEMIA_NOT_FOUND',
        message: 'Jour introuvable.',
      });
    }
    if (!isMedical(user) && rows[0].created_by !== user.id) {
      throw new ForbiddenException({
        code: 'NOT_YOURS',
        key: 'GLYCEMIA_NOT_YOURS',
        message:
          'Seul(e) la personne qui l’a saisi ou un médecin peut supprimer ce jour.',
      });
    }
    await db.query(
      'delete from glycemia_days where patient_id = $1 and day = $2',
      [patientId, day],
    );
    return { ok: true };
  }

  private async patient(db: Pool, spaceId: string, id: string) {
    const { rowCount } = await db.query(
      'select 1 from patients where id = $1 and space_id = $2',
      [id, spaceId],
    );
    if (!rowCount) {
      throw new NotFoundException({
        code: 'PATIENT_NOT_FOUND',
        message: 'Patient introuvable.',
      });
    }
  }
}
