import { Injectable, Logger } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import type { Env } from '../config/env.js';

const TIMEOUT_MS = 10_000;

/** GET /integrations/deepseek */
export type DeepseekBalance =
  | { configured: false }
  | { configured: true; reachable: false }
  | {
      configured: true;
      reachable: true;
      /** DeepSeek still answers: enough credit for a call. */
      available: boolean;
      /** One per currency (USD, or CNY for accounts topped up in yuan). */
      balances: { currency: string; total: number; granted: number; toppedUp: number }[];
      checkedAt: string;
    };

/**
 * The DeepSeek account behind the clinics' assistant (Cabinova pays): what
 * is left on it, for the Technique page. The key stays on the server.
 */
@Injectable()
export class DeepseekService {
  private readonly logger = new Logger(DeepseekService.name);
  private readonly key: string | undefined;
  private readonly baseUrl: string;

  constructor(config: ConfigService<Env, true>) {
    this.key = config.get('DEEPSEEK_API_KEY', { infer: true }) || undefined;
    this.baseUrl = config.get('DEEPSEEK_BASE_URL', { infer: true }).replace(/\/$/, '');
  }

  /** Never throws: DeepSeek out of reach is shown as such. */
  async balance(): Promise<DeepseekBalance> {
    if (!this.key) return { configured: false };
    try {
      const res = await fetch(`${this.baseUrl}/user/balance`, {
        headers: { Accept: 'application/json', Authorization: `Bearer ${this.key}` },
        signal: AbortSignal.timeout(TIMEOUT_MS),
      });
      if (!res.ok) {
        this.logger.warn(`DeepSeek balance answered ${res.status}`);
        return { configured: true, reachable: false };
      }
      const data = (await res.json()) as {
        is_available?: boolean;
        balance_infos?: { currency: string; total_balance: string; granted_balance: string; topped_up_balance: string }[];
      };
      return {
        configured: true,
        reachable: true,
        available: !!data.is_available,
        balances: (data.balance_infos ?? []).map((b) => ({
          currency: b.currency,
          total: Number(b.total_balance),
          granted: Number(b.granted_balance),
          toppedUp: Number(b.topped_up_balance),
        })),
        checkedAt: new Date().toISOString(),
      };
    } catch (err) {
      this.logger.warn(`DeepSeek balance unreachable: ${err instanceof Error ? err.message : String(err)}`);
      return { configured: true, reachable: false };
    }
  }
}
