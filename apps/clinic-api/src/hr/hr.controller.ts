import {
  Body,
  Controller,
  Delete,
  Get,
  HttpCode,
  Param,
  ParseUUIDPipe,
  Patch,
  Post,
  Put,
} from '@nestjs/common';
import { Activity } from '../activity/activity.decorator.js';
import type { ClinicUser } from '../auth/auth.types.js';
import { CurrentUser } from '../auth/decorators.js';
import { Clinic } from '../tenancy/decorators.js';
import type { ClinicContext } from '../tenancy/tenancy.service.js';
import {
  CreateEmployeeDto,
  EmployeeActiveDto,
  EmployeeProfileDto,
  PayRunDto,
  PayRunStatusDto,
  PayslipDto,
} from './dto.js';
import { EmployeesService } from './employees.service.js';
import { PayrollService } from './payroll.service.js';

/** Gestion des employés (Employés right). */
@Controller('employees')
export class EmployeesController {
  constructor(private readonly employees: EmployeesService) {}

  @Get()
  list(@Clinic() { db }: ClinicContext, @CurrentUser() user: ClinicUser) {
    return this.employees.list(db, user);
  }

  @Activity('employee.create', 'member')
  @Post()
  create(
    @Clinic() { db }: ClinicContext,
    @CurrentUser() user: ClinicUser,
    @Body() dto: CreateEmployeeDto,
  ) {
    return this.employees.create(db, user, dto);
  }

  @Activity('employee.status', 'member')
  @Patch(':id/active')
  setActive(
    @Clinic() { db }: ClinicContext,
    @CurrentUser() user: ClinicUser,
    @Param('id', ParseUUIDPipe) id: string,
    @Body() dto: EmployeeActiveDto,
  ) {
    return this.employees.setActive(db, user, id, dto.active);
  }

  @Activity('employee.update', 'member')
  @Put(':id')
  update(
    @Clinic() { db }: ClinicContext,
    @CurrentUser() user: ClinicUser,
    @Param('id', ParseUUIDPipe) id: string,
    @Body() dto: EmployeeProfileDto,
  ) {
    return this.employees.update(db, user, id, dto);
  }
}

/** Gestion de salaire (Salaires right); « Mes bulletins » for everyone. */
@Controller('payroll')
export class PayrollController {
  constructor(private readonly payroll: PayrollService) {}

  @Get('runs')
  list(@Clinic() { db }: ClinicContext, @CurrentUser() user: ClinicUser) {
    return this.payroll.list(db, user);
  }

  @Activity('payroll.create', undefined, {
    detail: (req) => {
      const { year, month } = req.body as PayRunDto;
      return `${String(month).padStart(2, '0')}/${year}`;
    },
  })
  @Post('runs')
  create(
    @Clinic() { db }: ClinicContext,
    @CurrentUser() user: ClinicUser,
    @Body() dto: PayRunDto,
  ) {
    return this.payroll.create(db, user, dto.year, dto.month);
  }

  @Get('runs/:id')
  get(
    @Clinic() { db }: ClinicContext,
    @CurrentUser() user: ClinicUser,
    @Param('id', ParseUUIDPipe) id: string,
  ) {
    return this.payroll.get(db, user, id);
  }

  /** Adds the employees hired since the month was opened. */
  @Post('runs/:id/sync')
  @HttpCode(200)
  sync(
    @Clinic() { db }: ClinicContext,
    @CurrentUser() user: ClinicUser,
    @Param('id', ParseUUIDPipe) id: string,
  ) {
    return this.payroll.sync(db, user, id);
  }

  @Activity('payroll.status', undefined, {
    detail: (req) => (req.body as PayRunStatusDto).action,
  })
  @Post('runs/:id/status')
  @HttpCode(200)
  setStatus(
    @Clinic() { db }: ClinicContext,
    @CurrentUser() user: ClinicUser,
    @Param('id', ParseUUIDPipe) id: string,
    @Body() dto: PayRunStatusDto,
  ) {
    return this.payroll.setStatus(db, user, id, dto);
  }

  @Activity('payroll.delete')
  @Delete('runs/:id')
  remove(
    @Clinic() { db }: ClinicContext,
    @CurrentUser() user: ClinicUser,
    @Param('id', ParseUUIDPipe) id: string,
  ) {
    return this.payroll.remove(db, user, id);
  }

  @Put('payslips/:id')
  updatePayslip(
    @Clinic() { db }: ClinicContext,
    @CurrentUser() user: ClinicUser,
    @Param('id', ParseUUIDPipe) id: string,
    @Body() dto: PayslipDto,
  ) {
    return this.payroll.updatePayslip(db, user, id, dto);
  }

  @Get('payslips/:id')
  payslip(
    @Clinic() { db }: ClinicContext,
    @CurrentUser() user: ClinicUser,
    @Param('id', ParseUUIDPipe) id: string,
  ) {
    return this.payroll.payslip(db, user, id);
  }

  @Get('mine')
  mine(@Clinic() { db }: ClinicContext, @CurrentUser() user: ClinicUser) {
    return this.payroll.mine(db, user);
  }
}
