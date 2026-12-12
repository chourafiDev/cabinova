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
  UseGuards,
} from '@nestjs/common';
import type { ClinicUser } from '../auth/auth.types.js';
import { CurrentUser } from '../auth/decorators.js';
import { assertCan } from '../auth/roles.js';
import { AccessibleSpaces, CurrentSpace, SpaceGuard } from '../spaces/space.guard.js';
import type { Space } from '../spaces/spaces.service.js';
import { Clinic } from '../tenancy/decorators.js';
import type { ClinicContext } from '../tenancy/tenancy.service.js';
import {
  ExpenseDto,
  ExpensesQuery,
  ExpenseTypeDto,
  RecordRecurringDto,
  RecurringActiveDto,
  RecurringExpenseDto,
  ResultQuery,
} from './dto.js';
import { ExpensesService } from './expenses.service.js';
import { periodResult } from './result.js';

/**
 * Charges du cabinet (Charges page), for members with the Charges right
 * (the responsible doctor by default). A new charge goes to the current
 * space; lists cover the spaces this person may enter.
 */
@UseGuards(SpaceGuard)
@Controller()
export class ExpensesController {
  constructor(private readonly expenses: ExpensesService) {}

  /** Statistiques › Résultat: received minus charges, month by month. */
  @Get('reports/result')
  result(
    @Clinic() { db }: ClinicContext,
    @CurrentUser() user: ClinicUser,
    @AccessibleSpaces() spaces: Space[],
    @Query() query: ResultQuery,
  ) {
    assertCan(user, 'expenses');
    return periodResult(db, spaces, query);
  }

  // Types

  @Get('expense-types')
  types(@Clinic() { db }: ClinicContext, @CurrentUser() user: ClinicUser) {
    assertCan(user, 'expenses');
    return this.expenses.types(db);
  }

  @Post('expense-types')
  createType(
    @Clinic() { db }: ClinicContext,
    @CurrentUser() user: ClinicUser,
    @Body() dto: ExpenseTypeDto,
  ) {
    assertCan(user, 'expenses');
    return this.expenses.createType(db, dto);
  }

  @Put('expense-types/:id')
  updateType(
    @Clinic() { db }: ClinicContext,
    @CurrentUser() user: ClinicUser,
    @Param('id', ParseUUIDPipe) id: string,
    @Body() dto: ExpenseTypeDto,
  ) {
    assertCan(user, 'expenses');
    return this.expenses.updateType(db, id, dto);
  }

  @Delete('expense-types/:id')
  removeType(
    @Clinic() { db }: ClinicContext,
    @CurrentUser() user: ClinicUser,
    @Param('id', ParseUUIDPipe) id: string,
  ) {
    assertCan(user, 'expenses');
    return this.expenses.removeType(db, id);
  }

  // Charges

  @Get('expenses')
  list(
    @Clinic() { db }: ClinicContext,
    @CurrentUser() user: ClinicUser,
    @AccessibleSpaces() spaces: Space[],
    @Query() query: ExpensesQuery,
  ) {
    assertCan(user, 'expenses');
    return this.expenses.list(db, spaces, query);
  }

  @Post('expenses')
  create(
    @Clinic() { db }: ClinicContext,
    @CurrentUser() user: ClinicUser,
    @CurrentSpace() space: Space,
    @Body() dto: ExpenseDto,
  ) {
    assertCan(user, 'expenses');
    return this.expenses.create(db, space.id, user.id, dto);
  }

  @Put('expenses/:id')
  update(
    @Clinic() { db }: ClinicContext,
    @CurrentUser() user: ClinicUser,
    @AccessibleSpaces() spaces: Space[],
    @Param('id', ParseUUIDPipe) id: string,
    @Body() dto: ExpenseDto,
  ) {
    assertCan(user, 'expenses');
    return this.expenses.update(db, spaces, id, dto);
  }

  @Delete('expenses/:id')
  remove(
    @Clinic() { db }: ClinicContext,
    @CurrentUser() user: ClinicUser,
    @AccessibleSpaces() spaces: Space[],
    @Param('id', ParseUUIDPipe) id: string,
  ) {
    assertCan(user, 'expenses');
    return this.expenses.remove(db, spaces, id);
  }

  // Recurring charges

  @Get('recurring-expenses')
  recurring(
    @Clinic() { db }: ClinicContext,
    @CurrentUser() user: ClinicUser,
    @AccessibleSpaces() spaces: Space[],
  ) {
    assertCan(user, 'expenses');
    return this.expenses.recurring(db, spaces);
  }

  /** « À enregistrer »: every month due and not recorded yet. */
  @Get('recurring-expenses/dues')
  dues(
    @Clinic() { db }: ClinicContext,
    @CurrentUser() user: ClinicUser,
    @AccessibleSpaces() spaces: Space[],
  ) {
    assertCan(user, 'expenses');
    return this.expenses.dues(db, spaces);
  }

  @Post('recurring-expenses')
  createRecurring(
    @Clinic() { db }: ClinicContext,
    @CurrentUser() user: ClinicUser,
    @CurrentSpace() space: Space,
    @Body() dto: RecurringExpenseDto,
  ) {
    assertCan(user, 'expenses');
    return this.expenses.createRecurring(db, space.id, user.id, dto);
  }

  @Put('recurring-expenses/:id')
  updateRecurring(
    @Clinic() { db }: ClinicContext,
    @CurrentUser() user: ClinicUser,
    @AccessibleSpaces() spaces: Space[],
    @Param('id', ParseUUIDPipe) id: string,
    @Body() dto: RecurringExpenseDto,
  ) {
    assertCan(user, 'expenses');
    return this.expenses.updateRecurring(db, spaces, id, dto);
  }

  @Put('recurring-expenses/:id/active')
  setActive(
    @Clinic() { db }: ClinicContext,
    @CurrentUser() user: ClinicUser,
    @AccessibleSpaces() spaces: Space[],
    @Param('id', ParseUUIDPipe) id: string,
    @Body() dto: RecurringActiveDto,
  ) {
    assertCan(user, 'expenses');
    return this.expenses.setRecurringActive(db, spaces, id, dto.active);
  }

  @Delete('recurring-expenses/:id')
  removeRecurring(
    @Clinic() { db }: ClinicContext,
    @CurrentUser() user: ClinicUser,
    @AccessibleSpaces() spaces: Space[],
    @Param('id', ParseUUIDPipe) id: string,
  ) {
    assertCan(user, 'expenses');
    return this.expenses.removeRecurring(db, spaces, id);
  }

  /** Records one month of a recurring charge. */
  @Post('recurring-expenses/:id/record')
  @HttpCode(200)
  record(
    @Clinic() { db }: ClinicContext,
    @CurrentUser() user: ClinicUser,
    @AccessibleSpaces() spaces: Space[],
    @Param('id', ParseUUIDPipe) id: string,
    @Body() dto: RecordRecurringDto,
  ) {
    assertCan(user, 'expenses');
    return this.expenses.record(db, spaces, user.id, id, dto);
  }
}
