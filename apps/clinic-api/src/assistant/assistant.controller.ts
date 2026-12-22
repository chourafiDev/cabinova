import {
  Body,
  Controller,
  Delete,
  Get,
  HttpCode,
  Param,
  ParseUUIDPipe,
  Post,
  UseGuards,
} from '@nestjs/common';
import { Throttle } from '@nestjs/throttler';
import { Transform } from 'class-transformer';
import { IsOptional, IsString, IsUUID, MaxLength, MinLength } from 'class-validator';
import { Activity } from '../activity/activity.decorator.js';
import type { ClinicUser } from '../auth/auth.types.js';
import { CurrentUser } from '../auth/decorators.js';
import { FeaturesService } from '../features/features.service.js';
import {
  AccessibleSpaces,
  CurrentSpace,
  SpaceGuard,
} from '../spaces/space.guard.js';
import type { Space } from '../spaces/spaces.service.js';
import { Clinic } from '../tenancy/decorators.js';
import type { ClinicContext } from '../tenancy/tenancy.service.js';
import { AssistantService } from './assistant.service.js';

export class AskDto {
  @Transform(({ value }: { value: unknown }) => (typeof value === 'string' ? value.trim() : value))
  @IsString({ message: 'Écrivez votre question.' })
  @MinLength(2, { message: 'Écrivez votre question.' })
  @MaxLength(2000, { message: 'Question : 2000 caractères au maximum.' })
  message: string;

  @IsOptional()
  @IsUUID()
  conversationId?: string;
}

const uuid = new ParseUUIDPipe();

/**
 * The assistant, for every staff member of a cabinet whose offer includes
 * it (feature « assistant ») while Cabinova's DeepSeek key is set. Each
 * answers within their own rights and current space.
 */
@UseGuards(SpaceGuard)
@Controller('assistant')
export class AssistantController {
  constructor(
    private readonly assistant: AssistantService,
    private readonly features: FeaturesService,
  ) {}

  private async available({ tenant }: ClinicContext) {
    await this.features.assert(tenant.id, 'assistant');
  }

  @Get('conversations')
  async conversations(@Clinic() clinic: ClinicContext, @CurrentUser() user: ClinicUser) {
    await this.available(clinic);
    return this.assistant.conversations(clinic.db, user);
  }

  @Get('conversations/:id')
  async conversation(
    @Clinic() clinic: ClinicContext,
    @CurrentUser() user: ClinicUser,
    @Param('id', uuid) id: string,
  ) {
    await this.available(clinic);
    return this.assistant.conversation(clinic.db, user, id);
  }

  @Delete('conversations/:id')
  @HttpCode(204)
  async remove(
    @Clinic() clinic: ClinicContext,
    @CurrentUser() user: ClinicUser,
    @Param('id', uuid) id: string,
  ) {
    await this.available(clinic);
    await this.assistant.remove(clinic.db, user, id);
  }

  /**
   * Each question costs a call to DeepSeek: at most 20 a minute. The journal
   * keeps that a question was asked, not its text.
   */
  @Activity('assistant.question', undefined, {
    detail: (req) => {
      const body = req.body as { message?: unknown } | undefined;
      return typeof body?.message === 'string' ? `${body.message.trim().length} caractères` : undefined;
    },
  })
  @Throttle({ default: { limit: 20, ttl: 60_000 } })
  @Post('messages')
  @HttpCode(200)
  async ask(
    @Clinic() clinic: ClinicContext,
    @CurrentUser() user: ClinicUser,
    @CurrentSpace() space: Space,
    @AccessibleSpaces() spaces: Space[],
    @Body() dto: AskDto,
  ) {
    await this.available(clinic);
    return this.assistant.ask(
      { db: clinic.db, user, space, spaces },
      clinic.tenant,
      dto.message,
      dto.conversationId,
    );
  }
}
