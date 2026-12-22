import { describe, expect, it } from 'vitest';
import { featureEnabled } from './features.service.js';

const now = new Date('2026-12-22T12:00:00Z');
const row = (over: Partial<Parameters<typeof featureEnabled>[0] & object> = {}) => ({
  status: 'active' as const,
  plan_level: 'none',
  override_level: null,
  starts_at: null,
  ends_at: null,
  ...over,
});

describe('featureEnabled (same rule as admin-api resolveFeature)', () => {
  it('follows the plan', () => {
    expect(featureEnabled(row({ plan_level: 'included' }), now)).toBe(true);
    expect(featureEnabled(row({ plan_level: 'addon' }), now)).toBe(false);
    expect(featureEnabled(row({ plan_level: null }), now)).toBe(false);
  });

  it('lets an exception win within its dates', () => {
    expect(featureEnabled(row({ override_level: 'included' }), now)).toBe(true);
    expect(
      featureEnabled(row({ plan_level: 'included', override_level: 'none' }), now),
    ).toBe(false);
    expect(
      featureEnabled(
        row({ override_level: 'included', ends_at: new Date('2026-12-01') }),
        now,
      ),
    ).toBe(false);
  });

  it('opens a beta to exceptions only, and an off switch to nobody', () => {
    expect(featureEnabled(row({ status: 'beta', plan_level: 'included' }), now)).toBe(false);
    expect(featureEnabled(row({ status: 'beta', override_level: 'custom' }), now)).toBe(true);
    expect(
      featureEnabled(row({ status: 'disabled', override_level: 'included' }), now),
    ).toBe(false);
    expect(featureEnabled(undefined, now)).toBe(false);
  });
});
