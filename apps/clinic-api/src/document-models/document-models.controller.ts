import {
  Body,
  Controller,
  Delete,
  Get,
  HttpCode,
  Param,
  ParseUUIDPipe,
  Post,
  Put,
  Query,
} from '@nestjs/common';
import type { ClinicUser } from '../auth/auth.types.js';
import { CurrentUser } from '../auth/decorators.js';
import { assertMedical } from '../auth/roles.js';
import { Clinic } from '../tenancy/decorators.js';
import type { ClinicContext } from '../tenancy/tenancy.service.js';
import { DocumentModelsService } from './document-models.service.js';
import {
  CreateDocumentModelDto,
  DOCUMENT_MODEL_KINDS,
  DocumentModelDto,
  type DocumentModelKind,
} from './dto.js';

/** Each doctor's own models of lettres, comptes rendus and ordonnances. */
@Controller('document-models')
export class DocumentModelsController {
  constructor(private readonly models: DocumentModelsService) {}

  @Get()
  list(
    @Clinic() { db }: ClinicContext,
    @CurrentUser() user: ClinicUser,
    @Query('kind') kind?: string,
  ) {
    assertMedical(user);
    const known = DOCUMENT_MODEL_KINDS.find((k) => k === kind);
    return this.models.list(db, user.id, known as DocumentModelKind | undefined);
  }

  @Post()
  create(
    @Clinic() { db }: ClinicContext,
    @CurrentUser() user: ClinicUser,
    @Body() dto: CreateDocumentModelDto,
  ) {
    assertMedical(user);
    return this.models.create(db, user.id, dto.kind, dto);
  }

  @Put(':id')
  update(
    @Clinic() { db }: ClinicContext,
    @CurrentUser() user: ClinicUser,
    @Param('id', ParseUUIDPipe) id: string,
    @Body() dto: DocumentModelDto,
  ) {
    assertMedical(user);
    return this.models.update(db, user.id, id, dto);
  }

  @Delete(':id')
  @HttpCode(204)
  remove(
    @Clinic() { db }: ClinicContext,
    @CurrentUser() user: ClinicUser,
    @Param('id', ParseUUIDPipe) id: string,
  ) {
    assertMedical(user);
    return this.models.remove(db, user.id, id);
  }
}
