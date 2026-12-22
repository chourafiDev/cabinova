import {
  BadRequestException,
  Body,
  Controller,
  Delete,
  ForbiddenException,
  Get,
  HttpCode,
  NotFoundException,
  Param,
  ConflictException,
  ParseUUIDPipe,
  Patch,
  Post,
  UseGuards,
} from '@nestjs/common';
import type { Pool } from '@neondatabase/serverless';
import { Transform } from 'class-transformer';
import {
  IsIn,
  IsInt,
  IsOptional,
  IsString,
  IsUUID,
  Max,
  MaxLength,
  Min,
  MinLength,
} from 'class-validator';
import { Activity } from '../activity/activity.decorator.js';
import type { ClinicUser } from '../auth/auth.types.js';
import { CurrentUser } from '../auth/decorators.js';
import { assertCan, assertMedical, can, isMedical } from '../auth/roles.js';
import { today } from '../reports/period.js';
import { CurrentSpace, SpaceGuard } from '../spaces/space.guard.js';
import type { Space } from '../spaces/spaces.service.js';
import { Clinic } from '../tenancy/decorators.js';
import type { ClinicContext } from '../tenancy/tenancy.service.js';
import { noteTarget, type NoteUnit } from './appointment-notes.js';

const trimmed = () =>
  Transform(({ value }: { value: unknown }) =>
    typeof value === 'string' ? value.trim().replace(/\s+/g, ' ') || null : value,
  );

class AppointmentNoteDto {
  /** The act's name (Paramètres › Tarifs), as an appointment's reason. */
  @trimmed()
  @IsString({ message: 'Choisissez l’acte.' })
  @MinLength(1, { message: 'Choisissez l’acte.' })
  @MaxLength(200)
  act: string;

  @IsInt({ message: 'Indiquez dans combien de jours ou de mois.' })
  @Min(1, { message: 'Indiquez dans combien de jours ou de mois.' })
  @Max(365)
  amount: number;

  @IsIn(['days', 'months'])
  unit: NoteUnit;

  @trimmed()
  @IsOptional()
  @IsString()
  @MaxLength(500)
  note?: string | null;

  /** The visit it is written during. */
  @IsOptional()
  @IsUUID()
  appointmentId?: string;
}

class BookedDto {
  @IsUUID()
  appointmentId: string;
}

const NOTE = `n.id, n.act, n.amount, n.unit, to_char(n.target_on, 'YYYY-MM-DD') as "targetOn",
  n.note, n.created_at as "createdAt",
  case when pr.id is null then null else json_build_object('id', pr.id, 'name', pr.name) end as practitioner,
  cb.name as "createdBy"`;
const NOTE_FROM = `appointment_notes n
  left join users pr on pr.id = n.practitioner_id
  left join users cb on cb.id = n.created_by`;

const exists = () =>
  new ConflictException({
    code: 'APPOINTMENT_NOTE_EXISTS',
    message: 'Ce patient a déjà une note de rendez-vous : modifiez-la.',
  });

const notFound = () =>
  new NotFoundException({ code: 'APPOINTMENT_NOTE_NOT_FOUND', message: 'Note de rendez-vous introuvable.' });

/**
 * Note RDV: the doctor asks the desk, from the dossier, for the patient's
 * next visit (an act, in N days or months). The desk sees the pending
 * note on the patient's file and books from it; a booked one is done.
 * One note per patient waiting at a time: the doctor edits it.
 */
@UseGuards(SpaceGuard)
@Controller()
export class AppointmentNotesController {
  /** The patient's notes not booked yet, oldest target first: for the desk and the doctors. */
  @Get('patients/:id/appointment-notes')
  async list(
    @Clinic() { db }: ClinicContext,
    @CurrentUser() user: ClinicUser,
    @CurrentSpace() space: Space,
    @Param('id', ParseUUIDPipe) id: string,
  ) {
    if (!can(user, 'agenda') && !isMedical(user)) {
      throw new ForbiddenException({ code: 'FORBIDDEN', message: 'Accès refusé.' });
    }
    await this.assertPatient(db, space.id, id);
    const { rows } = await db.query(
      `select ${NOTE} from ${NOTE_FROM}
        where n.patient_id = $1 and n.done_at is null
        order by n.target_on, n.created_at`,
      [id],
    );
    return rows;
  }

  @Activity('appointment_note.create', 'patient')
  @Post('patients/:id/appointment-notes')
  async create(
    @Clinic() { db }: ClinicContext,
    @CurrentUser() user: ClinicUser,
    @CurrentSpace() space: Space,
    @Param('id', ParseUUIDPipe) id: string,
    @Body() dto: AppointmentNoteDto,
  ) {
    assertMedical(user);
    await this.assertOpen(db, space.id, id);
    try {
      const { rows } = await db.query<{ id: string }>(
        `insert into appointment_notes
           (patient_id, practitioner_id, act, amount, unit, target_on, note, appointment_id, created_by)
         values ($1, $2, $3, $4, $5, $6, $7,
                 (select a.id from appointments a where a.id = $8 and a.patient_id = $1), $2)
         returning id`,
        [
          id,
          user.id,
          dto.act,
          dto.amount,
          dto.unit,
          noteTarget(today(), dto.amount, dto.unit),
          dto.note ?? null,
          dto.appointmentId ?? null,
        ],
      );
      return this.one(db, rows[0]!.id);
    } catch (err) {
      if ((err as { code?: string }).code === '23505') throw exists();
      throw err;
    }
  }

  /** The patient's waiting note, changed: counted again from today, signed by this doctor. */
  @Activity('appointment_note.update', 'patient')
  @Patch('patients/:id/appointment-note')
  async update(
    @Clinic() { db }: ClinicContext,
    @CurrentUser() user: ClinicUser,
    @CurrentSpace() space: Space,
    @Param('id', ParseUUIDPipe) id: string,
    @Body() dto: AppointmentNoteDto,
  ) {
    assertMedical(user);
    await this.assertOpen(db, space.id, id);
    const { rows } = await db.query<{ id: string }>(
      `update appointment_notes
          set practitioner_id = $2, act = $3, amount = $4, unit = $5, target_on = $6, note = $7,
              appointment_id = coalesce(
                (select a.id from appointments a where a.id = $8 and a.patient_id = $1), appointment_id),
              updated_at = now()
        where patient_id = $1 and done_at is null
        returning id`,
      [
        id,
        user.id,
        dto.act,
        dto.amount,
        dto.unit,
        noteTarget(today(), dto.amount, dto.unit),
        dto.note ?? null,
        dto.appointmentId ?? null,
      ],
    );
    if (!rows[0]) throw notFound();
    return this.one(db, rows[0].id);
  }

  /** Withdrawn by a doctor, not booked. */
  @Delete('appointment-notes/:id')
  @HttpCode(204)
  async remove(
    @Clinic() { db }: ClinicContext,
    @CurrentUser() user: ClinicUser,
    @CurrentSpace() space: Space,
    @Param('id', ParseUUIDPipe) id: string,
  ) {
    assertMedical(user);
    const { rowCount } = await db.query(
      `delete from appointment_notes n using patients p
        where n.id = $1 and p.id = n.patient_id and p.space_id = $2 and n.done_at is null`,
      [id, space.id],
    );
    if (!rowCount) throw notFound();
  }

  /** The desk booked it: done, with that appointment (the patient's own). */
  @Post('appointment-notes/:id/booked')
  @HttpCode(200)
  async booked(
    @Clinic() { db }: ClinicContext,
    @CurrentUser() user: ClinicUser,
    @CurrentSpace() space: Space,
    @Param('id', ParseUUIDPipe) id: string,
    @Body() dto: BookedDto,
  ) {
    assertCan(user, 'agenda');
    const { rowCount } = await db.query(
      `update appointment_notes n
          set booked_appointment_id = a.id, done_at = now(), updated_at = now()
         from patients p, appointments a
        where n.id = $1 and n.done_at is null
          and p.id = n.patient_id and p.space_id = $2
          and a.id = $3 and a.patient_id = n.patient_id`,
      [id, space.id, dto.appointmentId],
    );
    if (!rowCount) throw notFound();
    return { done: true };
  }

  private async one(db: Pool, id: string) {
    const { rows } = await db.query(`select ${NOTE} from ${NOTE_FROM} where n.id = $1`, [id]);
    return rows[0];
  }

  /** The patient is in the space and their file isn't archived. */
  private async assertOpen(db: Pool, spaceId: string, id: string) {
    if (await this.assertPatient(db, spaceId, id)) {
      throw new BadRequestException({
        code: 'APPOINTMENT_NOTE_ARCHIVED',
        message: 'Dossier archivé : restaurez-le pour lui donner un rendez-vous.',
      });
    }
  }

  /** The patient is in the current space; whether their file is archived. */
  private async assertPatient(db: Pool, spaceId: string, id: string) {
    const { rows } = await db.query<{ archived: boolean }>(
      'select archived_at is not null as archived from patients where id = $1 and space_id = $2',
      [id, spaceId],
    );
    if (!rows[0]) {
      throw new NotFoundException({ code: 'PATIENT_NOT_FOUND', message: 'Patient introuvable.' });
    }
    return rows[0].archived;
  }
}
