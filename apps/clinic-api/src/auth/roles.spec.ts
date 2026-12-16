import { describe, expect, it } from 'vitest';
import { can, effectivePermissions, overridesFor } from './roles.js';

describe('permissions', () => {
  it('gives the owner everything, whatever is stored', () => {
    expect(can({ role: 'owner', permissions: { reports: false } }, 'reports')).toBe(true);
  });

  it('follows the role, then the owner’s choice', () => {
    expect(can({ role: 'doctor', permissions: {} }, 'medical')).toBe(true);
    expect(can({ role: 'secretary', permissions: {} }, 'reports')).toBe(false);
    expect(can({ role: 'secretary', permissions: { reports: true } }, 'reports')).toBe(true);
    expect(can({ role: 'doctor', permissions: { medical: false } }, 'medical')).toBe(false);
  });

  it('stores only what differs from the role, known keys only', () => {
    expect(
      overridesFor('secretary', { reports: true, medical: false, nope: true, tarifs: 'yes' }),
    ).toEqual({ reports: true });
    expect(overridesFor('doctor', { reports: true, refunds: true })).toEqual({ refunds: true });
  });

  it('lists every right', () => {
    const all = effectivePermissions({ role: 'secretary', permissions: { refunds: true } });
    expect(all.refunds).toBe(true);
    expect(all.medical).toBe(false);
    expect(all.collect).toBe(true);
    expect(effectivePermissions({ role: 'secretary', permissions: { collect: false } }).collect).toBe(false);
    expect(Object.keys(all)).toHaveLength(17);
  });
});
