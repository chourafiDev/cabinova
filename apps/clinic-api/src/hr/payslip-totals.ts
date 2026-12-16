/**
 * A payslip's gross and net, in centimes (the app previews the same sum,
 * clinic-web lib/payroll.ts): bonuses and overtime add to the base salary,
 * unpaid absences come off it (never below 0); CNSS, income tax and
 * advances come off the gross.
 */
export function payslipTotals(p: {
  baseSalary: number;
  cnss: number;
  incomeTax: number;
  items: { type: string; amount: number }[];
}) {
  const sum = (type: string) =>
    p.items.filter((i) => i.type === type).reduce((s, i) => s + i.amount, 0);
  const bonuses = sum('bonus');
  const overtime = sum('overtime');
  const absences = sum('absence');
  const advances = sum('advance');
  const gross = Math.max(0, p.baseSalary + bonuses + overtime - absences);
  const net = gross - p.cnss - p.incomeTax - advances;
  return { bonuses, overtime, absences, advances, gross, net };
}

/** The employee's CNSS share of a salary, at a rate in %. */
export const cnssOf = (salary: number, rate: number) =>
  Math.round((salary * rate) / 100);
