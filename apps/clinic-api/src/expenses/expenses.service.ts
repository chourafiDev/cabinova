import type { Pool } from '@neondatabase/serverless';
import {
  BadRequestException,
  ConflictException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import { today } from '../reports/period.js';
import type { Space } from '../spaces/spaces.service.js';
import type {
  ExpenseDto,
  ExpensesQuery,
  ExpenseTypeDto,
  RecordRecurringDto,
  RecurringExpenseDto,
} from './dto.js';
import { addMonths, dueDay, dueMonths, MAX_MONTHS, nextDue } from './due-months.js';

const PER_PAGE = 25;

const typeTaken = () =>
  new ConflictException({
    code: 'EXPENSE_TYPE_TAKEN',
    message: 'Un type de charge porte déjà ce nom.',
  });
const typeNotFound = () =>
  new NotFoundException({
    code: 'EXPENSE_TYPE_NOT_FOUND',
    message: 'Type de charge introuvable.',
  });
const notFound = () =>
  new NotFoundException({
    code: 'EXPENSE_NOT_FOUND',
    message: 'Charge introuvable.',
  });
const recurringNotFound = () =>
  new NotFoundException({
    code: 'RECURRING_EXPENSE_NOT_FOUND',
    message: 'Charge récurrente introuvable.',
  });

const isUniqueViolation = (err: unknown) =>
  (err as { code?: string }).code === '23505';

const EXPENSE = `
  e.id, e.payee, e.amount, to_char(e.paid_on, 'YYYY-MM-DD') as "paidOn", e.note,
  e.created_at as "createdAt", e.recurring_id is not null as recurring,
  json_build_object('id', t.id, 'name', t.name) as type,
  json_build_object('id', s.id, 'name', s.name) as space,
  u.name as "createdBy"`;
const EXPENSE_FROM = `expenses e
  join expense_types t on t.id = e.type_id
  join spaces s on s.id = e.space_id
  left join users u on u.id = e.created_by`;

const RECURRING = `
  r.id, r.payee, r.amount, r.day, to_char(r.starts_on, 'YYYY-MM') as "startMonth",
  r.note, r.active, r.created_at as "createdAt",
  json_build_object('id', t.id, 'name', t.name) as type,
  json_build_object('id', s.id, 'name', s.name) as space`;
const RECURRING_FROM = `recurring_expenses r
  join expense_types t on t.id = r.type_id
  join spaces s on s.id = r.space_id`;

type RecurringRow = {
  id: string;
  payee: string;
  amount: number;
  day: number;
  startMonth: string;
  note: string | null;
  active: boolean;
  createdAt: Date;
  type: { id: string; name: string };
  space: { id: string; name: string };
};

/** One month of a recurring charge still to record. */
export type DueExpense = {
  recurringId: string;
  month: string;
  dueOn: string;
  type: string;
  payee: string;
  amount: number;
  space: { id: string; name: string };
  /** Its due day is past (not today). */
  late: boolean;
};

/**
 * Charges du cabinet: what it spends (loyer, salaires, CNSS, eau…), each of
 * a type from one list for the whole cabinet, paid to someone on a day, in a
 * space. Recurring ones are set once (Loyer, 8 000 MAD, le 5 de chaque mois)
 * and each month due waits in « À enregistrer » until a charge records it.
 */
@Injectable()
export class ExpensesService {
  // ── Types ──────────────────────────────────────────────────────────────

  /** Every type, with how many charges use it. */
  async types(db: Pool) {
    const { rows } = await db.query(
      `select t.id, t.name, t.default_amount as "defaultAmount", t.created_at as "createdAt",
              (select count(*)::int from expenses e where e.type_id = t.id and e.deleted_at is null) as expenses,
              (select count(*)::int from recurring_expenses r where r.type_id = t.id) as recurring
         from expense_types t order by lower(t.name)`,
    );
    return rows;
  }

  async createType(db: Pool, dto: ExpenseTypeDto) {
    try {
      const { rows } = await db.query(
        `insert into expense_types (name, default_amount) values ($1, $2)
         returning id, name, default_amount as "defaultAmount"`,
        [dto.name, dto.defaultAmount ?? null],
      );
      return rows[0];
    } catch (err) {
      if (isUniqueViolation(err)) throw typeTaken();
      throw err;
    }
  }

  async updateType(db: Pool, id: string, dto: ExpenseTypeDto) {
    try {
      const { rows } = await db.query(
        `update expense_types set name = $2, default_amount = $3, updated_at = now()
          where id = $1 returning id, name, default_amount as "defaultAmount"`,
        [id, dto.name, dto.defaultAmount ?? null],
      );
      if (!rows[0]) throw typeNotFound();
      return rows[0];
    } catch (err) {
      if (isUniqueViolation(err)) throw typeTaken();
      throw err;
    }
  }

  /** Only a type no charge uses (deleted ones included: they keep their type). */
  async removeType(db: Pool, id: string) {
    try {
      const { rows } = await db.query<{ name: string }>(
        'delete from expense_types where id = $1 returning name',
        [id],
      );
      if (!rows[0]) throw typeNotFound();
      return rows[0];
    } catch (err) {
      if ((err as { code?: string }).code === '23503') {
        throw new ConflictException({
          code: 'EXPENSE_TYPE_IN_USE',
          message:
            'Des charges (ou des charges récurrentes) utilisent ce type : il ne peut pas être supprimé.',
        });
      }
      throw err;
    }
  }

  // ── Charges ────────────────────────────────────────────────────────────

  /** A page of charges (latest paid first), the filter's totals and the types to pick from. */
  async list(db: Pool, accessible: Space[], query: ExpensesQuery) {
    const { where, params } = this.where(accessible, query);
    const page = query.page ?? 1;
    const [rows, totals, top, types] = await Promise.all([
      db.query(
        `select ${EXPENSE} from ${EXPENSE_FROM} where ${where}
          order by e.paid_on desc, e.created_at desc
          limit ${PER_PAGE} offset ${(page - 1) * PER_PAGE}`,
        params,
      ),
      db.query<{ amount: string; count: string }>(
        `select coalesce(sum(e.amount), 0) as amount, count(*) as count
           from ${EXPENSE_FROM} where ${where}`,
        params,
      ),
      db.query<{ name: string; amount: string }>(
        `select t.name, sum(e.amount) as amount from ${EXPENSE_FROM} where ${where}
          group by t.id, t.name order by sum(e.amount) desc, t.name limit 1`,
        params,
      ),
      db.query(
        `select id, name, default_amount as "defaultAmount" from expense_types order by lower(name)`,
      ),
    ]);
    const count = Number(totals.rows[0].count);
    return {
      data: rows.rows,
      page,
      pageCount: Math.max(1, Math.ceil(count / PER_PAGE)),
      totals: {
        amount: Number(totals.rows[0].amount),
        count,
        top: top.rows[0]
          ? { name: top.rows[0].name, amount: Number(top.rows[0].amount) }
          : null,
      },
      types: types.rows,
    };
  }

  async create(db: Pool, spaceId: string, userId: string, dto: ExpenseDto) {
    await this.assertType(db, dto.typeId);
    const { rows } = await db.query<{ id: string }>(
      `insert into expenses (space_id, type_id, payee, amount, paid_on, note, created_by)
       values ($1, $2, $3, $4, $5, $6, $7) returning id`,
      [spaceId, dto.typeId, dto.payee, dto.amount, dto.paidOn, dto.note ?? null, userId],
    );
    return this.find(db, [spaceId], rows[0].id);
  }

  async update(db: Pool, accessible: Space[], id: string, dto: ExpenseDto) {
    await this.find(db, accessible.map((s) => s.id), id);
    await this.assertType(db, dto.typeId);
    await db.query(
      `update expenses set type_id = $2, payee = $3, amount = $4, paid_on = $5, note = $6,
              updated_at = now() where id = $1`,
      [id, dto.typeId, dto.payee, dto.amount, dto.paidOn, dto.note ?? null],
    );
    return this.find(db, accessible.map((s) => s.id), id);
  }

  /** Kept in the database (deleted_at), gone from the list and the totals; its month of a recurring charge is due again. */
  async remove(db: Pool, accessible: Space[], id: string) {
    const expense = await this.find(db, accessible.map((s) => s.id), id);
    await db.query(
      'update expenses set deleted_at = now(), updated_at = now() where id = $1',
      [id],
    );
    return expense;
  }

  // ── Recurring charges ──────────────────────────────────────────────────

  /** The recurring charges, each with its next due day and how many past months wait. */
  async recurring(db: Pool, accessible: Space[]) {
    const now = today();
    const { rows } = await db.query<RecurringRow>(
      `select ${RECURRING} from ${RECURRING_FROM}
        where r.space_id = any($1::uuid[])
        order by r.active desc, r.day, r.created_at`,
      [accessible.map((s) => s.id)],
    );
    const recorded = await this.recorded(db, rows.map((r) => r.id), now);
    return rows.map((r) => {
      const done = recorded.get(r.id) ?? new Set<string>();
      return {
        ...r,
        nextDue: r.active ? nextDue(r.startMonth, r.day, now, done) : null,
        pending: r.active
          ? dueMonths(r.startMonth, r.day, now).filter((m) => !done.has(m)).length
          : 0,
      };
    });
  }

  /** Every month due by today and not recorded: oldest first. */
  async dues(db: Pool, accessible: Space[]): Promise<DueExpense[]> {
    const now = today();
    const { rows } = await db.query<RecurringRow>(
      `select ${RECURRING} from ${RECURRING_FROM}
        where r.space_id = any($1::uuid[]) and r.active`,
      [accessible.map((s) => s.id)],
    );
    const recorded = await this.recorded(db, rows.map((r) => r.id), now);
    return rows
      .flatMap((r) =>
        dueMonths(r.startMonth, r.day, now)
          .filter((m) => !recorded.get(r.id)?.has(m))
          .map((month) => {
            const dueOn = dueDay(month, r.day);
            return {
              recurringId: r.id,
              month,
              dueOn,
              type: r.type.name,
              payee: r.payee,
              amount: r.amount,
              space: r.space,
              late: dueOn < now,
            };
          }),
      )
      .sort((a, b) => a.dueOn.localeCompare(b.dueOn) || a.type.localeCompare(b.type, 'fr'));
  }

  async createRecurring(db: Pool, spaceId: string, userId: string, dto: RecurringExpenseDto) {
    await this.assertType(db, dto.typeId);
    const { rows } = await db.query<{ id: string }>(
      `insert into recurring_expenses
         (space_id, type_id, payee, amount, day, starts_on, note, created_by)
       values ($1, $2, $3, $4, $5, ($6 || '-01')::date, $7, $8) returning id`,
      [spaceId, dto.typeId, dto.payee, dto.amount, dto.day, dto.startMonth, dto.note ?? null, userId],
    );
    return this.findRecurring(db, [spaceId], rows[0].id);
  }

  async updateRecurring(db: Pool, accessible: Space[], id: string, dto: RecurringExpenseDto) {
    const ids = accessible.map((s) => s.id);
    await this.findRecurring(db, ids, id);
    await this.assertType(db, dto.typeId);
    await db.query(
      `update recurring_expenses set type_id = $2, payee = $3, amount = $4, day = $5,
              starts_on = ($6 || '-01')::date, note = $7, updated_at = now() where id = $1`,
      [id, dto.typeId, dto.payee, dto.amount, dto.day, dto.startMonth, dto.note ?? null],
    );
    return this.findRecurring(db, ids, id);
  }

  /** Stopped: no longer due; started again, due from its first month again (recorded months stay recorded). */
  async setRecurringActive(db: Pool, accessible: Space[], id: string, active: boolean) {
    const ids = accessible.map((s) => s.id);
    await this.findRecurring(db, ids, id);
    await db.query(
      'update recurring_expenses set active = $2, updated_at = now() where id = $1',
      [id, active],
    );
    return this.findRecurring(db, ids, id);
  }

  /** Gone; the charges it recorded stay, as ordinary charges. */
  async removeRecurring(db: Pool, accessible: Space[], id: string) {
    const recurring = await this.findRecurring(db, accessible.map((s) => s.id), id);
    await db.query('delete from recurring_expenses where id = $1', [id]);
    return recurring;
  }

  /** Records one month: a charge of its type, to its payee, paid today (or the day given). */
  async record(
    db: Pool,
    accessible: Space[],
    userId: string,
    id: string,
    dto: RecordRecurringDto,
  ) {
    const now = today();
    const r = await this.findRecurring(db, accessible.map((s) => s.id), id);
    const oldest = addMonths(now.slice(0, 7), -(MAX_MONTHS - 1));
    if (dto.month < r.startMonth || dto.month < oldest || dto.month > now.slice(0, 7)) {
      throw new BadRequestException({
        code: 'EXPENSE_MONTH_INVALID',
        message: 'Ce mois ne peut pas être enregistré.',
      });
    }
    try {
      const { rows } = await db.query<{ id: string }>(
        `insert into expenses
           (space_id, type_id, payee, amount, paid_on, note, recurring_id, due_on, created_by)
         values ($1, $2, $3, $4, $5, $6, $7, $8, $9) returning id`,
        [
          r.space.id,
          r.type.id,
          r.payee,
          dto.amount ?? r.amount,
          dto.paidOn ?? now,
          r.note,
          r.id,
          dueDay(dto.month, r.day),
          userId,
        ],
      );
      return this.find(db, [r.space.id], rows[0].id);
    } catch (err) {
      if (isUniqueViolation(err)) {
        throw new ConflictException({
          code: 'EXPENSE_ALREADY_RECORDED',
          message: 'Ce mois est déjà enregistré.',
        });
      }
      throw err;
    }
  }

  // ── Helpers ────────────────────────────────────────────────────────────

  /** For each recurring charge, the months (by due day) recorded in the listed window. */
  private async recorded(db: Pool, ids: string[], now: string) {
    const map = new Map<string, Set<string>>();
    if (!ids.length) return map;
    const from = `${addMonths(now.slice(0, 7), -(MAX_MONTHS - 1))}-01`;
    const { rows } = await db.query<{ recurringId: string; month: string }>(
      `select recurring_id as "recurringId", to_char(due_on, 'YYYY-MM') as month
         from expenses
        where recurring_id = any($1::uuid[]) and deleted_at is null and due_on >= $2`,
      [ids, from],
    );
    for (const { recurringId, month } of rows) {
      const set = map.get(recurringId) ?? new Set<string>();
      set.add(month);
      map.set(recurringId, set);
    }
    return map;
  }

  private where(accessible: Space[], query: ExpensesQuery) {
    const spaceIds = accessible
      .filter((s) => !query.space || s.id === query.space)
      .map((s) => s.id);
    if (spaceIds.length === 0) {
      throw new NotFoundException({ code: 'SPACE_NOT_FOUND', message: 'Espace introuvable.' });
    }
    const params: unknown[] = [spaceIds];
    const parts = ['e.space_id = any($1::uuid[])', 'e.deleted_at is null'];
    if (query.type) {
      params.push(query.type);
      parts.push(`e.type_id = $${params.length}`);
    }
    if (query.from) {
      params.push(query.from);
      parts.push(`e.paid_on >= $${params.length}`);
    }
    if (query.to) {
      params.push(query.to);
      parts.push(`e.paid_on <= $${params.length}`);
    }
    if (query.q) {
      params.push(`%${query.q.replace(/[\\%_]/g, '\\$&')}%`);
      const n = params.length;
      parts.push(`(e.payee ilike $${n} or e.note ilike $${n} or t.name ilike $${n})`);
    }
    return { where: parts.join(' and '), params };
  }

  private async assertType(db: Pool, id: string) {
    const { rowCount } = await db.query('select 1 from expense_types where id = $1', [id]);
    if (!rowCount) throw typeNotFound();
  }

  private async find(db: Pool, spaceIds: string[], id: string) {
    const { rows } = await db.query(
      `select ${EXPENSE} from ${EXPENSE_FROM}
        where e.id = $1 and e.space_id = any($2::uuid[]) and e.deleted_at is null`,
      [id, spaceIds],
    );
    if (!rows[0]) throw notFound();
    return rows[0];
  }

  private async findRecurring(db: Pool, spaceIds: string[], id: string) {
    const { rows } = await db.query<RecurringRow>(
      `select ${RECURRING} from ${RECURRING_FROM}
        where r.id = $1 and r.space_id = any($2::uuid[])`,
      [id, spaceIds],
    );
    if (!rows[0]) throw recurringNotFound();
    return rows[0];
  }
}
