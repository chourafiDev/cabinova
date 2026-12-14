import {
  Body,
  ConflictException,
  Controller,
  Delete,
  Get,
  NotFoundException,
  Param,
  ParseUUIDPipe,
  Patch,
  Post,
} from '@nestjs/common';
import { Transform } from 'class-transformer';
import { IsString, MaxLength, MinLength } from 'class-validator';
import type { ClinicUser } from '../auth/auth.types.js';
import { CurrentUser } from '../auth/decorators.js';
import { assertCan } from '../auth/roles.js';
import { MOTIF_NAME_MAX } from '../appointments/dto.js';
import { Clinic } from '../tenancy/decorators.js';
import type { ClinicContext } from '../tenancy/tenancy.service.js';

class MotifDto {
  @Transform(({ value }: { value: unknown }) =>
    typeof value === 'string' ? value.trim().replace(/\s+/g, ' ') : value,
  )
  @IsString()
  @MinLength(2)
  @MaxLength(MOTIF_NAME_MAX)
  name: string;
}

const MOTIF = `id, name`;

const taken = () =>
  new ConflictException({
    code: 'MOTIF_TAKEN',
    message: 'Un autre motif porte déjà ce nom.',
  });

const notFound = () =>
  new NotFoundException({
    code: 'MOTIF_NOT_FOUND',
    message: 'Motif introuvable.',
  });

/**
 * The booking form's motifs: one list for the cabinet. Whoever books can add
 * one on the fly; the responsible doctor renames and removes them in
 * Paramètres › Motifs.
 */
@Controller('appointment-motifs')
export class AppointmentMotifsController {
  @Get()
  async list(@Clinic() { db }: ClinicContext) {
    const { rows } = await db.query(
      `select ${MOTIF} from appointment_motifs order by lower(name)`,
    );
    return rows;
  }

  /** Settings: each motif with the number of appointments booked with it. */
  @Get('manage')
  async manage(
    @Clinic() { db }: ClinicContext,
    @CurrentUser() user: ClinicUser,
  ) {
    assertCan(user, 'settings');
    const { rows } = await db.query(
      `select m.id, m.name,
              (select count(*)::int from appointments a where m.name = any(a.motifs)) as appointments
         from appointment_motifs m
        order by lower(m.name)`,
    );
    return rows;
  }

  /** Adds a motif; the existing one (case aside) if it's already there. */
  @Post()
  async create(
    @Clinic() { db }: ClinicContext,
    @CurrentUser() user: ClinicUser,
    @Body() dto: MotifDto,
  ) {
    assertCan(user, 'agenda');
    const { rows } = await db.query(
      `with added as (
         insert into appointment_motifs (name, created_by) values ($1, $2)
         on conflict (lower(name)) do nothing
         returning ${MOTIF}
       )
       select ${MOTIF} from added
       union all
       select ${MOTIF} from appointment_motifs where lower(name) = lower($1)
       limit 1`,
      [dto.name, user.id],
    );
    return rows[0];
  }

  /** Renames a motif, and the appointments booked with it. */
  @Patch(':id')
  async rename(
    @Clinic() { db }: ClinicContext,
    @CurrentUser() user: ClinicUser,
    @Param('id', ParseUUIDPipe) id: string,
    @Body() dto: MotifDto,
  ) {
    assertCan(user, 'settings');
    try {
      // One statement: the list and the appointments change together.
      const { rows } = await db.query(
        `with old as (select name from appointment_motifs where id = $1),
              renamed as (
                update appointment_motifs set name = $2, updated_at = now()
                 where id = $1
                returning ${MOTIF}
              ),
              booked as (
                update appointments set motifs = array_replace(motifs, (select name from old), $2)
                 where (select name from old) = any(motifs)
                   and (select name from old) <> $2
              )
         select ${MOTIF} from renamed`,
        [id, dto.name],
      );
      if (!rows[0]) throw notFound();
      return rows[0];
    } catch (err) {
      if ((err as { code?: string }).code === '23505') throw taken();
      throw err;
    }
  }

  /** Off the list; appointments booked with it keep it as written. */
  @Delete(':id')
  async remove(
    @Clinic() { db }: ClinicContext,
    @CurrentUser() user: ClinicUser,
    @Param('id', ParseUUIDPipe) id: string,
  ) {
    assertCan(user, 'settings');
    const { rowCount } = await db.query(
      'delete from appointment_motifs where id = $1',
      [id],
    );
    if (!rowCount) throw notFound();
    return { id };
  }
}
