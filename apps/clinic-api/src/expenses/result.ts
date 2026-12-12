import type { Pool } from '@neondatabase/serverless';
import { BadRequestException, NotFoundException } from '@nestjs/common';
import { today } from '../reports/period.js';
import type { Space } from '../spaces/spaces.service.js';

const TZ = `'Africa/Casablanca'`;

/** One month of the period, in centimes. */
export type ResultMonth = {
  month: string;
  received: number;
  expenses: number;
  result: number;
};

const monthIndex = (month: string) => {
  const [y, m] = month.split('-').map(Number) as [number, number];
  return y * 12 + m - 1;
};

/**
 * Statistiques › Résultat: what the cabinet received (payments minus
 * refunds, cancelled ones excluded) minus its charges, in the period, month
 * by month (each month of the period, even partly covered).
 */
export async function periodResult(
  db: Pool,
  accessible: Space[],
  query: { from?: string; to?: string; space?: string },
) {
  const to = query.to ?? today();
  const from = query.from ?? `${to.slice(0, 4)}-01-01`;
  if (from > to || monthIndex(to.slice(0, 7)) - monthIndex(from.slice(0, 7)) > 24) {
    throw new BadRequestException({ code: 'INVALID_PERIOD', message: 'Période invalide.' });
  }
  const spaceIds = accessible.filter((s) => !query.space || s.id === query.space).map((s) => s.id);
  if (spaceIds.length === 0) {
    throw new NotFoundException({ code: 'SPACE_NOT_FOUND', message: 'Espace introuvable.' });
  }
  const [received, spent] = await Promise.all([
    db.query<{ month: string; amount: string }>(
      `select to_char(received_at at time zone ${TZ}, 'YYYY-MM') as month,
              sum(case when kind = 'refund' then -amount else amount end) as amount
         from payments
        where space_id = any($1::uuid[]) and cancelled_at is null
          and received_at >= ($2::date::timestamp at time zone ${TZ})
          and received_at < (($3::date + 1)::timestamp at time zone ${TZ})
        group by 1`,
      [spaceIds, from, to],
    ),
    db.query<{ month: string; amount: string }>(
      `select to_char(paid_on, 'YYYY-MM') as month, sum(amount) as amount
         from expenses
        where space_id = any($1::uuid[]) and deleted_at is null
          and paid_on between $2 and $3
        group by 1`,
      [spaceIds, from, to],
    ),
  ]);
  const of = (rows: { month: string; amount: string }[], month: string) =>
    Number(rows.find((r) => r.month === month)?.amount ?? 0);
  const first = monthIndex(from.slice(0, 7));
  const months: ResultMonth[] = Array.from({ length: monthIndex(to.slice(0, 7)) - first + 1 }, (_, i) => {
    const n = first + i;
    const month = `${Math.floor(n / 12)}-${String((n % 12) + 1).padStart(2, '0')}`;
    const r = of(received.rows, month);
    const e = of(spent.rows, month);
    return { month, received: r, expenses: e, result: r - e };
  });
  const total = months.reduce(
    (t, m) => ({
      received: t.received + m.received,
      expenses: t.expenses + m.expenses,
      result: t.result + m.result,
    }),
    { received: 0, expenses: 0, result: 0 },
  );
  const current = months.at(-1) ?? null;
  const before = months.at(-2) ?? null;
  return {
    period: { from, to },
    months,
    total: {
      ...total,
      /** Result over received, in %; null with nothing received. */
      margin: total.received > 0 ? Math.round((total.result / total.received) * 1000) / 10 : null,
    },
    /** The period's last month, and its change vs the month before. */
    current: current && {
      ...current,
      change: before ? current.result - before.result : null,
    },
  };
}
