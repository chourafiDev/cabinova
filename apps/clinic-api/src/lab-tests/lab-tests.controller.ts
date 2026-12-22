import {
  Body,
  Controller,
  Delete,
  Get,
  HttpCode,
  NotFoundException,
  Param,
  ParseUUIDPipe,
  Post,
} from '@nestjs/common';
import { Transform } from 'class-transformer';
import { IsOptional, IsString, MaxLength, MinLength } from 'class-validator';
import { Activity } from '../activity/activity.decorator.js';
import type { ClinicUser } from '../auth/auth.types.js';
import { CurrentUser } from '../auth/decorators.js';
import { assertMedical } from '../auth/roles.js';
import { Clinic } from '../tenancy/decorators.js';
import type { ClinicContext } from '../tenancy/tenancy.service.js';

const squash = () =>
  Transform(({ value }: { value: unknown }) =>
    typeof value === 'string' ? value.trim().replace(/\s+/g, ' ') || null : value,
  );

/** Same limits as a result's name and unit (LabResultDto). */
class LabTestDto {
  @squash()
  @IsString({ message: 'Indiquez le nom du bilan.' })
  @MinLength(2, { message: 'Indiquez le nom du bilan.' })
  @MaxLength(120)
  name: string;

  @squash()
  @IsOptional()
  @IsString()
  @MaxLength(20, { message: 'Unité : 20 caractères au maximum.' })
  unit?: string | null;
}

const LAB_TEST = 'id, name, unit';

/**
 * The cabinet's own analyses for the Bilan tab, beside the built-in list:
 * everyone sees them (the desk adds results too), doctors add and remove
 * them. Results keep the name they were recorded with.
 */
@Controller('lab-tests')
export class LabTestsController {
  @Get()
  async list(@Clinic() { db }: ClinicContext) {
    const { rows } = await db.query(`select ${LAB_TEST} from lab_tests order by lower(name)`);
    return rows;
  }

  /** Adds one; the existing one (case aside) if it's already there. */
  @Activity('lab_test.create', undefined, {
    detail: (req) => (req.body as { name?: string } | undefined)?.name?.trim(),
  })
  @Post()
  async create(
    @Clinic() { db }: ClinicContext,
    @CurrentUser() user: ClinicUser,
    @Body() dto: LabTestDto,
  ) {
    assertMedical(user);
    const { rows } = await db.query(
      `with added as (
         insert into lab_tests (name, unit, created_by) values ($1, $2, $3)
         on conflict (lower(name)) do nothing
         returning ${LAB_TEST}
       )
       select ${LAB_TEST} from added
       union all
       select ${LAB_TEST} from lab_tests where lower(name) = lower($1)
       limit 1`,
      [dto.name, dto.unit ?? null, user.id],
    );
    return rows[0];
  }

  /** Off the list; past results keep it. */
  @Activity('lab_test.delete')
  @Delete(':id')
  @HttpCode(204)
  async remove(
    @Clinic() { db }: ClinicContext,
    @CurrentUser() user: ClinicUser,
    @Param('id', ParseUUIDPipe) id: string,
  ) {
    assertMedical(user);
    const { rowCount } = await db.query('delete from lab_tests where id = $1', [id]);
    if (!rowCount) {
      throw new NotFoundException({ code: 'LAB_TEST_NOT_FOUND', message: 'Bilan introuvable.' });
    }
  }
}
