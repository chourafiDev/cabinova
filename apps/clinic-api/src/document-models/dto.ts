import { Transform, Type } from 'class-transformer';
import {
  ArrayMaxSize,
  IsArray,
  IsIn,
  IsOptional,
  IsString,
  MaxLength,
  MinLength,
  ValidateNested,
} from 'class-validator';
import { PrescriptionItemDto } from '../prescriptions/dto.js';

export const DOCUMENT_MODEL_KINDS = ['letter', 'report', 'prescription'] as const;
export type DocumentModelKind = (typeof DOCUMENT_MODEL_KINDS)[number];

/** A model as the doctor saves it (its kind is set when created). */
export class DocumentModelDto {
  @Transform(({ value }: { value: unknown }) =>
    typeof value === 'string' ? value.trim() : value,
  )
  @IsString()
  @MinLength(2)
  @MaxLength(80)
  name: string;

  /** Lettre, compte rendu: the text (rich text). */
  @IsOptional()
  @IsString()
  @MaxLength(50_000)
  body?: string | null;

  /** Ordonnance: its lines. */
  @IsOptional()
  @IsArray()
  @ArrayMaxSize(30)
  @ValidateNested({ each: true })
  @Type(() => PrescriptionItemDto)
  items?: PrescriptionItemDto[];

  /** Ordonnance: the advice under the lines. */
  @Transform(({ value }: { value: unknown }) =>
    typeof value === 'string' ? value.trim() || null : value,
  )
  @IsOptional()
  @IsString()
  @MaxLength(2000)
  notes?: string | null;
}

export class CreateDocumentModelDto extends DocumentModelDto {
  @IsIn(DOCUMENT_MODEL_KINDS)
  kind: DocumentModelKind;
}
