import { addDays } from '../reports/period.js';

export type NoteUnit = 'days' | 'months';

/**
 * The day a Note RDV points to: `amount` days or months after `from`
 * ("YYYY-MM-DD"). A month keeps the day, or the month's last when shorter
 * (31 January + 1 month → 28/29 February).
 */
export function noteTarget(from: string, amount: number, unit: NoteUnit) {
  if (unit === 'days') return addDays(from, amount);
  const [y, m, d] = from.split('-').map(Number) as [number, number, number];
  const index = y * 12 + (m - 1) + amount;
  const year = Math.floor(index / 12);
  const month = (index % 12) + 1;
  const last = new Date(Date.UTC(year, month, 0)).getUTCDate();
  const pad = (n: number) => String(n).padStart(2, '0');
  return `${year}-${pad(month)}-${pad(Math.min(d, last))}`;
}

/** SQL: the patient's Note RDV waiting to be booked (json, or null). */
export const pendingNoteOf = (patientId: string) => `(select json_build_object(
    'id', n.id, 'act', n.act, 'amount', n.amount, 'unit', n.unit,
    'targetOn', to_char(n.target_on, 'YYYY-MM-DD'), 'note', n.note,
    'practitioner', case when pr.id is null then null else json_build_object('id', pr.id, 'name', pr.name) end)
   from appointment_notes n left join users pr on pr.id = n.practitioner_id
  where n.patient_id = ${patientId} and n.done_at is null
  limit 1)`;
