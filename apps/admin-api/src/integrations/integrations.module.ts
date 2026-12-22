import { Controller, Get, Module } from '@nestjs/common';
import { Throttle } from '@nestjs/throttler';
import { RequirePermissions } from '../auth/decorators.js';
import { DeepseekService } from './deepseek.service.js';

/** Technique: the DeepSeek account behind the clinics' assistant. */
@Controller('integrations/deepseek')
export class DeepseekController {
  constructor(private readonly deepseek: DeepseekService) {}

  /** Asks DeepSeek each time (no cache): at most 10 a minute. */
  @RequirePermissions('technical:read')
  @Throttle({ default: { limit: 10, ttl: 60_000 } })
  @Get()
  balance() {
    return this.deepseek.balance();
  }
}

@Module({
  controllers: [DeepseekController],
  providers: [DeepseekService],
})
export class IntegrationsModule {}
