import type { Pool } from '@neondatabase/serverless';
import {
  Body,
  ConflictException,
  Controller,
  Get,
  HttpCode,
  Injectable,
  Param,
  ParseUUIDPipe,
  Post,
  UseGuards,
} from '@nestjs/common';
import { Throttle } from '@nestjs/throttler';
import { IsIn } from 'class-validator';
import type { ClinicUser } from '../auth/auth.types.js';
import { CurrentUser } from '../auth/decorators.js';
import { assertMedical } from '../auth/roles.js';
import { CurrentSpace, SpaceGuard } from '../spaces/space.guard.js';
import type { Space } from '../spaces/spaces.service.js';
import { Clinic } from '../tenancy/decorators.js';
import type { ClinicContext } from '../tenancy/tenancy.service.js';

/** The doctor's quick messages to the front desk; each reader sees them in their language. */
export const QUICK_MESSAGES = [
  'next_patient',
  'come',
  'wait',
  'file',
] as const;
export type QuickMessage = (typeof QUICK_MESSAGES)[number];

/** Older than this and still not seen: no longer shown (the moment has passed). */
const FRESH_MINUTES = 120;

export class SendAlertDto {
  @IsIn(QUICK_MESSAGES)
  kind: QuickMessage;
}

/**
 * Quick messages from a doctor to the space's secretaries: one row each,
 * popped up on their screen (with a sound) until they acknowledge it.
 */
@Injectable()
export class AlertsService {
  async send(db: Pool, spaceId: string, senderId: string, kind: QuickMessage) {
    const { rowCount } = await db.query(
      `insert into staff_alerts (space_id, sender_id, recipient_id, kind)
       select $1, $2, u.id, $3 from users u
         join space_members m on m.user_id = u.id and m.space_id = $1
        where u.role = 'secretary' and u.active and u.id <> $2`,
      [spaceId, senderId, kind],
    );
    if (!rowCount) {
      throw new ConflictException({
        code: 'NO_SECRETARY',
        message: 'Aucune secrétaire dans cet espace pour recevoir le message.',
      });
    }
    return { sent: rowCount };
  }

  /** The person's alerts not yet acknowledged, oldest first. */
  async pending(db: Pool, userId: string) {
    const { rows } = await db.query(
      `select a.id, a.kind, a.created_at as "createdAt",
              json_build_object('id', u.id, 'name', u.name, 'role', u.role) as sender,
              s.name as "spaceName"
         from staff_alerts a
         join users u on u.id = a.sender_id
         join spaces s on s.id = a.space_id
        where a.recipient_id = $1 and a.seen_at is null
          and a.created_at > now() - make_interval(mins => ${FRESH_MINUTES})
        order by a.created_at`,
      [userId],
    );
    return rows;
  }

  async seen(db: Pool, userId: string, id: string) {
    await db.query(
      `update staff_alerts set seen_at = now()
        where id = $1 and recipient_id = $2 and seen_at is null`,
      [id, userId],
    );
  }
}

@Controller('chat/alerts')
export class AlertsController {
  constructor(private readonly alerts: AlertsService) {}

  /** A doctor sends one of the quick messages to the current space's front desk. */
  @Throttle({ default: { limit: 20, ttl: 60_000 } })
  @UseGuards(SpaceGuard)
  @Post()
  send(
    @Clinic() { db }: ClinicContext,
    @CurrentUser() user: ClinicUser,
    @CurrentSpace() space: Space,
    @Body() dto: SendAlertDto,
  ) {
    assertMedical(user);
    return this.alerts.send(db, space.id, user.id, dto.kind);
  }

  /** Polled by every screen: the dialogs to show. */
  @Get('pending')
  pending(@Clinic() { db }: ClinicContext, @CurrentUser() user: ClinicUser) {
    return this.alerts.pending(db, user.id);
  }

  @Post(':id/seen')
  @HttpCode(204)
  seen(
    @Clinic() { db }: ClinicContext,
    @CurrentUser() user: ClinicUser,
    @Param('id', ParseUUIDPipe) id: string,
  ) {
    return this.alerts.seen(db, user.id, id);
  }
}
