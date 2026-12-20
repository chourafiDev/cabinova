import { Body, Controller, Delete, Get, HttpCode, Put } from '@nestjs/common';
import type { ClinicUser } from '../auth/auth.types.js';
import { CurrentUser } from '../auth/decorators.js';
import { assertMedical } from '../auth/roles.js';
import { Clinic } from '../tenancy/decorators.js';
import type { ClinicContext } from '../tenancy/tenancy.service.js';
import { LetterheadDto } from './dto.js';
import { LetterheadsService } from './letterheads.service.js';

/** The signed-in doctor's letterhead: null until they make one. */
@Controller('letterhead')
export class LetterheadsController {
  constructor(private readonly letterheads: LetterheadsService) {}

  @Get()
  async get(@Clinic() { db }: ClinicContext, @CurrentUser() user: ClinicUser) {
    assertMedical(user);
    return { letterhead: await this.letterheads.get(db, user.id) };
  }

  @Put()
  save(
    @Clinic() { db }: ClinicContext,
    @CurrentUser() user: ClinicUser,
    @Body() dto: LetterheadDto,
  ) {
    assertMedical(user);
    return this.letterheads.save(db, user.id, dto);
  }

  /** Back to the plain header. */
  @Delete()
  @HttpCode(204)
  remove(@Clinic() { db }: ClinicContext, @CurrentUser() user: ClinicUser) {
    assertMedical(user);
    return this.letterheads.remove(db, user.id);
  }
}
