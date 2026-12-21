import { Transform, Type } from 'class-transformer';
import {
  ArrayMaxSize,
  ArrayMinSize,
  IsArray,
  IsBoolean,
  IsIn,
  IsInt,
  IsOptional,
  IsString,
  IsUUID,
  Matches,
  Max,
  MaxLength,
  Min,
  MinLength,
  ValidateNested,
} from 'class-validator';
import { COVERAGE_NAME_MAX } from '../patients/dto.js';

export const PAYMENT_METHODS = ['cash', 'card', 'cheque', 'transfer'] as const;
export type PaymentMethod = (typeof PAYMENT_METHODS)[number];

/** 100 000 MAD: far above any visit, stops a typo with extra zeros. */
const MAX_AMOUNT = 10_000_000;

const trim = () =>
  Transform(({ value }: { value: unknown }) =>
    typeof value === 'string' ? value.trim() : value,
  );
/** Trims; empty → null. */
const clean = () =>
  Transform(({ value }: { value: unknown }) =>
    typeof value === 'string' ? value.trim() || null : value,
  );

/** Act colours, as the agenda draws them (gray for motifs that aren't an act). */
export const ACT_COLORS = [
  'blue',
  'green',
  'purple',
  'orange',
  'amber',
  'yellow',
  'red',
  'brand',
  'gray',
] as const;
/** A palette colour, or a custom one ("#14b8a6"). */
export type ActColor = (typeof ACT_COLORS)[number] | `#${string}`;
const ACT_COLOR_PATTERN = new RegExp(`^(${ACT_COLORS.join('|')}|#[0-9a-f]{6})$`);

/** A price-list act (Paramètres › Tarifs). Prices in centimes. */
export class ActDto {
  @trim()
  @IsString()
  @MinLength(2)
  @MaxLength(120)
  name: string;

  /** "CS", "CTR"… empty clears it. */
  @clean()
  @IsOptional()
  @IsString()
  @MaxLength(20)
  abbreviation?: string | null;

  @IsInt()
  @Min(0)
  @Max(MAX_AMOUNT)
  price: number;

  /**
   * Its colour on the agenda: one of ACT_COLORS or a custom "#rrggbb";
   * left out, a new act takes the least-used one and an edit keeps its own.
   */
  @Transform(({ value }: { value: unknown }) =>
    typeof value === 'string' ? value.trim().toLowerCase() : value,
  )
  @IsOptional()
  @Matches(ACT_COLOR_PATTERN, { message: 'Couleur invalide.' })
  color?: ActColor;
}

export class ActsQuery {
  /** The owner's list includes archived acts. */
  @IsOptional()
  @Transform(({ value }: { value: unknown }) => value === 'true')
  @IsBoolean()
  archived?: boolean;
}

export class ChargeItemDto {
  @IsOptional()
  @IsUUID()
  actId?: string;

  @trim()
  @IsString()
  @MinLength(1)
  @MaxLength(120)
  label: string;

  @IsInt()
  @Min(0)
  @Max(MAX_AMOUNT)
  unitPrice: number;

  @IsInt()
  @Min(1)
  @Max(99)
  quantity: number;
}

export class PaymentDto {
  @IsInt()
  @Min(1)
  @Max(MAX_AMOUNT)
  amount: number;

  @IsIn(PAYMENT_METHODS, { message: 'Mode de paiement invalide.' })
  method: PaymentMethod;

  @clean()
  @IsOptional()
  @IsString()
  @MaxLength(80)
  reference?: string | null;
}

/** A visit's acts (replacing the previous ones) and, optionally, a payment now. */
export class CheckoutDto {
  @IsArray()
  @ArrayMinSize(1, { message: 'Ajoutez au moins un acte.' })
  @ArrayMaxSize(30)
  @ValidateNested({ each: true })
  @Type(() => ChargeItemDto)
  items: ChargeItemDto[];

  @IsOptional()
  @ValidateNested()
  @Type(() => PaymentDto)
  payment?: PaymentDto;

  /**
   * Réduction (centimes): taken off what the patient pays. Doctors
   * only; left out, the visit keeps the one it has.
   */
  @IsOptional()
  @IsInt()
  @Min(0)
  discount?: number;

  /** The visit goes to the patient's mutuelle; left out, the visit keeps its answer. */
  @IsOptional()
  @IsBoolean()
  mutuelle?: boolean;
}

/** The front desk's answer: the visit goes to the patient's mutuelle (or not). */
export class MutuelleDto {
  @IsBoolean()
  mutuelle: boolean;
}

export class CancelPaymentDto {
  @trim()
  @IsString()
  @MinLength(3, { message: 'Indiquez la raison (3 caractères minimum).' })
  @MaxLength(300)
  reason: string;
}

export class RefundDto extends PaymentDto {
  @trim()
  @IsString()
  @MinLength(3, { message: 'Indiquez la raison (3 caractères minimum).' })
  @MaxLength(300)
  reason: string;
}

export class CashCloseDto {
  /** Cash counted in the drawer, in centimes. */
  @IsInt()
  @Min(0)
  @Max(MAX_AMOUNT * 10)
  countedCash: number;

  @clean()
  @IsOptional()
  @IsString()
  @MaxLength(500)
  note?: string | null;
}

const DATE = /^\d{4}-\d{2}-\d{2}$/;

/** The owner's history: a period of Moroccan days, a space, a method. */
export class PaymentsQuery {
  @IsOptional()
  @Matches(DATE)
  from?: string;

  @IsOptional()
  @Matches(DATE)
  to?: string;

  @IsOptional()
  @IsUUID()
  space?: string;

  @IsOptional()
  @IsIn(PAYMENT_METHODS)
  method?: PaymentMethod;

  @IsOptional()
  @Type(() => Number)
  @IsInt()
  @Min(1)
  page?: number;
}

export const ACCOUNTING_BALANCES = ['due', 'settled'] as const;
export const ACCOUNTING_SORTS = ['date', 'name', 'paid'] as const;

/** Comptabilité: the visits of a period, one line each, billed, paid and still owed. */
export class AccountingQuery extends PaymentsQuery {
  @IsOptional()
  @IsString()
  @MaxLength(100)
  search?: string;

  /** One or several mutuelles: "cnss,far". */
  @Transform(({ value }: { value: unknown }) =>
    typeof value === 'string' ? value.split(',').map((v) => v.trim()).filter(Boolean) : value,
  )
  @IsOptional()
  @IsArray()
  @ArrayMaxSize(50)
  @IsString({ each: true })
  @MaxLength(COVERAGE_NAME_MAX, { each: true })
  coverage?: string[];

  /** Only visits with something still owed, or only those settled. */
  @IsOptional()
  @IsIn(ACCOUNTING_BALANCES)
  balance?: (typeof ACCOUNTING_BALANCES)[number];

  /** Only the visits sent to the mutuelle (yes), or only those that were not (no). */
  @IsOptional()
  @IsIn(['yes', 'no'])
  sentToMutuelle?: 'yes' | 'no';

  @IsOptional()
  @IsIn(ACCOUNTING_SORTS)
  sort?: (typeof ACCOUNTING_SORTS)[number];

  /** Every line at once (the PDF and Excel exports), not a page. */
  @IsOptional()
  @IsIn(['1'])
  all?: '1';
}
