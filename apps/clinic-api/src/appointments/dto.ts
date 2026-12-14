import { Transform } from 'class-transformer';
import {
  ArrayMaxSize,
  IsArray,
  IsBoolean,
  IsIn,
  IsISO8601,
  IsOptional,
  IsString,
  IsUUID,
  MaxLength,
} from 'class-validator';

export const APPOINTMENT_STATUSES = [
  'scheduled',
  'confirmed',
  'arrived',
  'in_consultation',
  'completed',
  'no_show',
  'cancelled',
] as const;
export type AppointmentStatus = (typeof APPOINTMENT_STATUSES)[number];

/** Statuses that free the slot (another appointment can take it). */
export const RELEASED_STATUSES: readonly AppointmentStatus[] = [
  'cancelled',
  'no_show',
];

const clean = () =>
  Transform(({ value }: { value: unknown }) =>
    typeof value === 'string' ? value.trim() || null : value,
  );

const bool = () =>
  Transform(({ value }: { value: unknown }) =>
    value === 'true' ? true : value === 'false' ? false : value,
  );

export const MOTIF_NAME_MAX = 80;

/** The motifs picked (names from the cabinet's list): trimmed, empty and repeated ones dropped. */
const motifList = () =>
  Transform(({ value }: { value: unknown }) => {
    if (!Array.isArray(value)) return value;
    const seen = new Set<string>();
    return value
      .map((v) => (typeof v === 'string' ? v.trim().replace(/\s+/g, ' ') : v))
      .filter((v) => {
        if (typeof v !== 'string') return true;
        if (!v || seen.has(v.toLowerCase())) return false;
        seen.add(v.toLowerCase());
        return true;
      });
  });

/** Create and full update (also used by drag & drop in the agenda). */
export class AppointmentDto {
  @IsUUID()
  patientId: string;

  @IsUUID()
  practitionerId: string;

  @IsISO8601({ strict: true })
  startsAt: string;

  @IsISO8601({ strict: true })
  endsAt: string;

  @clean()
  @IsOptional()
  @IsString()
  @MaxLength(200)
  reason?: string | null;

  @clean()
  @IsOptional()
  @IsString()
  @MaxLength(2000)
  notes?: string | null;

  /** The motifs from the cabinet's list. Left out: kept as is on an update. */
  @motifList()
  @IsOptional()
  @IsArray()
  @ArrayMaxSize(10)
  @IsString({ each: true })
  @MaxLength(MOTIF_NAME_MAX, { each: true })
  motifs?: string[];

  /** Précision, in the patient's words (shown in the dossier's Motif). Left out: kept as is on an update. */
  @clean()
  @IsOptional()
  @IsString()
  @MaxLength(1000)
  motif?: string | null;

  /** "Réserver quand même": accept a double booking the user was warned about. */
  @IsOptional()
  @IsBoolean()
  allowOverlap?: boolean;
}

/** A patient who came without an appointment: seen today, from now. */
export class WalkInDto {
  @IsUUID()
  patientId: string;

  @IsUUID()
  practitionerId: string;

  @clean()
  @IsOptional()
  @IsString()
  @MaxLength(200)
  reason?: string | null;

  @clean()
  @IsOptional()
  @IsString()
  @MaxLength(2000)
  notes?: string | null;

  /** The motifs from the cabinet's list. Left out: kept as is on an update. */
  @motifList()
  @IsOptional()
  @IsArray()
  @ArrayMaxSize(10)
  @IsString({ each: true })
  @MaxLength(MOTIF_NAME_MAX, { each: true })
  motifs?: string[];

  /** Précision, in the patient's words (shown in the dossier's Motif). Left out: kept as is on an update. */
  @clean()
  @IsOptional()
  @IsString()
  @MaxLength(1000)
  motif?: string | null;
}

export class UpdateStatusDto {
  @IsIn(APPOINTMENT_STATUSES)
  status: AppointmentStatus;
}

export class ListAppointmentsQuery {
  /** Range overlapping [from, to). Optional only with `patientId` (history). */
  @IsOptional()
  @IsISO8601({ strict: true })
  from?: string;

  @IsOptional()
  @IsISO8601({ strict: true })
  to?: string;

  @IsOptional()
  @IsUUID()
  practitionerId?: string;

  @IsOptional()
  @IsUUID()
  patientId?: string;

  @IsOptional()
  @bool()
  @IsBoolean()
  includeCancelled = false;
}
