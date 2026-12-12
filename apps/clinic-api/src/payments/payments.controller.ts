import {
  Body,
  Controller,
  Get,
  HttpCode,
  Param,
  ParseUUIDPipe,
  Post,
  Put,
  Query,
  UseGuards,
} from '@nestjs/common';
import { assertCan, can } from '../auth/roles.js';
import { Activity } from '../activity/activity.decorator.js';
import type { ClinicUser } from '../auth/auth.types.js';
import { CurrentUser } from '../auth/decorators.js';
import {
  AccessibleSpaces,
  CurrentSpace,
  SpaceGuard,
} from '../spaces/space.guard.js';
import type { Space } from '../spaces/spaces.service.js';
import { Clinic } from '../tenancy/decorators.js';
import type { ClinicContext } from '../tenancy/tenancy.service.js';
import {
  CancelPaymentDto,
  CashCloseDto,
  CheckoutDto,
  MutuelleDto,
  PaymentsQuery,
  RefundDto,
} from './dto.js';
import { PaymentsService } from './payments.service.js';

/**
 * Encaissements in the current space: a visit's account and checkout,
 * receipts, cancellations, refunds, the desk's day and its close; the
 * owner's history and closes across spaces.
 */
@UseGuards(SpaceGuard)
@Controller()
export class PaymentsController {
  constructor(private readonly payments: PaymentsService) {}

  @Get('appointments/:id/account')
  account(
    @Clinic() { db }: ClinicContext,
    @CurrentSpace() space: Space,
    @Param('id', ParseUUIDPipe) id: string,
  ) {
    return this.payments.account(db, space.id, id);
  }

  @Activity('payment.checkout', 'appointment')
  @Post('appointments/:id/checkout')
  @HttpCode(200)
  checkout(
    @Clinic() { db }: ClinicContext,
    @CurrentUser() user: ClinicUser,
    @CurrentSpace() space: Space,
    @Param('id', ParseUUIDPipe) id: string,
    @Body() dto: CheckoutDto,
  ) {
    // The acts alone (the dossier's Prix tab) need no right to take money.
    if (dto.payment) assertCan(user, 'collect');
    return this.payments.checkout(db, user, space.id, id, dto);
  }

  /**
   * Mutuelle Oui / Non on a charged visit, even once paid (the feuille de
   * soins comes later). A Oui is the doctor's to take back.
   */
  @Activity('payment.mutuelle', 'appointment')
  @Put('appointments/:id/mutuelle')
  setMutuelle(
    @Clinic() { db }: ClinicContext,
    @CurrentUser() user: ClinicUser,
    @CurrentSpace() space: Space,
    @Param('id', ParseUUIDPipe) id: string,
    @Body() dto: MutuelleDto,
  ) {
    return this.payments.setMutuelle(db, user, space.id, id, dto.mutuelle);
  }

  @Get('patients/:id/account')
  patientAccount(
    @Clinic() { db }: ClinicContext,
    @CurrentSpace() space: Space,
    @Param('id', ParseUUIDPipe) id: string,
  ) {
    return this.payments.patientAccount(db, space.id, id);
  }

  @Activity('payment.cancel', 'payment')
  @Post('payments/:id/cancel')
  @HttpCode(200)
  cancel(
    @Clinic() { db }: ClinicContext,
    @CurrentUser() user: ClinicUser,
    @CurrentSpace() space: Space,
    @Param('id', ParseUUIDPipe) id: string,
    @Body() dto: CancelPaymentDto,
  ) {
    return this.payments.cancel(db, user, space.id, id, dto.reason);
  }

  @Activity('payment.refund', 'charge')
  @Post('charges/:id/refunds')
  @HttpCode(200)
  refund(
    @Clinic() { db }: ClinicContext,
    @CurrentUser() user: ClinicUser,
    @CurrentSpace() space: Space,
    @Param('id', ParseUUIDPipe) id: string,
    @Body() dto: RefundDto,
  ) {
    return this.payments.refund(db, user, space.id, id, dto);
  }

  @Get('payments/:id/receipt')
  receipt(
    @Clinic() { db }: ClinicContext,
    @AccessibleSpaces() spaces: Space[],
    @Param('id', ParseUUIDPipe) id: string,
  ) {
    return this.payments.receipt(db, spaces, id);
  }

  @Get('cashier/today')
  desk(
    @Clinic() { db }: ClinicContext,
    @CurrentUser() user: ClinicUser,
    @CurrentSpace() space: Space,
  ) {
    // The day's figures: the responsible doctor only (the desk counts the cash blind).
    return this.payments.desk(db, space.id, can(user, 'cashReports'));
  }

  @Activity('cashier.close')
  @Post('cashier/close')
  @HttpCode(200)
  close(
    @Clinic() { db }: ClinicContext,
    @CurrentUser() user: ClinicUser,
    @CurrentSpace() space: Space,
    @Body() dto: CashCloseDto,
  ) {
    assertCan(user, 'cashClose');
    return this.payments.close(db, user, space.id, dto);
  }

  @Get('payments')
  history(
    @Clinic() { db }: ClinicContext,
    @CurrentUser() user: ClinicUser,
    @AccessibleSpaces() spaces: Space[],
    @Query() query: PaymentsQuery,
  ) {
    return this.payments.history(db, user, spaces, query);
  }

  @Get('cashier/closes')
  closes(
    @Clinic() { db }: ClinicContext,
    @CurrentUser() user: ClinicUser,
    @AccessibleSpaces() spaces: Space[],
    @Query() query: PaymentsQuery,
  ) {
    return this.payments.closes(db, user, spaces, query);
  }
}
