import { Transform, Type } from 'class-transformer';
import {
  ArrayMaxSize,
  IsArray,
  IsBoolean,
  IsIn,
  IsInt,
  IsNumber,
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

const DAY = /^\d{4}-\d{2}-\d{2}$/;
/** Centimes: up to 10 000 000 MAD. */
const MAX_AMOUNT = 1_000_000_000;

/** An empty text is no text. */
const blankToNull = () =>
  Transform(({ value }: { value: unknown }) =>
    typeof value === 'string' ? value.trim().replace(/\s+/g, ' ') || null : value,
  );

/** Gestion des employés: what the HR file holds (amounts in centimes). */
export class EmployeeProfileDto {
  @IsOptional()
  @blankToNull()
  @IsString()
  @MaxLength(80)
  jobTitle?: string | null;

  @IsOptional()
  @Transform(({ value }: { value: unknown }) =>
    typeof value === 'string' ? value.trim().toUpperCase() || null : value,
  )
  @IsString()
  @MaxLength(20)
  cin?: string | null;

  @IsOptional()
  @blankToNull()
  @IsString()
  @MaxLength(30)
  phone?: string | null;

  @IsOptional()
  @blankToNull()
  @IsString()
  @MaxLength(300)
  address?: string | null;

  @IsOptional()
  @blankToNull()
  @Matches(DAY, { message: 'Date de naissance invalide.' })
  birthDate?: string | null;

  @IsOptional()
  @blankToNull()
  @Matches(DAY, { message: 'Date d’embauche invalide.' })
  hireDate?: string | null;

  /** The space that pays them. */
  @IsOptional()
  @IsUUID('all')
  spaceId?: string | null;

  @IsOptional()
  @IsInt({ message: 'Salaire invalide.' })
  @Min(0)
  @Max(MAX_AMOUNT)
  salary?: number | null;

  @IsOptional()
  @blankToNull()
  @IsString()
  @MaxLength(30)
  cnssNumber?: string | null;

  /** The employee's CNSS / AMO share, in %. */
  @IsOptional()
  @IsNumber({ maxDecimalPlaces: 2 }, { message: 'Pourcentage CNSS invalide.' })
  @Min(0)
  @Max(100, { message: 'Pourcentage CNSS : 100 au maximum.' })
  cnssRate?: number | null;

  /** Income tax withheld each month. */
  @IsOptional()
  @IsInt({ message: 'IR invalide.' })
  @Min(0)
  @Max(MAX_AMOUNT)
  incomeTax?: number | null;
}

/** A new employee, without access to the app: a name and their HR file. */
export class CreateEmployeeDto {
  @Transform(({ value }: { value: unknown }) =>
    typeof value === 'string' ? value.trim().replace(/\s+/g, ' ') : value,
  )
  @IsString()
  @MinLength(2, { message: 'Indiquez le nom complet.' })
  @MaxLength(120)
  name: string;

  @ValidateNested()
  @Type(() => EmployeeProfileDto)
  profile: EmployeeProfileDto;
}

export class EmployeeActiveDto {
  @IsBoolean()
  active: boolean;
}

// Gestion de salaire

export class PayRunDto {
  @IsInt()
  @Min(2000)
  @Max(2100)
  year: number;

  @IsInt()
  @Min(1)
  @Max(12)
  month: number;
}

export const ITEM_TYPES = ['bonus', 'overtime', 'absence', 'advance'] as const;
export type ItemType = (typeof ITEM_TYPES)[number];

export class PayslipItemDto {
  @IsIn(ITEM_TYPES)
  type: ItemType;

  @Transform(({ value }: { value: unknown }) =>
    typeof value === 'string' ? value.trim().replace(/\s+/g, ' ') : value,
  )
  @IsString()
  @MinLength(2, { message: 'Libellé : 2 caractères minimum.' })
  @MaxLength(120)
  label: string;

  /** Hours (overtime) or days (absence). */
  @IsOptional()
  @IsNumber({ maxDecimalPlaces: 2 })
  @Min(0)
  @Max(10_000)
  quantity?: number | null;

  @IsInt({ message: 'Montant invalide.' })
  @Min(0)
  @Max(MAX_AMOUNT)
  amount: number;
}

export class PayslipDto {
  @IsInt({ message: 'Salaire de base invalide.' })
  @Min(0)
  @Max(MAX_AMOUNT)
  baseSalary: number;

  @IsInt({ message: 'CNSS invalide.' })
  @Min(0)
  @Max(MAX_AMOUNT)
  cnss: number;

  @IsInt({ message: 'IR invalide.' })
  @Min(0)
  @Max(MAX_AMOUNT)
  incomeTax: number;

  @IsArray()
  @ArrayMaxSize(30)
  @ValidateNested({ each: true })
  @Type(() => PayslipItemDto)
  items: PayslipItemDto[];

  @IsOptional()
  @blankToNull()
  @IsString()
  @MaxLength(500)
  note?: string | null;
}

export const RUN_ACTIONS = ['validate', 'pay', 'reopen'] as const;

export class PayRunStatusDto {
  @IsIn(RUN_ACTIONS)
  action: (typeof RUN_ACTIONS)[number];

  /** For "pay": the day the salaries were paid (today when left out). */
  @IsOptional()
  @Matches(DAY, { message: 'Date de paiement invalide.' })
  paidOn?: string;
}
