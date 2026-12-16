import { describe, expect, it } from 'vitest';
import { cnssOf, payslipTotals } from './payslip-totals.js';

describe('payslipTotals', () => {
  it('adds bonuses and overtime, takes absences off the gross and the rest off the net', () => {
    const t = payslipTotals({
      baseSalary: 500_000,
      cnss: 22_440,
      incomeTax: 10_000,
      items: [
        { type: 'bonus', amount: 50_000 },
        { type: 'overtime', amount: 20_000 },
        { type: 'absence', amount: 30_000 },
        { type: 'advance', amount: 100_000 },
      ],
    });
    expect(t).toEqual({
      bonuses: 50_000,
      overtime: 20_000,
      absences: 30_000,
      advances: 100_000,
      gross: 540_000,
      net: 540_000 - 22_440 - 10_000 - 100_000,
    });
  });

  it('never makes the gross negative, but the net can be (an advance too large)', () => {
    const t = payslipTotals({
      baseSalary: 100_000,
      cnss: 0,
      incomeTax: 0,
      items: [
        { type: 'absence', amount: 150_000 },
        { type: 'advance', amount: 10_000 },
      ],
    });
    expect(t.gross).toBe(0);
    expect(t.net).toBe(-10_000);
  });

  it('works out the CNSS share at a rate, to the centime', () => {
    expect(cnssOf(500_000, 4.48)).toBe(22_400);
    expect(cnssOf(333_333, 6.74)).toBe(22_467);
  });
});
