import { describe, expect, it } from 'vitest';
import { addMonths, dueDay, dueMonths, nextDue } from './due-months.js';

describe('recurring charges: due months', () => {
  it('moves across years', () => {
    expect(addMonths('2026-12', 1)).toBe('2027-01');
    expect(addMonths('2027-01', -1)).toBe('2026-12');
  });

  it('falls on the last day of a shorter month', () => {
    expect(dueDay('2026-06', 31)).toBe('2026-06-30');
    expect(dueDay('2027-02', 30)).toBe('2027-02-28');
    expect(dueDay('2028-02', 30)).toBe('2028-02-29');
  });

  it('lists the months due by today, from the first month', () => {
    expect(dueMonths('2026-10', 5, '2026-12-04')).toEqual(['2026-10', '2026-11']);
    expect(dueMonths('2026-10', 5, '2026-12-05')).toEqual(['2026-10', '2026-11', '2026-12']);
  });

  it('keeps at most twelve months', () => {
    expect(dueMonths('2020-01', 1, '2026-12-12')).toHaveLength(12);
  });

  it('gives the next due day: an unrecorded month first', () => {
    expect(nextDue('2026-10', 5, '2026-12-12', new Set(['2026-10', '2026-12']))).toBe('2026-11-05');
    expect(nextDue('2026-10', 5, '2026-12-12', new Set(['2026-10', '2026-11', '2026-12']))).toBe('2027-01-05');
    expect(nextDue('2027-03', 5, '2026-12-12', new Set())).toBe('2027-03-05');
  });
});
