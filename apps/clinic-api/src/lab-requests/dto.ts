import { Transform } from 'class-transformer';
import {
  IsOptional,
  IsString,
  IsUUID,
  MaxLength,
  MinLength,
} from 'class-validator';

/** Editor HTML: generous, the sanitizer keeps only what prints. */
const MAX_BODY = 20_000;

const trim = ({ value }: { value: unknown }) =>
  typeof value === 'string' ? value.trim() || null : value;

/**
 * Who the bilan is for when it isn't the patient: someone with them (a
 * spouse, a parent…). Null: the patient. Left out on a correction: kept.
 */
class CompanionFields {
  @Transform(trim)
  @IsOptional()
  @IsString()
  @MaxLength(120)
  companionName?: string | null;
}

/** A bilan biologique as the doctor writes it. */
export class LabRequestDto extends CompanionFields {
  @IsUUID()
  patientId: string;

  /** The visit it is written at, if any. */
  @IsOptional()
  @IsUUID()
  appointmentId?: string | null;

  @IsString()
  @MaxLength(MAX_BODY)
  body: string;
}

/** A correction of a saved bilan: its text, and who it is for. */
export class LabRequestBodyDto extends CompanionFields {
  @IsString()
  @MaxLength(MAX_BODY)
  body: string;
}

/** One of the doctor's own bilans. */
export class LabRequestModelDto {
  @Transform(({ value }: { value: unknown }) =>
    typeof value === 'string' ? value.trim() : value,
  )
  @IsString()
  @MinLength(2)
  @MaxLength(80)
  name: string;

  @IsString()
  @MaxLength(MAX_BODY)
  body: string;
}
