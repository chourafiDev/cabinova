import { Transform, Type } from 'class-transformer';
import {
  ArrayMaxSize,
  IsArray,
  IsBoolean,
  IsInt,
  IsOptional,
  IsString,
  Matches,
  Max,
  MaxLength,
  Min,
  ValidateNested,
} from 'class-validator';

const trim = ({ value }: { value: unknown }) =>
  typeof value === 'string' ? value.trim() : value;
/** Lines as typed: trimmed, the empty ones dropped. */
const lines = ({ value }: { value: unknown }) =>
  Array.isArray(value)
    ? value
        .map((v) => (typeof v === 'string' ? v.trim() : v))
        .filter((v) => v !== '')
    : value;

/** One side of the letterhead (French or Arabic). */
export class LetterheadSideDto {
  @Transform(trim)
  @IsString()
  @MaxLength(80)
  name: string;

  @Transform(lines)
  @IsArray()
  @ArrayMaxSize(4)
  @IsString({ each: true })
  @MaxLength(120, { each: true })
  lines: string[];

  /** Rich text from the editor; cleaned when saved. */
  @IsString()
  @MaxLength(20_000)
  body: string;
}

/** About 300 KB of image, base64 (4/3) plus the prefix; the browser shrinks photos first. */
export const MAX_LOGO_LENGTH = 400_000;

export class LetterheadDto {
  @Matches(/^#[0-9a-f]{6}$/i)
  color: string;

  @IsBoolean()
  watermark: boolean;

  /** The watermark's opacity, in %. */
  @IsOptional()
  @IsInt()
  @Min(3)
  @Max(30)
  watermarkOpacity?: number;

  /** An image as a data URL; an <img> source only, so an SVG's scripts never run. */
  @IsOptional()
  @IsString()
  @MaxLength(MAX_LOGO_LENGTH)
  @Matches(/^data:image\/(png|jpeg|webp|svg\+xml);base64,[A-Za-z0-9+/=]+$/)
  logo: string | null;

  @ValidateNested()
  @Type(() => LetterheadSideDto)
  fr: LetterheadSideDto;

  @ValidateNested()
  @Type(() => LetterheadSideDto)
  ar: LetterheadSideDto;

  /** Rich text from the editor; cleaned when saved. */
  @IsString()
  @MaxLength(5_000)
  footer: string;
}
