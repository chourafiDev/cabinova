import { Transform, Type } from 'class-transformer';
import {
  IsBoolean,
  IsEmail,
  IsIn,
  IsInt,
  IsISO8601,
  IsNumber,
  IsOptional,
  IsString,
  IsUUID,
  Matches,
  Max,
  MaxLength,
  Min,
  MinLength,
} from 'class-validator';

export const SEXES = ['male', 'female'] as const;
/** The coverages every cabinet starts with, stored by key; it manages its own list (coverages). */
export const BUILT_IN_COVERAGES = {
  cnss: 'CNSS (AMO)',
  cnops: 'CNOPS',
  amo_tadamon: 'AMO Tadamon',
  far: 'FAR',
  private: 'Assurance privée',
} as const;
/** Longest coverage name. */
export const COVERAGE_NAME_MAX = 60;
/** Longest patient source, built-in or the cabinet's own. */
export const SOURCE_NAME_MAX = 60;
/** Built-in answers of "Source" in the patient form; a cabinet can add its own (patient_sources). */
export const PATIENT_SOURCES = [
  'word_of_mouth',
  'doctor',
  'internet',
  'social',
  'walk_in',
  'other',
] as const;
export const BLOOD_GROUPS = [
  'A+',
  'A-',
  'B+',
  'B-',
  'AB+',
  'AB-',
  'O+',
  'O-',
] as const;

/** Trims strings; empty → null (clears an optional field). */
const clean = () =>
  Transform(({ value }: { value: unknown }) =>
    typeof value === 'string' ? value.trim() || null : value,
  );

/** A last name is always in capitals ("El Ouafi" → "EL OUAFI"); trimmed, empty → null. */
const upper = () =>
  Transform(({ value }: { value: unknown }) =>
    typeof value === 'string' ? value.trim().toLocaleUpperCase('fr-FR') || null : value,
  );

/**
 * "06 12-34 56 78" → "0612345678" (keeps a leading +). Input without digits
 * is kept as is so validation rejects it instead of silently clearing it.
 */
const phone = () =>
  Transform(({ value }: { value: unknown }) => {
    if (typeof value !== 'string' || !value.trim()) return value || null;
    return value.trim().replace(/(?!^\+)\D/g, '') || value;
  });

const PHONE = /^\+?\d{9,15}$/;

/** Create and full update (PUT): the form always sends every field. */
export class PatientDto {
  @clean()
  @IsString()
  @MinLength(1)
  @MaxLength(80)
  firstName: string;

  @upper()
  @IsString()
  @MinLength(1)
  @MaxLength(80)
  lastName: string;

  @IsIn(SEXES)
  sex: (typeof SEXES)[number];

  @clean()
  @IsOptional()
  @IsISO8601({ strict: true })
  birthDate?: string | null;

  @Transform(({ value }: { value: unknown }) =>
    typeof value === 'string' ? value.trim().toUpperCase() || null : value,
  )
  @IsOptional()
  @Matches(/^[A-Z]{1,2}\d{1,7}$/, { message: 'CIN invalide (ex. AB123456)' })
  cin?: string | null;

  @phone()
  @IsOptional()
  @Matches(PHONE, { message: 'Téléphone invalide' })
  phone?: string | null;

  @clean()
  @IsOptional()
  @IsEmail({}, { message: 'E-mail invalide' })
  @MaxLength(200)
  email?: string | null;

  @clean()
  @IsOptional()
  @IsString()
  @MaxLength(300)
  address?: string | null;

  @clean()
  @IsOptional()
  @IsString()
  @MaxLength(80)
  city?: string | null;

  /** "none", or one of the cabinet's coverages (checked against its list). */
  @clean()
  @IsOptional()
  @IsString()
  @MaxLength(COVERAGE_NAME_MAX)
  coverage?: string | null;

  @clean()
  @IsOptional()
  @IsString()
  @MaxLength(50)
  coverageNumber?: string | null;

  @clean()
  @IsOptional()
  @IsString()
  @MaxLength(120)
  insurer?: string | null;

  /** A built-in key (PATIENT_SOURCES) or the name of one of the cabinet's patient_sources. */
  @clean()
  @IsOptional()
  @IsString()
  @MaxLength(SOURCE_NAME_MAX)
  source?: string | null;

  @clean()
  @IsOptional()
  @IsString()
  @MaxLength(120)
  emergencyContactName?: string | null;

  @phone()
  @IsOptional()
  @Matches(PHONE, { message: "Téléphone du contact d'urgence invalide" })
  emergencyContactPhone?: string | null;

  @clean()
  @IsOptional()
  @IsString()
  @MaxLength(2000)
  notes?: string | null;

  /** Saved anyway when another file has the same name: a homonym, checked by the user. */
  @IsOptional()
  @IsBoolean()
  allowHomonym?: boolean;
}

/** GET /patients/homonyms: the files a new name would duplicate. */
export class HomonymsQuery {
  @clean()
  @IsString()
  @MinLength(1)
  @MaxLength(80)
  firstName: string;

  @upper()
  @IsString()
  @MinLength(1)
  @MaxLength(80)
  lastName: string;

  /** The file being edited, not its own homonym. */
  @IsOptional()
  @IsUUID()
  exceptId?: string;
}

export const SORTABLE = [
  'lastName',
  'fileNumber',
  'birthDate',
  'createdAt',
] as const;

export class ListPatientsQuery {
  @Type(() => Number)
  @IsInt()
  @Min(1)
  page = 1;

  @Type(() => Number)
  @IsInt()
  @Min(1)
  @Max(100)
  perPage = 20;

  /** Name, phone, CIN or file number. */
  @IsOptional()
  @IsString()
  @MaxLength(100)
  search?: string;

  @IsOptional()
  @IsIn(['active', 'archived'])
  status: 'active' | 'archived' = 'active';

  /** "lastName.asc" */
  @IsOptional()
  @Matches(new RegExp(`^(${SORTABLE.join('|')})\\.(asc|desc)$`))
  sort = 'lastName.asc';
}

/** Archiving a file: why (required, shown on the archived file). */
export class ArchiveDto {
  @clean()
  @IsString()
  @MinLength(3)
  @MaxLength(300)
  reason: string;
}

/** Permanent deletion: the responsible doctor's password, typed again. */
export class PurgePatientDto {
  @IsString()
  @MinLength(1)
  @MaxLength(200)
  password: string;
}

/** The permanent note, shown at every visit (rich text, the dossier's Interrogatoire tab); empty clears it. */
export class PermanentNoteDto {
  @IsOptional()
  @IsString()
  @MaxLength(5_000)
  permanentNote?: string | null;
}

/** Antécédents as one rich-text note (the dossier's Interrogatoire tab); empty clears it. */
export class AntecedentsDto {
  @IsOptional()
  @IsString()
  @MaxLength(20_000)
  antecedents?: string | null;
}

/** Antécédents (doctors only). Every field is sent; empty clears it. */
export class MedicalProfileDto {
  @Transform(({ value }: { value: unknown }) => value || null)
  @IsOptional()
  @IsIn(BLOOD_GROUPS)
  bloodGroup?: (typeof BLOOD_GROUPS)[number] | null;

  @clean()
  @IsOptional()
  @IsString()
  @MaxLength(4000)
  medicalHistory?: string | null;

  @clean()
  @IsOptional()
  @IsString()
  @MaxLength(4000)
  surgicalHistory?: string | null;

  @clean()
  @IsOptional()
  @IsString()
  @MaxLength(4000)
  familyHistory?: string | null;

  @clean()
  @IsOptional()
  @IsString()
  @MaxLength(4000)
  currentTreatments?: string | null;

  @clean()
  @IsOptional()
  @IsString()
  @MaxLength(4000)
  toxicHabits?: string | null;

  @clean()
  @IsOptional()
  @IsString()
  @MaxLength(4000)
  gynecoHistory?: string | null;

  @clean()
  @IsOptional()
  @IsString()
  @MaxLength(4000)
  riskFactors?: string | null;

  @clean()
  @IsOptional()
  @IsString()
  @MaxLength(1000)
  permanentNote?: string | null;
}

const measure =
  (min: number, max: number, integer = false) =>
  (target: object, key: string) => {
    Type(() => Number)(target, key);
    IsOptional()(target, key);
    (integer ? IsInt() : IsNumber({ maxDecimalPlaces: 2 }))(target, key);
    Min(min)(target, key);
    Max(max)(target, key);
  };

/** One measurement session; every value optional, at least one required (service). */
export class VitalSignsDto {
  @IsOptional()
  @IsISO8601()
  measuredAt?: string;

  /** The visit they are taken for (salle d'attente). */
  @IsOptional()
  @IsUUID()
  appointmentId?: string;

  @measure(0.5, 400)
  weightKg?: number | null;

  @measure(30, 250)
  heightCm?: number | null;

  @measure(30, 45)
  temperatureC?: number | null;

  @IsOptional()
  @IsIn(BLOOD_GROUPS)
  bloodGroup?: (typeof BLOOD_GROUPS)[number] | null;

  @measure(0.2, 6)
  glycemia?: number | null;

  @measure(0.2, 8)
  glycemiaPostprandial?: number | null;

  @measure(3, 20)
  hba1c?: number | null;

  @measure(50, 300, true)
  bpRightSystolic?: number | null;

  @measure(20, 200, true)
  bpRightDiastolic?: number | null;

  @measure(50, 300, true)
  bpLeftSystolic?: number | null;

  @measure(20, 200, true)
  bpLeftDiastolic?: number | null;

  @measure(20, 250, true)
  heartRate?: number | null;

  @measure(50, 100, true)
  spo2?: number | null;

  @measure(10, 250)
  waistCm?: number | null;

  @measure(10, 100)
  headCircumferenceCm?: number | null;

  @measure(10, 250)
  abdominalCircumferenceCm?: number | null;

  @clean()
  @IsOptional()
  @IsString()
  @MaxLength(500)
  note?: string | null;
}

/** A bilan result (doctors only): the test as chosen from the catalog, its value and day. */
export class LabResultDto {
  @Transform(({ value }: { value: unknown }) =>
    typeof value === 'string' ? value.trim() : value,
  )
  @IsString()
  @MinLength(2)
  @MaxLength(120)
  name: string;

  @Transform(({ value }: { value: unknown }) =>
    typeof value === 'string' ? value.trim() || null : value,
  )
  @IsOptional()
  @IsString()
  @MaxLength(20)
  unit?: string | null;

  /** As written: "1,05", "Négatif", "< 0,5". */
  @Transform(({ value }: { value: unknown }) =>
    typeof value === 'string' ? value.trim() : value,
  )
  @IsString()
  @MinLength(1)
  @MaxLength(60)
  value: string;

  @Matches(/^\d{4}-\d{2}-\d{2}$/, { message: 'Date invalide (AAAA-MM-JJ).' })
  takenOn: string;

  /** The visit it is entered at, if any. */
  @IsOptional()
  @IsUUID()
  appointmentId?: string;
}

/** The six readings of a Cycle glycémique day, in g/L. */
export const GLYCEMIA_SLOTS = [
  'fasting',
  'afterBreakfast',
  'beforeLunch',
  'afterLunch',
  'beforeDinner',
  'afterDinner',
] as const;
export type GlycemiaSlot = (typeof GLYCEMIA_SLOTS)[number];

/** A reading in g/L, or null when the box is empty. */
function Reading(): PropertyDecorator {
  return (target, key) => {
    for (const decorate of [
      IsOptional(),
      IsNumber({ maxDecimalPlaces: 2 }),
      Min(0.1),
      Max(9.99),
    ]) {
      decorate(target, key as string);
    }
  };
}

/** A day of the Cycle glycémique. */
export class GlycemiaDayDto {
  @Reading() fasting?: number | null;
  @Reading() afterBreakfast?: number | null;
  @Reading() beforeLunch?: number | null;
  @Reading() afterLunch?: number | null;
  @Reading() beforeDinner?: number | null;
  @Reading() afterDinner?: number | null;

  @Transform(({ value }: { value: unknown }) =>
    typeof value === 'string' ? value.trim() || null : value,
  )
  @IsOptional()
  @IsString()
  @MaxLength(200)
  note?: string | null;

  /** The visit it is entered at, if any. */
  @IsOptional()
  @IsUUID()
  appointmentId?: string;
}
