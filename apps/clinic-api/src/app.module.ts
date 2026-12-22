import {
  type MiddlewareConsumer,
  Module,
  type NestModule,
} from '@nestjs/common';
import { ExpensesController } from './expenses/expenses.controller.js';
import { ExpensesService } from './expenses/expenses.service.js';
import { EmployeesController, PayrollController } from './hr/hr.controller.js';
import { EmployeesService } from './hr/employees.service.js';
import { PayrollService } from './hr/payroll.service.js';
import { ConfigModule } from '@nestjs/config';
import { APP_GUARD, APP_INTERCEPTOR } from '@nestjs/core';
import { ActivityController } from './activity/activity.controller.js';
import { ActivityInterceptor } from './activity/activity.interceptor.js';
import { ActivityService } from './activity/activity.service.js';
import { ThrottlerGuard, ThrottlerModule } from '@nestjs/throttler';
import { AppointmentsController } from './appointments/appointments.controller.js';
import { AppointmentsService } from './appointments/appointments.service.js';
import { TwoFactorService } from './auth/two-factor.service.js';
import { AuthController } from './auth/auth.controller.js';
import { SessionGuard } from './auth/auth.guard.js';
import { BillingController } from './billing/billing.controller.js';
import { QuotesService } from './billing/quotes.service.js';
import { AuthService } from './auth/auth.service.js';
import { ClinicController } from './clinic/clinic.controller.js';
import { ClinicService } from './clinic/clinic.service.js';
import { DashboardController } from './dashboard/dashboard.controller.js';
import { DashboardService } from './dashboard/dashboard.service.js';
import { validateEnv } from './config/env.js';
import { ConsultationsController } from './consultations/consultations.controller.js';
import { ConsultationsService } from './consultations/consultations.service.js';
import { ClosuresController } from './closures/closures.controller.js';
import { ClosuresService } from './closures/closures.service.js';
import { PatientSourcesController } from './patient-sources/patient-sources.controller.js';
import { CoveragesController } from './coverages/coverages.controller.js';
import { AppointmentMotifsController } from './appointment-motifs/appointment-motifs.controller.js';
import { PhrasesController } from './phrases/phrases.controller.js';
import {
  CertificateModelsController,
  CertificatesController,
} from './certificates/certificates.controller.js';
import { CertificatesService } from './certificates/certificates.service.js';
import {
  LabRequestModelsController,
  LabRequestsController,
} from './lab-requests/lab-requests.controller.js';
import { LabRequestsService } from './lab-requests/lab-requests.service.js';
import { DocumentModelsController } from './document-models/document-models.controller.js';
import { DocumentModelsService } from './document-models/document-models.service.js';
import { LetterheadsController } from './letterheads/letterheads.controller.js';
import { LetterheadsService } from './letterheads/letterheads.service.js';
import { LettersController } from './letters/letters.controller.js';
import { LettersService } from './letters/letters.service.js';
import { AlertsController, AlertsService } from './chat/alerts.js';
import { ChatController } from './chat/chat.controller.js';
import { ChatService } from './chat/chat.service.js';
import { DocumentsController } from './documents/documents.controller.js';
import { DocumentsService } from './documents/documents.service.js';
import { StorageService } from './documents/storage.service.js';
import { MedicationsController } from './medications/medications.controller.js';
import { MedicationsService } from './medications/medications.service.js';
import { PrescriptionsController } from './prescriptions/prescriptions.controller.js';
import { PrescriptionsService } from './prescriptions/prescriptions.service.js';
import { AssistantController } from './assistant/assistant.controller.js';
import { AssistantService } from './assistant/assistant.service.js';
import { DeepseekClient } from './assistant/deepseek.client.js';
import { AssistantTools } from './assistant/tools.js';
import { CatalogModule } from './database/catalog.module.js';
import { LabTestsController } from './lab-tests/lab-tests.controller.js';
import { AppointmentNotesController } from './patients/appointment-notes.controller.js';
import { FeaturesService } from './features/features.service.js';
import { MedicinesDbModule } from './database/medicines.module.js';
import { MailService } from './mail/mail.service.js';
import { GoogleConnectionService } from './meetings/google-connection.service.js';
import { IntegrationsController } from './meetings/integrations.controller.js';
import { MeetingsController } from './meetings/meetings.controller.js';
import { MeetingsService } from './meetings/meetings.service.js';
import { HealthController } from './health/health.controller.js';
import { NotificationsController } from './notifications/notifications.controller.js';
import { NotificationsService } from './notifications/notifications.service.js';
import { OnboardingController } from './onboarding/onboarding.controller.js';
import { OnboardingService } from './onboarding/onboarding.service.js';
import { ActsController } from './payments/acts.controller.js';
import { PaymentsController } from './payments/payments.controller.js';
import { PaymentsService } from './payments/payments.service.js';
import { PatientsController } from './patients/patients.controller.js';
import { PatientsService } from './patients/patients.service.js';
import { GlycemiaService } from './patients/glycemia.service.js';
import { LabResultsService } from './patients/lab-results.service.js';
import { VitalsService } from './patients/vitals.service.js';
import { CabinetService } from './settings/cabinet.service.js';
import { ReportsController } from './reports/reports.controller.js';
import { ReportsService } from './reports/reports.service.js';
import { SettingsController } from './settings/settings.controller.js';
import { SpaceGuard } from './spaces/space.guard.js';
import { SpacesController } from './spaces/spaces.controller.js';
import { SpacesService } from './spaces/spaces.service.js';
import { TeamController } from './team/team.controller.js';
import { TeamService } from './team/team.service.js';
import { TenancyMiddleware } from './tenancy/tenancy.middleware.js';
import { TenancyService } from './tenancy/tenancy.service.js';

// clinic-api: what a cabinet's staff use, at <subdomain>.cabinova.ma. Each
// request belongs to the cabinet of its host and only ever touches that
// cabinet's own database; the catalog is read for identity and offer.
@Module({
  imports: [
    ConfigModule.forRoot({
      isGlobal: true,
      validate: validateEnv,
      // Tests get their whole environment from their config, never .env.
      ignoreEnvFile: process.env.NODE_ENV === 'test',
    }),
    // Login and invitation routes are much stricter (@Throttle).
    ThrottlerModule.forRoot([{ ttl: 60_000, limit: 600 }]),
    CatalogModule,
    MedicinesDbModule,
  ],
  controllers: [
    HealthController,
    ActivityController,
    ClinicController,
    AuthController,
    BillingController,
    OnboardingController,
    NotificationsController,
    PatientsController,
    SpacesController,
    AppointmentsController,
    ClosuresController,
    ConsultationsController,
    PatientSourcesController,
    CoveragesController,
    LabTestsController,
    AppointmentNotesController,
    AppointmentMotifsController,
    PhrasesController,
    PrescriptionsController,
    MedicationsController,
    CertificatesController,
    LabRequestsController,
    LabRequestModelsController,
    LettersController,
    DocumentModelsController,
    LetterheadsController,
    DocumentsController,
    CertificateModelsController,
    ChatController,
    AlertsController,
    DashboardController,
    SettingsController,
    TeamController,
    ReportsController,
    ActsController,
    PaymentsController,
    ExpensesController,
    EmployeesController,
    PayrollController,
    MeetingsController,
    IntegrationsController,
    AssistantController,
  ],
  providers: [
    TenancyService,
    ActivityService,
    AuthService,
    TwoFactorService,
    ClinicService,
    OnboardingService,
    NotificationsService,
    PatientsService,
    VitalsService,
    LabResultsService,
    GlycemiaService,
    SpacesService,
    SpaceGuard,
    ExpensesService,
    EmployeesService,
    PayrollService,
    AppointmentsService,
    ClosuresService,
    ConsultationsService,
    PrescriptionsService,
    MedicationsService,
    CertificatesService,
    LabRequestsService,
    LettersService,
    DocumentModelsService,
    LetterheadsService,
    ChatService,
    AlertsService,
    DocumentsService,
    StorageService,
    DashboardService,
    CabinetService,
    MailService,
    QuotesService,
    TeamService,
    ReportsService,
    PaymentsService,
    GoogleConnectionService,
    MeetingsService,
    FeaturesService,
    DeepseekClient,
    AssistantTools,
    AssistantService,
    { provide: APP_GUARD, useClass: ThrottlerGuard },
    { provide: APP_GUARD, useClass: SessionGuard },
    { provide: APP_INTERCEPTOR, useClass: ActivityInterceptor },
  ],
})
export class AppModule implements NestModule {
  configure(consumer: MiddlewareConsumer) {
    // Google's return comes on one address for every cabinet (no subdomain).
    consumer
      .apply(TenancyMiddleware)
      .exclude('health', 'integrations/google/callback')
      .forRoutes('*path');
  }
}
