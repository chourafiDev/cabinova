import {
  BadRequestException,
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
import { BUILT_IN_COVERAGES, COVERAGE_NAME_MAX } from '../patients/dto.js';
import { Clinic } from '../tenancy/decorators.js';
import type { ClinicContext } from '../tenancy/tenancy.service.js';

class CoverageDto {
  @Transform(({ value }: { value: unknown }) =>
    typeof value === 'string' ? value.trim().replace(/\s+/g, ' ') : value,
  )
  @IsString()
  @MinLength(2)
  @MaxLength(COVERAGE_NAME_MAX)
  name: string;
}

const COVERAGE = `id, name`;

/** The Moroccan schemes first, in their usual order, then the cabinet's own by name. */
const ORDER = `array_position(array[${Object.keys(BUILT_IN_COVERAGES)
  .map((k) => `'${k}'`)
  .join(', ')}], name) nulls last, lower(name)`;

/**
 * The name to store. « CNSS (AMO) » typed again is the built-in one, kept by
 * key (one coverage, not two); "none" is the patient without any. A comma
 * would split it in Comptabilité's filter.
 */
function stored(name: string) {
  const typed = name.toLowerCase();
  if (typed === 'none' || typed === 'aucune' || name.includes(',')) {
    throw new BadRequestException({
      code: 'COVERAGE_INVALID',
      message: 'Ce nom ne peut pas être utilisé (« Aucune » et les virgules sont réservés).',
    });
  }
  return (
    Object.entries(BUILT_IN_COVERAGES).find(
      ([key, label]) => key === typed || label.toLowerCase() === typed,
    )?.[0] ?? name
  );
}

const taken = () =>
  new ConflictException({
    code: 'COVERAGE_TAKEN',
    message: 'Une autre couverture porte déjà ce nom.',
  });

const notFound = () =>
  new NotFoundException({
    code: 'COVERAGE_NOT_FOUND',
    message: 'Couverture introuvable.',
  });

/**
 * The patient form's Couverture list: one for the cabinet. Whoever edits
 * patients can add one from the form; the responsible doctor renames and
 * removes them in Paramètres › Couvertures.
 */
@Controller('coverages')
export class CoveragesController {
  @Get()
  async list(@Clinic() { db }: ClinicContext) {
    const { rows } = await db.query(`select ${COVERAGE} from coverages order by ${ORDER}`);
    return rows;
  }

  /** Settings: each coverage with the number of patient files that use it. */
  @Get('manage')
  async manage(@Clinic() { db }: ClinicContext, @CurrentUser() user: ClinicUser) {
    assertCan(user, 'settings');
    const { rows } = await db.query(
      `select id, name,
              (select count(*)::int from patients p where p.coverage = coverages.name) as patients
         from coverages order by ${ORDER}`,
    );
    return rows;
  }

  /** Adds a coverage (from the patient form too); the existing one (case aside) if it's already there. */
  @Post()
  async create(
    @Clinic() { db }: ClinicContext,
    @CurrentUser() user: ClinicUser,
    @Body() dto: CoverageDto,
  ) {
    assertCan(user, 'patients');
    const { rows } = await db.query(
      `with added as (
         insert into coverages (name, created_by) values ($1, $2)
         on conflict (lower(name)) do nothing
         returning ${COVERAGE}
       )
       select ${COVERAGE} from added
       union all
       select ${COVERAGE} from coverages where lower(name) = lower($1)
       limit 1`,
      [stored(dto.name), user.id],
    );
    return rows[0];
  }

  /** Renames a coverage, and the patient files that use it with it. */
  @Patch(':id')
  async rename(
    @Clinic() { db }: ClinicContext,
    @CurrentUser() user: ClinicUser,
    @Param('id', ParseUUIDPipe) id: string,
    @Body() dto: CoverageDto,
  ) {
    assertCan(user, 'settings');
    try {
      // One statement: the list and the files change together.
      const { rows } = await db.query(
        `with old as (select name from coverages where id = $1),
              renamed as (
                update coverages set name = $2, updated_at = now()
                 where id = $1
                returning ${COVERAGE}
              ),
              files as (
                update patients set coverage = $2
                 where coverage = (select name from old)
                   and (select name from old) <> $2
              )
         select ${COVERAGE} from renamed`,
        [id, stored(dto.name)],
      );
      if (!rows[0]) throw notFound();
      return rows[0];
    } catch (err) {
      if ((err as { code?: string }).code === '23505') throw taken();
      throw err;
    }
  }

  /** Off the list; patient files that use it keep it. */
  @Delete(':id')
  async remove(
    @Clinic() { db }: ClinicContext,
    @CurrentUser() user: ClinicUser,
    @Param('id', ParseUUIDPipe) id: string,
  ) {
    assertCan(user, 'settings');
    const { rowCount } = await db.query('delete from coverages where id = $1', [id]);
    if (!rowCount) throw notFound();
    return { id };
  }
}
