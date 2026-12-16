import type { Pool, PoolClient } from '@neondatabase/serverless';
import {
  ConflictException,
  ForbiddenException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import { moroccoDay } from '@cabinova/morocco-time';
import type { ClinicUser } from '../auth/auth.types.js';
import { assertCan, can, ROLE_LABELS } from '../auth/roles.js';
import type { PayRunStatusDto, PayslipDto } from './dto.js';
import { cnssOf, payslipTotals } from './payslip-totals.js';

const MONTHS = [
  'janvier',
  'février',
  'mars',
  'avril',
  'mai',
  'juin',
  'juillet',
  'août',
  'septembre',
  'octobre',
  'novembre',
  'décembre',
];
const monthLabel = (r: { year: number; month: number }) =>
  `${MONTHS[r.month - 1]} ${r.year}`;

type RunStatus = 'draft' | 'validated' | 'paid';

const notFound = () =>
  new NotFoundException({
    code: 'PAYROLL_NOT_FOUND',
    message: 'Mois de paie introuvable.',
  });
const locked = () =>
  new ConflictException({
    code: 'PAYROLL_LOCKED',
    message: 'Ce mois est validé : rouvrez-le pour modifier les salaires.',
  });

type ItemRow = {
  id: string;
  type: string;
  label: string;
  quantity: number | null;
  amount: number;
};

type PayslipRow = {
  id: string;
  userId: string;
  name: string;
  role: string;
  jobTitle: string | null;
  space: string | null;
  cnssNumber: string | null;
  cin: string | null;
  hireDate: string | null;
  baseSalary: number;
  cnss: number;
  incomeTax: number;
  note: string | null;
  items: ItemRow[];
};

const PAYSLIP = `
  s.id, s.user_id as "userId", u.name, u.role, p.job_title as "jobTitle",
  sp.name as space, p.cnss_number as "cnssNumber", p.cin,
  to_char(p.hire_date, 'YYYY-MM-DD') as "hireDate",
  s.base_salary as "baseSalary", s.cnss, s.income_tax as "incomeTax", s.note,
  coalesce((select json_agg(json_build_object(
              'id', i.id, 'type', i.type, 'label', i.label,
              'quantity', i.quantity::float8, 'amount', i.amount)
            order by i.position, i.id)
       from payslip_items i where i.payslip_id = s.id), '[]') as items`;
const PAYSLIP_FROM = `payslips s
  join users u on u.id = s.user_id
  left join employee_profiles p on p.user_id = s.user_id
  left join spaces sp on sp.id = p.space_id`;

/** A payslip with its gross, net and the sums of its items. */
const payslipOut = ({ role, jobTitle, ...s }: PayslipRow) => ({
  ...s,
  // The job on the payslip: the HR file's, else the role.
  position: jobTitle ?? ROLE_LABELS[role] ?? role,
  ...payslipTotals(s),
});

/** Active members with an HR file: the ones a pay run covers. */
const PAYABLE = `select u.id from users u
  join employee_profiles p on p.user_id = u.id where u.active`;

/**
 * Gestion de salaire: one pay run a month (draft → validated → paid), a
 * payslip per employee. CNSS and income tax are typed by whoever does the
 * payroll (prefilled from the previous payslip, else the HR file); gross
 * and net are computed. Amounts in centimes.
 */
@Injectable()
export class PayrollService {
  /** Every month, newest first, with its totals. */
  async list(db: Pool, user: ClinicUser) {
    assertCan(user, 'payroll');
    const { rows } = await db.query(
      `select r.id, r.year, r.month, r.status, r.validated_at as "validatedAt",
              to_char(r.paid_on, 'YYYY-MM-DD') as "paidOn",
              count(s.id)::int as employees,
              coalesce(sum(s.gross), 0)::int as gross,
              coalesce(sum(s.net), 0)::int as net,
              coalesce(sum(s.cnss), 0)::int as cnss,
              coalesce(sum(s.income_tax), 0)::int as "incomeTax"
         from pay_runs r left join payslips s on s.run_id = r.id
        group by r.id
        order by r.year desc, r.month desc`,
    );
    return rows;
  }

  /**
   * Opens a month: a payslip for every active employee with an HR file, at
   * their base salary, CNSS and income tax from their previous payslip (else the file).
   */
  async create(db: Pool, user: ClinicUser, year: number, month: number) {
    assertCan(user, 'payroll');
    return this.tx(db, async (client) => {
      const { rows } = await client.query<{ id: string }>(
        `insert into pay_runs (year, month, created_by) values ($1, $2, $3)
         on conflict (year, month) do nothing returning id`,
        [year, month, user.id],
      );
      if (!rows[0]) {
        const label = monthLabel({ year, month });
        throw new ConflictException({
          code: 'PAYROLL_EXISTS',
          params: { month: label },
          message: `La paie de ${label} existe déjà.`,
        });
      }
      await this.addMissing(client, rows[0].id);
      return { id: rows[0].id };
    });
  }

  /** A draft month: adds the employees who have no payslip yet (hired since). */
  async sync(db: Pool, user: ClinicUser, id: string) {
    assertCan(user, 'payroll');
    return this.tx(db, async (client) => {
      const run = await this.find(client, id, true);
      if (run.status !== 'draft') throw locked();
      return { added: await this.addMissing(client, id) };
    });
  }

  private async addMissing(client: PoolClient, runId: string) {
    const { rows: todo } = await client.query<{
      id: string;
      salary: number | null;
      cnssRate: number | null;
      incomeTax: number | null;
    }>(
      `select u.id, p.salary, p.cnss_rate::float8 as "cnssRate", p.income_tax as "incomeTax"
         from users u join employee_profiles p on p.user_id = u.id
        where u.active
          and not exists (select 1 from payslips s where s.run_id = $1 and s.user_id = u.id)`,
      [runId],
    );
    if (!todo.length) return 0;
    // Each one's last payslip: CNSS and income tax rarely change from a month to the next.
    const { rows: previous } = await client.query<{
      userId: string;
      cnss: number;
      incomeTax: number;
    }>(
      `select distinct on (s.user_id) s.user_id as "userId", s.cnss, s.income_tax as "incomeTax"
         from payslips s join pay_runs r on r.id = s.run_id
        where s.user_id = any($1) and s.run_id <> $2
        order by s.user_id, r.year desc, r.month desc`,
      [todo.map((e) => e.id), runId],
    );
    for (const e of todo) {
      const base = e.salary ?? 0;
      const prev = previous.find((p) => p.userId === e.id);
      const cnss = prev ? prev.cnss : cnssOf(base, e.cnssRate ?? 0);
      const incomeTax = prev ? prev.incomeTax : (e.incomeTax ?? 0);
      const t = payslipTotals({ baseSalary: base, cnss, incomeTax, items: [] });
      await client.query(
        `insert into payslips (run_id, user_id, base_salary, cnss, income_tax, gross, net)
         values ($1, $2, $3, $4, $5, $6, $7)`,
        [runId, e.id, base, cnss, incomeTax, t.gross, t.net],
      );
    }
    return todo.length;
  }

  /** A month with its payslips, totals and what still needs looking at. */
  async get(db: Pool, user: ClinicUser, id: string) {
    assertCan(user, 'payroll');
    const { rows } = await db.query<{
      id: string;
      year: number;
      month: number;
      status: RunStatus;
      validatedAt: Date | null;
      validatedBy: string | null;
      paidOn: string | null;
    }>(
      `select r.id, r.year, r.month, r.status, r.validated_at as "validatedAt",
              v.name as "validatedBy", to_char(r.paid_on, 'YYYY-MM-DD') as "paidOn"
         from pay_runs r left join users v on v.id = r.validated_by
        where r.id = $1`,
      [id],
    );
    const run = rows[0];
    if (!run) throw notFound();
    const [{ rows: slips }, missing] = await Promise.all([
      db.query<PayslipRow>(
        `select ${PAYSLIP} from ${PAYSLIP_FROM} where s.run_id = $1 order by u.name`,
        [id],
      ),
      run.status === 'draft'
        ? db.query<{ count: number }>(
            `select count(*)::int as count from (${PAYABLE}) e
              where not exists (select 1 from payslips s where s.run_id = $1 and s.user_id = e.id)`,
            [id],
          )
        : null,
    ]);
    const payslips = slips.map(payslipOut);
    const sum = (
      k: 'gross' | 'net' | 'cnss' | 'incomeTax' | 'bonuses' | 'overtime' | 'absences' | 'advances',
    ) => payslips.reduce((s, p) => s + p[k], 0);
    return {
      ...run,
      payslips,
      totals: {
        employees: payslips.length,
        gross: sum('gross'),
        net: sum('net'),
        cnss: sum('cnss'),
        incomeTax: sum('incomeTax'),
        bonuses: sum('bonuses'),
        overtime: sum('overtime'),
        absences: sum('absences'),
        advances: sum('advances'),
      },
      // « Avant de valider »
      checks: {
        noSalary: payslips.filter((p) => p.baseSalary <= 0).length,
        noCnss: payslips.filter((p) => !p.cnssNumber).length,
        negativeNet: payslips.filter((p) => p.net < 0).length,
        missing: missing?.rows[0].count ?? 0,
      },
    };
  }

  /** Edits a payslip of a draft month: base, CNSS, income tax, the month's items. */
  async updatePayslip(db: Pool, user: ClinicUser, id: string, dto: PayslipDto) {
    assertCan(user, 'payroll');
    const t = payslipTotals(dto);
    await this.tx(db, async (client) => {
      const { rows } = await client.query<{ status: RunStatus }>(
        `select r.status from payslips s join pay_runs r on r.id = s.run_id
          where s.id = $1 for update of r`,
        [id],
      );
      if (!rows[0]) {
        throw new NotFoundException({
          code: 'PAYSLIP_NOT_FOUND',
          message: 'Bulletin introuvable.',
        });
      }
      if (rows[0].status !== 'draft') throw locked();
      await client.query('delete from payslip_items where payslip_id = $1', [id]);
      for (const [position, item] of dto.items.entries()) {
        await client.query(
          `insert into payslip_items (payslip_id, type, label, quantity, amount, position)
           values ($1, $2, $3, $4, $5, $6)`,
          [id, item.type, item.label, item.quantity ?? null, item.amount, position],
        );
      }
      await client.query(
        `update payslips set base_salary = $2, cnss = $3, income_tax = $4,
                gross = $5, net = $6, note = $7, updated_at = now()
          where id = $1`,
        [id, dto.baseSalary, dto.cnss, dto.incomeTax, t.gross, t.net, dto.note ?? null],
      );
    });
    const { rows } = await db.query<PayslipRow>(
      `select ${PAYSLIP} from ${PAYSLIP_FROM} where s.id = $1`,
      [id],
    );
    return payslipOut(rows[0]);
  }

  /**
   * validate: locks the month (payslips visible to the staff); pay: paid
   * that day; reopen: back to draft.
   */
  async setStatus(db: Pool, user: ClinicUser, id: string, dto: PayRunStatusDto) {
    assertCan(user, 'payroll');
    return this.tx(db, async (client) => {
      const run = await this.find(client, id, true);
      if (dto.action === 'validate') {
        if (run.status !== 'draft') throw locked();
        const { rows } = await client.query<{ total: number; negative: number }>(
          `select count(*)::int as total, count(*) filter (where net < 0)::int as negative
             from payslips where run_id = $1`,
          [id],
        );
        if (!rows[0].total) {
          throw new ConflictException({
            code: 'PAYROLL_EMPTY',
            message: 'Ce mois n’a aucun bulletin.',
          });
        }
        if (rows[0].negative) {
          throw new ConflictException({
            code: 'PAYROLL_NEGATIVE_NET',
            message: 'Un salaire net est négatif : corrigez-le avant de valider.',
          });
        }
        await client.query(
          `update pay_runs set status = 'validated', validated_at = now(), validated_by = $2,
                  updated_at = now() where id = $1`,
          [id, user.id],
        );
      } else if (dto.action === 'pay') {
        if (run.status === 'draft') {
          throw new ConflictException({
            code: 'PAYROLL_NOT_VALIDATED',
            message: 'Validez le mois avant de le marquer payé.',
          });
        }
        await client.query(
          `update pay_runs set status = 'paid', paid_on = $2, updated_at = now() where id = $1`,
          [id, dto.paidOn ?? moroccoDay()],
        );
      } else {
        await client.query(
          `update pay_runs set status = 'draft', validated_at = null, validated_by = null,
                  paid_on = null, updated_at = now() where id = $1`,
          [id],
        );
      }
      return { id, month: monthLabel(run) };
    });
  }

  /** Only a draft month can be deleted (its payslips go with it). */
  async remove(db: Pool, user: ClinicUser, id: string) {
    assertCan(user, 'payroll');
    return this.tx(db, async (client) => {
      const run = await this.find(client, id, true);
      if (run.status !== 'draft') throw locked();
      await client.query('delete from pay_runs where id = $1', [id]);
      return { deleted: true, month: monthLabel(run) };
    });
  }

  /** Mes bulletins: one's own payslips, once their month is validated. */
  async mine(db: Pool, user: ClinicUser) {
    const { rows } = await db.query<{
      id: string;
      year: number;
      month: number;
      status: RunStatus;
      paidOn: string | null;
      gross: number;
      net: number;
      cnss: number;
      incomeTax: number;
    }>(
      `select s.id, r.year, r.month, r.status, to_char(r.paid_on, 'YYYY-MM-DD') as "paidOn",
              s.gross, s.net, s.cnss, s.income_tax as "incomeTax"
         from payslips s join pay_runs r on r.id = s.run_id
        where s.user_id = $1 and r.status <> 'draft'
        order by r.year desc, r.month desc`,
      [user.id],
    );
    const year = Number(moroccoDay().slice(0, 4));
    const thisYear = rows.filter((r) => r.year === year);
    const sum = (k: 'gross' | 'net' | 'cnss' | 'incomeTax') =>
      thisYear.reduce((s, r) => s + r[k], 0);
    return {
      payslips: rows,
      // Year to date (calendar year), like a payslip's cumulative column.
      yearToDate: {
        year,
        gross: sum('gross'),
        net: sum('net'),
        cnss: sum('cnss'),
        incomeTax: sum('incomeTax'),
      },
    };
  }

  /** One payslip, to print: the payroll any; a member their own once validated. */
  async payslip(db: Pool, user: ClinicUser, id: string) {
    const { rows } = await db.query<
      PayslipRow & { year: number; month: number; status: RunStatus; paidOn: string | null }
    >(
      `select ${PAYSLIP}, r.year, r.month, r.status, to_char(r.paid_on, 'YYYY-MM-DD') as "paidOn"
         from ${PAYSLIP_FROM} join pay_runs r on r.id = s.run_id
        where s.id = $1`,
      [id],
    );
    const row = rows[0];
    const manager = can(user, 'payroll');
    if (!row || (!manager && row.userId !== user.id)) {
      throw new NotFoundException({
        code: 'PAYSLIP_NOT_FOUND',
        message: 'Bulletin introuvable.',
      });
    }
    if (!manager && row.status === 'draft') {
      throw new ForbiddenException({
        code: 'PAYSLIP_NOT_VALIDATED',
        message: 'Ce bulletin n’est pas encore validé.',
      });
    }
    const { rows: cabinet } = await db.query<{
      name: string;
      legalName: string | null;
      address: string | null;
      city: string | null;
      phone: string | null;
    }>(
      `select name, legal_name as "legalName", address, city, phone
         from clinic_settings where id = 1`,
    );
    const { year, month, status, paidOn, ...slip } = row;
    return { ...payslipOut(slip), year, month, status, paidOn, cabinet: cabinet[0] };
  }

  private async find(client: PoolClient | Pool, id: string, lock = false) {
    const { rows } = await client.query<{
      id: string;
      year: number;
      month: number;
      status: RunStatus;
    }>(
      `select id, year, month, status from pay_runs where id = $1${lock ? ' for update' : ''}`,
      [id],
    );
    if (!rows[0]) throw notFound();
    return rows[0];
  }

  private async tx<T>(db: Pool, fn: (client: PoolClient) => Promise<T>) {
    const client = await db.connect();
    try {
      await client.query('begin');
      const result = await fn(client);
      await client.query('commit');
      return result;
    } catch (err) {
      await client.query('rollback');
      throw err;
    } finally {
      client.release();
    }
  }
}
