import { describe, expect, it } from 'vitest';
import { isReservedSubdomain } from './reserved-subdomains.js';

describe('reserved subdomains', () => {
  it('keeps the platform addresses for the platform', () => {
    expect(isReservedSubdomain('console')).toBe(true);
    expect(isReservedSubdomain('www')).toBe(true);
    expect(isReservedSubdomain(' Admin ')).toBe(true);
  });

  it('lets cabinets use anything else', () => {
    expect(isReservedSubdomain('hind')).toBe(false);
    expect(isReservedSubdomain('console-rabat')).toBe(false);
  });
});
