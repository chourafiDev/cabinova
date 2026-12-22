import { noteTarget } from './appointment-notes.js';

describe('noteTarget', () => {
  it('counts days', () => {
    expect(noteTarget('2026-12-22', 15, 'days')).toBe('2027-01-06');
  });
  it('counts months, keeping the day or the month’s last', () => {
    expect(noteTarget('2026-12-22', 3, 'months')).toBe('2027-03-22');
    expect(noteTarget('2027-01-31', 1, 'months')).toBe('2027-02-28');
    expect(noteTarget('2027-12-31', 2, 'months')).toBe('2028-02-29');
  });
});
