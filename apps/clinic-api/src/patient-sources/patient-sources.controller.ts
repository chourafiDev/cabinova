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
import { PATIENT_SOURCES, SOURCE_NAME_MAX } from '../patients/dto.js';
import { Clinic } from '../tenancy/decorators.js';
import type { ClinicContext } from '../tenancy/tenancy.service.js';

class PatientSourceDto {
  @Transform(({ value }: { value: unknown }) =>
    typeof value === 'string' ? value.trim().replace(/\s+/g, ' ') : value,
  )
  @IsString()
  @MinLength(2)
  @MaxLength(SOURCE_NAME_MAX)
  name: string;
}

const SOURCE = `id, name`;

/** A built-in key typed as a name would read as the built-in answer. */
function assertNotBuiltIn(name: string) {
  if ((PATIENT_SOURCES as readonly string[]).includes(name.toLowerCase())) {
    throw new BadRequestException({
      code: 'SOURCE_BUILT_IN',
      message: 'Cette source fait déjà partie de la liste.',
    });
  }
}

const taken = () =>
  new ConflictException({
    code: 'SOURCE_TAKEN',
    message: 'Une autre source porte déjà ce nom.',
  });

const notFound = () =>
  new NotFoundException({
    code: 'SOURCE_NOT_FOUND',
    message: 'Source introuvable.',
  });

/**
 * The cabinet's own entries of the patient form's Source list, beside the
 * built-in ones. Anyone who can create a patient can add one; the
 * responsible doctor renames and removes them in Settings.
 */
@Controller('patient-sources')
export class PatientSourcesController {
  @Get()
  async list(@Clinic() { db }: ClinicContext) {
    const { rows } = await db.query(
      `select ${SOURCE} from patient_sources order by lower(name)`,
    );
    return rows;
  }

  /** Settings: each source with the number of patient files that use it. */
  @Get('manage')
  async manage(
    @Clinic() { db }: ClinicContext,
    @CurrentUser() user: ClinicUser,
  ) {
    assertCan(user, 'settings');
    const { rows } = await db.query(
      `select s.id, s.name,
              (select count(*)::int from patients p where p.source = s.name) as patients
         from patient_sources s
        order by lower(s.name)`,
    );
    return rows;
  }

  /** Adds a source; the existing one (case aside) if it's already there. */
  @Post()
  async create(
    @Clinic() { db }: ClinicContext,
    @CurrentUser() user: ClinicUser,
    @Body() dto: PatientSourceDto,
  ) {
    assertNotBuiltIn(dto.name);
    const { rows } = await db.query(
      `with added as (
         insert into patient_sources (name, created_by) values ($1, $2)
         on conflict (lower(name)) do nothing
         returning ${SOURCE}
       )
       select ${SOURCE} from added
       union all
       select ${SOURCE} from patient_sources where lower(name) = lower($1)
       limit 1`,
      [dto.name, user.id],
    );
    return rows[0];
  }

  /** Renames a source, and the patient files that use it with it. */
  @Patch(':id')
  async rename(
    @Clinic() { db }: ClinicContext,
    @CurrentUser() user: ClinicUser,
    @Param('id', ParseUUIDPipe) id: string,
    @Body() dto: PatientSourceDto,
  ) {
    assertCan(user, 'settings');
    assertNotBuiltIn(dto.name);
    try {
      // One statement: the list and the files change together.
      const { rows } = await db.query(
        `with old as (select name from patient_sources where id = $1),
              renamed as (
                update patient_sources set name = $2, updated_at = now()
                 where id = $1
                returning ${SOURCE}
              ),
              files as (
                update patients set source = $2
                 where source = (select name from old)
                   and (select name from old) <> $2
              )
         select ${SOURCE} from renamed`,
        [id, dto.name],
      );
      if (!rows[0]) throw notFound();
      return rows[0];
    } catch (err) {
      if ((err as { code?: string }).code === '23505') throw taken();
      throw err;
    }
  }

  /** Off the list; patient files that use it keep it as written. */
  @Delete(':id')
  async remove(
    @Clinic() { db }: ClinicContext,
    @CurrentUser() user: ClinicUser,
    @Param('id', ParseUUIDPipe) id: string,
  ) {
    assertCan(user, 'settings');
    const { rowCount } = await db.query(
      'delete from patient_sources where id = $1',
      [id],
    );
    if (!rowCount) throw notFound();
    return { id };
  }
}
