/**
 * Subdomains a cabinet can never take: the platform's own addresses
 * (console.<domain> is the Super Admin, www the landing page) and names
 * kept for later services or that would look official to a patient.
 */
export const RESERVED_SUBDOMAINS: ReadonlySet<string> = new Set([
  'console',
  'admin',
  'www',
  'api',
  'app',
  'auth',
  'login',
  'account',
  'dashboard',
  'billing',
  'status',
  'docs',
  'help',
  'support',
  'mail',
  'email',
  'smtp',
  'static',
  'assets',
  'cdn',
  'files',
  'staging',
  'cabinova',
]);

export function isReservedSubdomain(subdomain: string) {
  return RESERVED_SUBDOMAINS.has(subdomain.trim().toLowerCase());
}
