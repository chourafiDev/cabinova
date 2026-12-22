import {
  ForbiddenException,
  Injectable,
  Logger,
} from '@nestjs/common';
import { CatalogService } from '../database/catalog.module.js';

/** Feature keys this app checks (see @cabinova/features). */
export type ClinicFeature = 'assistant';

type Row = {
  status: 'active' | 'beta' | 'disabled';
  plan_level: string | null;
  override_level: string | null;
  starts_at: Date | null;
  ends_at: Date | null;
};

/** Levels that mean "the cabinet can use it" ("addon" is offered, not enabled). */
const ENABLED = ['included', 'limited', 'custom'];

// Switching a feature in the admin reaches the cabinet within this delay.
const CACHE_MS = 60_000;

/**
 * Same rule as admin-api's resolveFeature (features/resolve.ts), so the
 * cabinet page and the clinic app never disagree: off everywhere → no; the
 * cabinet's exception within its dates → its level; beta → no; else the
 * plan's level (none without a live plan).
 */
export function featureEnabled(row: Row | undefined, now: Date) {
  if (!row || row.status === 'disabled') return false;
  const overrideActive =
    row.override_level !== null &&
    (!row.starts_at || row.starts_at <= now) &&
    (!row.ends_at || row.ends_at > now);
  if (overrideActive) return ENABLED.includes(row.override_level!);
  if (row.status === 'beta') return false;
  return ENABLED.includes(row.plan_level ?? 'none');
}

/** Whether a cabinet has a feature, read from the platform catalog. */
@Injectable()
export class FeaturesService {
  private readonly logger = new Logger(FeaturesService.name);
  private readonly cache = new Map<string, { on: boolean; at: number }>();

  constructor(private readonly catalog: CatalogService) {}

  async enabled(tenantId: string, key: ClinicFeature) {
    const id = `${tenantId}:${key}`;
    const hit = this.cache.get(id);
    if (hit && Date.now() - hit.at < CACHE_MS) return hit.on;
    let on = false;
    try {
      const { rows } = await this.catalog.pool.query<Row>(
        `select f.status,
                (select p.features ->> f.key
                   from subscriptions s join subscription_plans p on p.id = s.plan_id
                  where s.tenant_id = $1 and s.status <> 'cancelled'
                  order by s.started_at desc limit 1) as plan_level,
                o.level::text as override_level, o.starts_at, o.ends_at
           from features f
           left join tenant_feature_overrides o
             on o.feature_key = f.key and o.tenant_id = $1
          where f.key = $2`,
        [tenantId, key],
      );
      on = featureEnabled(rows[0], new Date());
    } catch (err) {
      // Unknown means off: a feature is never opened by an error.
      this.logger.warn(`Feature ${key} unreadable: ${String(err)}`);
    }
    this.cache.set(id, { on, at: Date.now() });
    return on;
  }

  async assert(tenantId: string, key: ClinicFeature) {
    if (!(await this.enabled(tenantId, key))) {
      throw new ForbiddenException({
        code: 'FEATURE_DISABLED',
        message: 'Cette fonctionnalité n’est pas incluse dans l’offre du cabinet.',
      });
    }
  }
}
