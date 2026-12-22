import {
  BadRequestException,
  Body,
  Controller,
  Delete,
  Get,
  HttpCode,
  Logger,
  Param,
  ParseUUIDPipe,
  Post,
  Put,
  Query,
  UseGuards,
} from '@nestjs/common';
import { Throttle } from '@nestjs/throttler';
import { Activity } from '../activity/activity.decorator.js';
import type { ClinicUser } from '../auth/auth.types.js';
import { CurrentUser } from '../auth/decorators.js';
import { AuthService } from '../auth/auth.service.js';
import { assertCan, assertMedical, assertOwner, isMedical } from '../auth/roles.js';
import { StorageService } from '../documents/storage.service.js';
import { CurrentSpace, SpaceGuard } from '../spaces/space.guard.js';
import type { Space } from '../spaces/spaces.service.js';
import { Clinic } from '../tenancy/decorators.js';
import type { ClinicContext } from '../tenancy/tenancy.service.js';
import {
  HomonymsQuery,
  ListPatientsQuery,
  AntecedentsDto,
  ArchiveDto,
  GlycemiaDayDto,
  LabResultDto,
  PermanentNoteDto,
  MedicalProfileDto,
  PatientDto,
  PurgePatientDto,
  VitalSignsDto,
} from './dto.js';
import { NotificationsService } from '../notifications/notifications.service.js';
import { PatientsService } from './patients.service.js';
import { GlycemiaService } from './glycemia.service.js';
import { LabResultsService } from './lab-results.service.js';
import { VitalsService } from './vitals.service.js';

/** The current space's patients, for its staff; antécédents for doctors only. */
@UseGuards(SpaceGuard)
@Controller('patients')
export class PatientsController {
  constructor(
    private readonly patients: PatientsService,
    private readonly vitals: VitalsService,
    private readonly labResults: LabResultsService,
    private readonly glycemia: GlycemiaService,
    private readonly notifications: NotificationsService,
    private readonly auth: AuthService,
    private readonly storage: StorageService,
  ) {}

  private readonly logger = new Logger(PatientsController.name);

  @Get()
  list(
    @Clinic() { db }: ClinicContext,
    @CurrentSpace() space: Space,
    @Query() query: ListPatientsQuery,
  ) {
    return this.patients.list(db, space.id, query);
  }

  /** Before ':id': the files a name being typed would duplicate. */
  @Get('homonyms')
  homonyms(
    @Clinic() { db }: ClinicContext,
    @CurrentSpace() space: Space,
    @Query() query: HomonymsQuery,
  ) {
    return this.patients.homonyms(db, space.id, query);
  }

  @Activity('patient.view', 'patient', { only: isMedical, hourly: true })
  @Get(':id')
  get(
    @Clinic() { db }: ClinicContext,
    @CurrentSpace() space: Space,
    @CurrentUser() user: ClinicUser,
    @Param('id', ParseUUIDPipe) id: string,
  ) {
    return this.patients.get(db, space.id, id, isMedical(user));
  }

  @Activity('patient.create', 'patient')
  @Post()
  async create(
    @Clinic() { db }: ClinicContext,
    @CurrentSpace() space: Space,
    @CurrentUser() user: ClinicUser,
    @Body() dto: PatientDto,
  ) {
    assertCan(user, 'patients');
    const patient = await this.patients.create(db, space.id, dto, user.id);
    await this.notifications.patientCreated(db, (patient as { id: string }).id, user.id);
    return patient;
  }

  @Activity('patient.update', 'patient')
  @Put(':id')
  update(
    @CurrentUser() user: ClinicUser,
    @Clinic() { db }: ClinicContext,
    @CurrentSpace() space: Space,
    @Param('id', ParseUUIDPipe) id: string,
    @Body() dto: PatientDto,
  ) {
    assertCan(user, 'patients');
    return this.patients.update(db, space.id, id, dto);
  }

  /** Health records are never deleted: archived, and restorable. */
  @Activity('patient.archive', 'patient')
  @Post(':id/archive')
  @HttpCode(200)
  archive(
    @CurrentUser() user: ClinicUser,
    @Clinic() { db }: ClinicContext,
    @CurrentSpace() space: Space,
    @Param('id', ParseUUIDPipe) id: string,
    @Body() dto: ArchiveDto,
  ) {
    assertCan(user, 'patients');
    return this.patients.setArchived(db, space.id, id, true, dto.reason);
  }

  /**
   * Permanent deletion, for the responsible doctor, who types their
   * password again. Everything about the patient goes, payments included.
   */
  @Activity('patient.purge', 'patient')
  @Throttle({ default: { limit: 5, ttl: 60_000 } })
  @Post(':id/purge')
  @HttpCode(204)
  async purge(
    @CurrentUser() user: ClinicUser,
    @Clinic() { db }: ClinicContext,
    @CurrentSpace() space: Space,
    @Param('id', ParseUUIDPipe) id: string,
    @Body() dto: PurgePatientDto,
  ) {
    assertOwner(user);
    if (!(await this.auth.checkPassword(db, user.id, dto.password))) {
      throw new BadRequestException({
        code: 'WRONG_PASSWORD',
        message: 'Mot de passe incorrect.',
      });
    }
    const files = await this.patients.purge(db, space.id, id);
    // The records are gone; a file left in storage is only logged.
    for (const key of files) {
      await this.storage.remove(key).catch((err: unknown) =>
        this.logger.warn(`Stored file not removed after a purge: ${(err as Error).message}`),
      );
    }
  }

  @Activity('patient.restore', 'patient')
  @Post(':id/restore')
  @HttpCode(200)
  restore(
    @CurrentUser() user: ClinicUser,
    @Clinic() { db }: ClinicContext,
    @CurrentSpace() space: Space,
    @Param('id', ParseUUIDPipe) id: string,
  ) {
    assertCan(user, 'patients');
    return this.patients.setArchived(db, space.id, id, false);
  }

  /** Constantes, for the whole staff. */
  @Get(':id/vitals')
  listVitals(
    @Clinic() { db }: ClinicContext,
    @CurrentSpace() space: Space,
    @Param('id', ParseUUIDPipe) id: string,
  ) {
    return this.vitals.list(db, space.id, id);
  }

  @Activity('patient.vitals', 'patient')
  @Post(':id/vitals')
  addVitals(
    @Clinic() { db }: ClinicContext,
    @CurrentSpace() space: Space,
    @CurrentUser() user: ClinicUser,
    @Param('id', ParseUUIDPipe) id: string,
    @Body() dto: VitalSignsDto,
  ) {
    return this.vitals.create(db, space.id, id, dto, user.id);
  }

  /** Salle d'attente: the visit's constantes, corrected (the whole staff, like recording them). */
  @Activity('patient.vitals', 'patient')
  @Put(':id/vitals/:vitalsId')
  updateVitals(
    @Clinic() { db }: ClinicContext,
    @CurrentSpace() space: Space,
    @Param('id', ParseUUIDPipe) id: string,
    @Param('vitalsId', ParseUUIDPipe) vitalsId: string,
    @Body() dto: VitalSignsDto,
  ) {
    return this.vitals.update(db, space.id, id, vitalsId, dto);
  }

  @Activity('patient.vitals_delete', 'patient')
  @Delete(':id/vitals/:vitalsId')
  removeVitals(
    @Clinic() { db }: ClinicContext,
    @CurrentSpace() space: Space,
    @CurrentUser() user: ClinicUser,
    @Param('id', ParseUUIDPipe) id: string,
    @Param('vitalsId', ParseUUIDPipe) vitalsId: string,
  ) {
    return this.vitals.remove(db, space.id, id, vitalsId, user);
  }

  @Activity('patient.medical_update', 'patient')
  @Put(':id/medical-profile')
  saveMedicalProfile(
    @Clinic() { db }: ClinicContext,
    @CurrentSpace() space: Space,
    @CurrentUser() user: ClinicUser,
    @Param('id', ParseUUIDPipe) id: string,
    @Body() dto: MedicalProfileDto,
  ) {
    assertMedical(user);
    return this.patients.saveMedicalProfile(db, space.id, id, dto, user.id);
  }

  /** Bilan biologique: the patient's results, newest first (doctors only). */
  @Get(':id/lab-results')
  listLabResults(
    @Clinic() { db }: ClinicContext,
    @CurrentSpace() space: Space,
    @CurrentUser() user: ClinicUser,
    @Param('id', ParseUUIDPipe) id: string,
  ) {
    assertMedical(user);
    return this.labResults.list(db, space.id, id);
  }

  @Activity('patient.lab_result', 'patient')
  @Post(':id/lab-results')
  addLabResult(
    @Clinic() { db }: ClinicContext,
    @CurrentSpace() space: Space,
    @CurrentUser() user: ClinicUser,
    @Param('id', ParseUUIDPipe) id: string,
    @Body() dto: LabResultDto,
  ) {
    // The desk enters results too (Salle d'attente › Bilan), like the constantes.
    return this.labResults.create(db, space.id, id, dto, user.id);
  }

  @Activity('patient.lab_result_delete', 'patient')
  @Delete(':id/lab-results/:resultId')
  removeLabResult(
    @Clinic() { db }: ClinicContext,
    @CurrentSpace() space: Space,
    @CurrentUser() user: ClinicUser,
    @Param('id', ParseUUIDPipe) id: string,
    @Param('resultId', ParseUUIDPipe) resultId: string,
  ) {
    return this.labResults.remove(db, space.id, id, resultId, user);
  }

  /** Cycle glycémique: the days the patient wrote down, newest first (the whole team, like the constantes). */
  @Get(':id/glycemia')
  listGlycemia(
    @Clinic() { db }: ClinicContext,
    @CurrentSpace() space: Space,
    @Param('id', ParseUUIDPipe) id: string,
  ) {
    return this.glycemia.list(db, space.id, id);
  }

  @Activity('patient.glycemia', 'patient', { hourly: true })
  @Put(':id/glycemia/:day')
  saveGlycemia(
    @Clinic() { db }: ClinicContext,
    @CurrentSpace() space: Space,
    @CurrentUser() user: ClinicUser,
    @Param('id', ParseUUIDPipe) id: string,
    @Param('day') day: string,
    @Body() dto: GlycemiaDayDto,
  ) {
    return this.glycemia.save(db, space.id, id, day, dto, user.id);
  }

  @Activity('patient.glycemia_delete', 'patient')
  @Delete(':id/glycemia/:day')
  removeGlycemia(
    @Clinic() { db }: ClinicContext,
    @CurrentSpace() space: Space,
    @CurrentUser() user: ClinicUser,
    @Param('id', ParseUUIDPipe) id: string,
    @Param('day') day: string,
  ) {
    return this.glycemia.remove(db, space.id, id, day, user);
  }

  /** The permanent note alone (autosaved from the dossier). */
  @Activity('patient.medical_update', 'patient', { hourly: true })
  @Put(':id/permanent-note')
  savePermanentNote(
    @Clinic() { db }: ClinicContext,
    @CurrentSpace() space: Space,
    @CurrentUser() user: ClinicUser,
    @Param('id', ParseUUIDPipe) id: string,
    @Body() dto: PermanentNoteDto,
  ) {
    assertMedical(user);
    return this.patients.savePermanentNote(db, space.id, id, dto.permanentNote ?? null, user.id);
  }

  /** The antécédents note alone (autosaved from the dossier): the structured profile is left as is. */
  @Activity('patient.medical_update', 'patient', { hourly: true })
  @Put(':id/antecedents')
  saveAntecedents(
    @Clinic() { db }: ClinicContext,
    @CurrentSpace() space: Space,
    @CurrentUser() user: ClinicUser,
    @Param('id', ParseUUIDPipe) id: string,
    @Body() dto: AntecedentsDto,
  ) {
    assertMedical(user);
    return this.patients.saveAntecedents(db, space.id, id, dto.antecedents ?? null, user.id);
  }
}
