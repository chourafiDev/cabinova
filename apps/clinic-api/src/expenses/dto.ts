import { Transform, Type } from 'class-transformer';
import {
  IsBoolean,
  IsInt,
  IsOptional,
  IsString,
  IsUUID,
  Matches,
  Max,
  MaxLength,
  Min,
  MinLength,
} from 'class-validator';

const DAY = /^\d{4}-\d{2}-\d{2}$/;
const MONTH = /^\d{4}-\d{2}$/;
/** Centimes: up to 10 000 000 MAD. */
const MAX_AMOUNT = 1_000_000_000;

const trim = () =>
  Transform(({ value }: { value: unknown }) =>
    typeof value === 'string' ? value.trim().replace(/\s+/g, ' ') : value,
  );
/** An empty text is no text. */
const blankToNull = () =>
  Transform(({ value }: { value: unknown }) =>
    typeof value === 'string' ? value.trim() || null : value,
  );

export class ExpenseTypeDto {
  @trim()
  @IsString()
  @MinLength(2, { message: 'Libellé : 2 caractères minimum.' })
  @MaxLength(80)
  name: string;

  /** Its usual amount, in centimes; null: none. */
  @IsOptional()
  @IsInt()
  @Min(1)
  @Max(MAX_AMOUNT)
  defaultAmount?: number | null;
}

class ExpenseFields {
  @IsUUID('all', { message: 'Choisissez le type de la charge.' })
  typeId: string;

  @trim()
  @IsString()
  @MinLength(2, { message: 'Indiquez en faveur de qui.' })
  @MaxLength(120)
  payee: string;

  /** Centimes. */
  @IsInt({ message: 'Montant invalide.' })
  @Min(1, { message: 'Le montant doit être supérieur à 0.' })
  @Max(MAX_AMOUNT)
  amount: number;

  @blankToNull()
  @IsOptional()
  @IsString()
  @MaxLength(500)
  note?: string | null;
}

/** A charge paid by the cabinet, in the current space. */
export class ExpenseDto extends ExpenseFields {
  @Matches(DAY, { message: 'Date invalide.' })
  paidOn: string;
}

/** A charge that comes back every month. */
export class RecurringExpenseDto extends ExpenseFields {
  /** Day of the month it is due. */
  @Type(() => Number)
  @IsInt()
  @Min(1)
  @Max(31)
  day: number;

  /** "YYYY-MM": the first month it is due. */
  @Matches(MONTH, { message: 'Premier mois invalide.' })
  startMonth: string;
}

export class RecurringActiveDto {
  @IsBoolean()
  active: boolean;
}

/** Records one month of a recurring charge: its amount and today, unless told otherwise. */
export class RecordRecurringDto {
  @Matches(MONTH)
  month: string;

  @IsOptional()
  @IsInt()
  @Min(1)
  @Max(MAX_AMOUNT)
  amount?: number;

  @IsOptional()
  @Matches(DAY)
  paidOn?: string;
}

export class ExpensesQuery {
  /** Who was paid, the note or the type. */
  @trim()
  @IsOptional()
  @IsString()
  @MaxLength(100)
  q?: string;

  @IsOptional()
  @IsUUID()
  type?: string;

  /** Paid between these days, both included. */
  @IsOptional()
  @Matches(DAY)
  from?: string;

  @IsOptional()
  @Matches(DAY)
  to?: string;

  @IsOptional()
  @IsUUID()
  space?: string;

  @IsOptional()
  @Type(() => Number)
  @IsInt()
  @Min(1)
  page?: number;
}

export class ResultQuery {
  @IsOptional()
  @Matches(DAY)
  from?: string;

  @IsOptional()
  @Matches(DAY)
  to?: string;

  @IsOptional()
  @IsUUID()
  space?: string;
}
