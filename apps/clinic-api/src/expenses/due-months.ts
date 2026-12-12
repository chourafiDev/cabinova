/**
 * The months of a recurring charge: when each is due, which are due by a
 * given day. Months are "YYYY-MM", days "YYYY-MM-DD" (Morocco's calendar).
 */

/** How far back unrecorded months are still listed. */
export const MAX_MONTHS = 12;

const pad = (n: number) => String(n).padStart(2, '0');

/** "YYYY-MM" + n months. */
export function addMonths(month: string, n: number) {
  const [y, m] = month.split('-').map(Number) as [number, number];
  const i = y * 12 + (m - 1) + n;
  return `${Math.floor(i / 12)}-${pad((i % 12) + 1)}`;
}

/** The due day of that month: its day, or the month's last day when shorter (31 → 30 June, 28/29 February). */
export function dueDay(month: string, day: number) {
  const [y, m] = month.split('-').map(Number) as [number, number];
  const last = new Date(Date.UTC(y, m, 0)).getUTCDate();
  return `${month}-${pad(Math.min(Math.max(1, day), last))}`;
}

/**
 * The months already due by `today` (their due day passed or is today),
 * from the first month on — at most the last MAX_MONTHS —, oldest first.
 */
export function dueMonths(startMonth: string, day: number, today: string) {
  const current = today.slice(0, 7);
  const from = [startMonth, addMonths(current, -(MAX_MONTHS - 1))].sort().at(-1)!;
  const out: string[] = [];
  for (let m = from; m <= current; m = addMonths(m, 1)) {
    if (dueDay(m, day) <= today) out.push(m);
  }
  return out;
}

/** The next due day not yet recorded: an unrecorded past month first, else the coming one. */
export function nextDue(
  startMonth: string,
  day: number,
  today: string,
  recorded: Set<string>,
) {
  const unpaid = dueMonths(startMonth, day, today).find((m) => !recorded.has(m));
  if (unpaid) return dueDay(unpaid, day);
  let m = [startMonth, today.slice(0, 7)].sort().at(-1)!;
  while (recorded.has(m) || dueDay(m, day) < today) m = addMonths(m, 1);
  return dueDay(m, day);
}
