import { Injectable, Logger, ServiceUnavailableException } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import type { Env } from '../config/env.js';
import type { ToolSpec } from './tools.js';

/** A message of DeepSeek's (OpenAI-compatible) chat API. */
export type ChatMessage =
  | { role: 'system' | 'user'; content: string }
  | {
      role: 'assistant';
      content: string | null;
      tool_calls?: { id: string; type: 'function'; function: { name: string; arguments: string } }[];
    }
  | { role: 'tool'; tool_call_id: string; content: string };

type Completion = {
  choices: { message: Extract<ChatMessage, { role: 'assistant' }>; finish_reason: string }[];
};

const TIMEOUT_MS = 60_000;
const BALANCE_TIMEOUT_MS = 10_000;

/** The DeepSeek account's balance (Super Admin › Technique). */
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
 * DeepSeek's chat API (OpenAI-compatible: POST /chat/completions with
 * tools), with Cabinova's one key. Optional: without DEEPSEEK_API_KEY the
 * assistant is off in every cabinet. The key stays on the server and is
 * never logged; nor is any request or answer body.
 */
@Injectable()
export class DeepseekClient {
  private readonly logger = new Logger(DeepseekClient.name);
  private readonly key: string | undefined;
  private readonly baseUrl: string;
  private readonly model: string;

  constructor(config: ConfigService<Env, true>) {
    this.key = config.get('DEEPSEEK_API_KEY', { infer: true }) || undefined;
    this.baseUrl = config.get('DEEPSEEK_BASE_URL', { infer: true }).replace(/\/$/, '');
    this.model = config.get('DEEPSEEK_MODEL', { infer: true });
  }

  get enabled() {
    return !!this.key;
  }

  async chat(messages: ChatMessage[], tools: ToolSpec[]) {
    if (!this.key) throw this.unavailable();
    let res: Response;
    try {
      res = await fetch(`${this.baseUrl}/chat/completions`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${this.key}` },
        body: JSON.stringify({
          model: this.model,
          messages,
          ...(tools.length && { tools, tool_choice: 'auto' }),
          temperature: 0.3,
          max_tokens: 1500,
        }),
        signal: AbortSignal.timeout(TIMEOUT_MS),
      });
    } catch (err) {
      this.logger.warn(`DeepSeek unreachable: ${err instanceof Error ? err.message : String(err)}`);
      throw this.unavailable();
    }
    if (!res.ok) {
      // The body may echo the request: only the status goes to the logs.
      this.logger.warn(`DeepSeek answered ${res.status}`);
      throw this.unavailable(res.status === 402 ? 'ASSISTANT_CREDIT' : 'ASSISTANT_UNAVAILABLE');
    }
    const data = (await res.json()) as Completion;
    const choice = data.choices?.[0];
    if (!choice) throw this.unavailable();
    return choice;
  }

  /**
   * What is left on the DeepSeek account (GET /user/balance). Never throws:
   * DeepSeek out of reach is shown as such.
   */
  async balance(): Promise<DeepseekBalance> {
    if (!this.key) return { configured: false };
    try {
      const res = await fetch(`${this.baseUrl}/user/balance`, {
        headers: { Accept: 'application/json', Authorization: `Bearer ${this.key}` },
        signal: AbortSignal.timeout(BALANCE_TIMEOUT_MS),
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

  private unavailable(code = 'ASSISTANT_UNAVAILABLE') {
    return new ServiceUnavailableException({
      code,
      message:
        code === 'ASSISTANT_CREDIT'
          ? 'Le compte de l’assistant n’a plus de crédit : prévenez le support Cabinova.'
          : !this.key
            ? 'L’assistant n’est pas configuré (clé DeepSeek manquante).'
            : 'L’assistant ne répond pas pour le moment. Réessayez dans un instant.',
    });
  }
}
