import { sql } from 'drizzle-orm';
import {
  type AnyPgColumn,
  boolean,
  check,
  date,
  index,
  integer,
  jsonb,
  numeric,
  pgEnum,
  pgSequence,
  pgTable,
  primaryKey,
  smallint,
  text,
  timestamp,
  uniqueIndex,
  uuid,
} from 'drizzle-orm/pg-core';

// A clinic's own database — one per cabinet (Module 4). This is the
// baseline admin-api provisions: the clinic's profile and its first user,
// the responsible doctor. The clinic dashboard extends it (patients,
// agenda, consultations…) with new migrations in this package; admin-api
// rolls them out to every clinic. No tenant_id anywhere: the database
// itself is the tenant boundary.

const timestamps = {
  createdAt: timestamp('created_at', { withTimezone: true })
    .notNull()
    .defaultNow(),
  updatedAt: timestamp('updated_at', { withTimezone: true })
    .notNull()
    .defaultNow()
    .$onUpdate(() => new Date()),
};

/** Single row: the clinic's identity, copied from the catalog at provisioning. */
export const clinicSettings = pgTable(
  'clinic_settings',
  {
    id: smallint('id').primaryKey().default(1),
    name: text('name').notNull(),
    legalName: text('legal_name'),
    specialty: text('specialty'),
    address: text('address'),
    city: text('city'),
    phone: text('phone'),
    email: text('email').notNull(),
    locale: text('locale').notNull().default('fr'),
    timezone: text('timezone').notNull().default('Africa/Casablanca'),
    /** Pre-selected duration when booking (Paramètres › Horaires & agenda). */
    defaultAppointmentMinutes: smallint('default_appointment_minutes')
      .notNull()
      .default(30),
    /**
     * Public holidays the cabinet works (their keys, e.g. "labourDay"): the
     * agenda stays open on them. The others close it, as by default.
     */
    openHolidays: text('open_holidays')
      .array()
      .notNull()
      .default(sql`'{}'::text[]`),
    /** Opening hours saved or accepted (getting-started checklist). */
    hoursConfirmedAt: timestamp('hours_confirmed_at', { withTimezone: true }),
    /** Staff must use two-factor sign-in (Équipe). */
    requireTwoFactor: boolean('require_two_factor').notNull().default(false),
    /** The responsible doctor hid the getting-started checklist. */
    checklistDismissedAt: timestamp('checklist_dismissed_at', {
      withTimezone: true,
    }),
    ...timestamps,
  },
  (t) => [check('clinic_settings_single_row', sql`${t.id} = 1`)],
);

/** Clinic staff accounts. The first one is the responsible doctor (owner). */
export const users = pgTable(
  'users',
  {
    id: uuid('id').primaryKey().defaultRandom(),
    name: text('name').notNull(),
    /** Null for an employee without access to the app (Gestion des employés). */
    email: text('email'),
    passwordHash: text('password_hash'),
    /** "owner" for the responsible doctor; staff roles come with the clinic app. */
    role: text('role').notNull(),
    /**
     * Rights the responsible doctor gave or took away from this member, on top
     * of their role's defaults ({ "reports": true, "medical": false }…).
     */
    permissions: jsonb('permissions').$type<Record<string, boolean>>().notNull().default({}),
    active: boolean('active').notNull().default(true),
    /** SHA-256 of the invitation token; cleared once the password is set. */
    inviteTokenHash: text('invite_token_hash').unique(),
    inviteExpiresAt: timestamp('invite_expires_at', { withTimezone: true }),
    lastLoginAt: timestamp('last_login_at', { withTimezone: true }),
    /** Their interface language; null follows the cabinet's. */
    locale: text('locale'),
    /** First-sign-in product tour finished or skipped (clinic app). */
    tourCompletedAt: timestamp('tour_completed_at', { withTimezone: true }),
    /**
     * Two-factor sign-in: the TOTP secret is encrypted with the master key,
     * set at enrolment and active only once totpEnabledAt is set.
     */
    totpSecret: text('totp_secret'),
    totpKeyVersion: integer('totp_key_version'),
    totpEnabledAt: timestamp('totp_enabled_at', { withTimezone: true }),
    /** Last step accepted: a code can't be used twice. */
    totpLastStep: integer('totp_last_step'),
    /** SHA-256 of the unused backup codes. */
    recoveryCodeHashes: jsonb('recovery_code_hashes')
      .$type<string[]>()
      .notNull()
      .default([]),
    /** The space this person last worked in (reopened at sign-in). */
    lastSpaceId: uuid('last_space_id').references((): AnyPgColumn => spaces.id, {
      onDelete: 'set null',
    }),
    ...timestamps,
  },
  (t) => [uniqueIndex('users_email_idx').on(t.email)],
);

/**
 * Signed-in clinic staff. Only the SHA-256 of the cookie token is stored;
 * the session lives in the clinic's own database, so a cookie can never
 * open another cabinet.
 */
export const sessions = pgTable('sessions', {
  id: uuid('id').primaryKey().defaultRandom(),
  userId: uuid('user_id')
    .notNull()
    .references(() => users.id, { onDelete: 'cascade' }),
  tokenHash: text('token_hash').notNull().unique(),
  expiresAt: timestamp('expires_at', { withTimezone: true }).notNull(),
  userAgent: text('user_agent'),
  ip: text('ip'),
  /** Refreshed at most every few minutes (Sessions actives). */
  lastSeenAt: timestamp('last_seen_at', { withTimezone: true })
    .notNull()
    .defaultNow(),
  createdAt: timestamp('created_at', { withTimezone: true })
    .notNull()
    .defaultNow(),
});

/**
 * Weekly opening hours, keyed by day (Date.getDay(): "0" = Sunday). Each
 * day lists its opening periods ("HH:MM", local time), e.g. a lunch break
 * splits it in two; an empty list means closed.
 */
export type OpeningHours = Record<
  '0' | '1' | '2' | '3' | '4' | '5' | '6',
  { from: string; to: string }[]
>;

const DEFAULT_OPENING_HOURS: OpeningHours = {
  '0': [],
  '1': [{ from: '08:00', to: '18:00' }],
  '2': [{ from: '08:00', to: '18:00' }],
  '3': [{ from: '08:00', to: '18:00' }],
  '4': [{ from: '08:00', to: '18:00' }],
  '5': [{ from: '08:00', to: '18:00' }],
  '6': [{ from: '08:00', to: '13:00' }],
};

// ── Spaces ────────────────────────────────────────────────────────────────

/**
 * A cabinet's spaces (branches: Fès, Marrakech…). Fully isolated: patients,
 * appointments and staff of one space are invisible from another. The
 * responsible doctor (owner) can enter every space. Every cabinet has at
 * least one ("Espace principal", created by migration 0004).
 */
export const spaces = pgTable('spaces', {
  id: uuid('id').primaryKey().defaultRandom(),
  name: text('name').notNull(),
  city: text('city'),
  address: text('address'),
  phone: text('phone'),
  /** Shown on the agenda; booking outside them only gets a warning. */
  openingHours: jsonb('opening_hours')
    .$type<OpeningHours>()
    .notNull()
    .default(DEFAULT_OPENING_HOURS),
  /** Closed spaces keep their data, read by nobody but the owner. */
  active: boolean('active').notNull().default(true),
  ...timestamps,
});

/** Who works in which space (the owner works in all of them). */
export const spaceMembers = pgTable(
  'space_members',
  {
    spaceId: uuid('space_id')
      .notNull()
      .references(() => spaces.id, { onDelete: 'cascade' }),
    userId: uuid('user_id')
      .notNull()
      .references(() => users.id, { onDelete: 'cascade' }),
    createdAt: timestamp('created_at', { withTimezone: true })
      .notNull()
      .defaultNow(),
  },
  (t) => [primaryKey({ columns: [t.spaceId, t.userId] })],
);

// ── Patients ──────────────────────────────────────────────────────────────

export const sex = pgEnum('sex', ['male', 'female']);

export const bloodGroup = pgEnum('blood_group', [
  'A+',
  'A-',
  'B+',
  'B-',
  'AB+',
  'AB-',
  'O+',
  'O-',
]);

/**
 * Administrative patient record. Medical background lives in
 * medical_profiles, readable by doctors only. Records are never deleted,
 * only archived.
 */
export const patients = pgTable(
  'patients',
  {
    id: uuid('id').primaryKey().defaultRandom(),
    /** The space the file belongs to: invisible from the others. */
    spaceId: uuid('space_id')
      .notNull()
      .references(() => spaces.id, { onDelete: 'restrict' }),
    /** N° de dossier: sequential, generated by the database (no duplicates under load). */
    fileNumber: integer('file_number').generatedAlwaysAsIdentity().unique(),
    firstName: text('first_name').notNull(),
    lastName: text('last_name').notNull(),
    sex: sex('sex').notNull(),
    birthDate: date('birth_date'),
    /** Carte d'identité nationale */
    cin: text('cin'),
    phone: text('phone'),
    email: text('email'),
    address: text('address'),
    city: text('city'),
    /**
     * "none", or one of the cabinet's coverages: a built-in key (cnss,
     * private…, see clinic-api BUILT_IN_COVERAGES) or the name it typed.
     */
    coverage: text('coverage').notNull().default('none'),
    /** N° d'immatriculation / d'affiliation */
    coverageNumber: text('coverage_number'),
    /** Insurer name when coverage = private */
    insurer: text('insurer'),
    /**
     * How the patient came to the cabinet: a built-in key (word_of_mouth,
     * doctor, internet…, see clinic-api PATIENT_SOURCES) or the name of one of
     * the cabinet's own patient_sources.
     */
    source: text('source'),
    emergencyContactName: text('emergency_contact_name'),
    emergencyContactPhone: text('emergency_contact_phone'),
    /** Administrative note (never medical). */
    notes: text('notes'),
    archivedAt: timestamp('archived_at', { withTimezone: true }),
    /** Why the file was archived (asked when archiving; cleared on restore). */
    archiveReason: text('archive_reason'),
    createdBy: uuid('created_by').references(() => users.id, {
      onDelete: 'set null',
    }),
    ...timestamps,
  },
  (t) => [
    // The same person may have a file in each space they visit.
    uniqueIndex('patients_space_cin_idx')
      .on(t.spaceId, t.cin)
      .where(sql`${t.cin} is not null`),
    index('patients_space_name_idx').on(t.spaceId, t.lastName, t.firstName),
  ],
);

/** Antécédents: one per patient, doctors only. */
export const medicalProfiles = pgTable('medical_profiles', {
  patientId: uuid('patient_id')
    .primaryKey()
    .references(() => patients.id, { onDelete: 'cascade' }),
  bloodGroup: bloodGroup('blood_group'),
  medicalHistory: text('medical_history'),
  surgicalHistory: text('surgical_history'),
  familyHistory: text('family_history'),
  currentTreatments: text('current_treatments'),
  /** Habitudes: tabac, alcool, autres substances. */
  toxicHabits: text('toxic_habits'),
  gynecoHistory: text('gyneco_history'),
  riskFactors: text('risk_factors'),
  /** Shown at the top of every visit (e.g. "malentendant, parler fort"). */
  permanentNote: text('permanent_note'),
  /** Antécédents as one rich-text note (HTML), edited in the dossier's Interrogatoire tab. */
  antecedents: text('antecedents'),
  updatedBy: uuid('updated_by').references(() => users.id, {
    onDelete: 'set null',
  }),
  updatedAt: timestamp('updated_at', { withTimezone: true })
    .notNull()
    .defaultNow(),
});

/**
 * Constantes: one row per measurement session (weight, blood pressure…),
 * taken by any member of the staff. Every value is optional; IMC is
 * computed from weight and height, never stored.
 */
export const vitalSigns = pgTable(
  'vital_signs',
  {
    id: uuid('id').primaryKey().defaultRandom(),
    patientId: uuid('patient_id')
      .notNull()
      .references(() => patients.id, { onDelete: 'cascade' }),
    measuredAt: timestamp('measured_at', { withTimezone: true })
      .notNull()
      .defaultNow(),
    recordedBy: uuid('recorded_by').references(() => users.id, {
      onDelete: 'set null',
    }),
    /** The visit they were taken for (salle d'attente): reopened there to correct them. */
    appointmentId: uuid('appointment_id').references(() => appointments.id, {
      onDelete: 'set null',
    }),
    weightKg: numeric('weight_kg', { precision: 5, scale: 2 }),
    heightCm: numeric('height_cm', { precision: 4, scale: 1 }),
    temperatureC: numeric('temperature_c', { precision: 3, scale: 1 }),
    bloodGroup: bloodGroup('blood_group'),
    /** g/L, fasting. */
    glycemia: numeric('glycemia', { precision: 4, scale: 2 }),
    /** g/L, after a meal. */
    glycemiaPostprandial: numeric('glycemia_postprandial', {
      precision: 4,
      scale: 2,
    }),
    /** %. */
    hba1c: numeric('hba1c', { precision: 3, scale: 1 }),
    /** mmHg, right and left arm. */
    bpRightSystolic: smallint('bp_right_systolic'),
    bpRightDiastolic: smallint('bp_right_diastolic'),
    bpLeftSystolic: smallint('bp_left_systolic'),
    bpLeftDiastolic: smallint('bp_left_diastolic'),
    /** Beats per minute. */
    heartRate: smallint('heart_rate'),
    /** %. */
    spo2: smallint('spo2'),
    waistCm: numeric('waist_cm', { precision: 4, scale: 1 }),
    headCircumferenceCm: numeric('head_circumference_cm', {
      precision: 4,
      scale: 1,
    }),
    abdominalCircumferenceCm: numeric('abdominal_circumference_cm', {
      precision: 4,
      scale: 1,
    }),
    note: text('note'),
    createdAt: timestamp('created_at', { withTimezone: true })
      .notNull()
      .defaultNow(),
  },
  (t) => [
    index('vital_signs_patient_idx').on(t.patientId, t.measuredAt),
    index('vital_signs_appointment_idx').on(t.appointmentId),
  ],
);

// ── Agenda ────────────────────────────────────────────────────────────────

export const appointmentStatus = pgEnum('appointment_status', [
  'scheduled', // planifié
  'confirmed', // confirmé par le patient
  'arrived', // en salle d'attente
  'in_consultation', // avec le médecin
  'completed', // vu
  'no_show', // absent
  'cancelled', // annulé
]);

/**
 * Appointments of a space's agenda. The patient belongs to the same space;
 * a practitioner can't be booked twice at the same time, in any space.
 */
export const appointments = pgTable(
  'appointments',
  {
    id: uuid('id').primaryKey().defaultRandom(),
    spaceId: uuid('space_id')
      .notNull()
      .references(() => spaces.id, { onDelete: 'restrict' }),
    patientId: uuid('patient_id')
      .notNull()
      .references(() => patients.id, { onDelete: 'restrict' }),
    /** The doctor seeing the patient. */
    practitionerId: uuid('practitioner_id')
      .notNull()
      .references(() => users.id, { onDelete: 'restrict' }),
    startsAt: timestamp('starts_at', { withTimezone: true }).notNull(),
    endsAt: timestamp('ends_at', { withTimezone: true }).notNull(),
    status: appointmentStatus('status').notNull().default('scheduled'),
    /** Motif (short, shown on the agenda). */
    reason: text('reason'),
    /** The motifs picked from the cabinet's list (Paramètres › Motifs), by name: renaming one renames it here. */
    motifs: text('motifs').array().notNull().default(sql`'{}'::text[]`),
    /** Précision: details in the patient's words, beside the motifs (shown in the dossier's Motif). */
    motif: text('motif'),
    /** Front-desk note (never medical). */
    notes: text('notes'),
    /** Checked in at the front desk (waiting room order). */
    arrivedAt: timestamp('arrived_at', { withTimezone: true }),
    /** Came without an appointment: booked on arrival, straight into the waiting room. */
    walkIn: boolean('walk_in').notNull().default(false),
    /** Left the waiting room without being seen (the visit is cancelled; undone if they come back that day). */
    leftAt: timestamp('left_at', { withTimezone: true }),
    /** When the doctor took the patient (the visit's timer). */
    consultationStartedAt: timestamp('consultation_started_at', {
      withTimezone: true,
    }),
    /** When the doctor finished the visit ("Patients vus", latest first). */
    completedAt: timestamp('completed_at', { withTimezone: true }),
    createdBy: uuid('created_by').references(() => users.id, {
      onDelete: 'set null',
    }),
    ...timestamps,
  },
  (t) => [
    check('appointments_time_order', sql`${t.endsAt} > ${t.startsAt}`),
    index('appointments_space_starts_idx').on(t.spaceId, t.startsAt),
    index('appointments_practitioner_starts_idx').on(
      t.practitionerId,
      t.startsAt,
    ),
    index('appointments_patient_idx').on(t.patientId),
  ],
);

/**
 * The doctor's notes of one visit (doctors only): what brought the patient,
 * the constants taken, the examination, the diagnosis and what was decided.
 * One per appointment, saved as the doctor types.
 */
/**
 * Bilan biologique: one result per row (name and unit as chosen from the
 * catalog, the value as written, the day of the analysis), kept on the
 * patient across visits. Doctors only.
 */
export const labResults = pgTable(
  'lab_results',
  {
    id: uuid('id').primaryKey().defaultRandom(),
    patientId: uuid('patient_id')
      .notNull()
      .references(() => patients.id, { onDelete: 'cascade' }),
    /** The visit it was entered at, if any. */
    appointmentId: uuid('appointment_id').references(() => appointments.id, {
      onDelete: 'set null',
    }),
    /** "Glycémie à jeun", copied from the catalog (it may change; this stays). */
    name: text('name').notNull(),
    /** "g/L"; null for a qualitative result. */
    unit: text('unit'),
    /** As written: "1,05", "Négatif", "< 0,5". */
    value: text('value').notNull(),
    takenOn: date('taken_on').notNull(),
    createdBy: uuid('created_by').references(() => users.id, {
      onDelete: 'set null',
    }),
    createdAt: timestamp('created_at', { withTimezone: true })
      .notNull()
      .defaultNow(),
  },
  (t) => [index('lab_results_patient_idx').on(t.patientId, t.takenOn)],
);

/**
 * Cycle glycémique: the patient's sheet of readings at home, a row per day
 * (before and 2 h after each meal, in g/L), entered at the desk or by the
 * doctor. One row per patient and day.
 */
export const glycemiaDays = pgTable(
  'glycemia_days',
  {
    id: uuid('id').primaryKey().defaultRandom(),
    patientId: uuid('patient_id')
      .notNull()
      .references(() => patients.id, { onDelete: 'cascade' }),
    /** The visit it was entered at, if any. */
    appointmentId: uuid('appointment_id').references(() => appointments.id, {
      onDelete: 'set null',
    }),
    day: date('day').notNull(),
    fasting: numeric('fasting', { precision: 4, scale: 2 }),
    afterBreakfast: numeric('after_breakfast', { precision: 4, scale: 2 }),
    beforeLunch: numeric('before_lunch', { precision: 4, scale: 2 }),
    afterLunch: numeric('after_lunch', { precision: 4, scale: 2 }),
    beforeDinner: numeric('before_dinner', { precision: 4, scale: 2 }),
    afterDinner: numeric('after_dinner', { precision: 4, scale: 2 }),
    note: text('note'),
    createdBy: uuid('created_by').references(() => users.id, {
      onDelete: 'set null',
    }),
    ...timestamps,
  },
  (t) => [
    uniqueIndex('glycemia_days_patient_day_idx').on(t.patientId, t.day),
    check('glycemia_days_fasting_range', sql`${t.fasting} is null or ${t.fasting} between 0.1 and 9.99`),
    check('glycemia_days_after_breakfast_range', sql`${t.afterBreakfast} is null or ${t.afterBreakfast} between 0.1 and 9.99`),
    check('glycemia_days_before_lunch_range', sql`${t.beforeLunch} is null or ${t.beforeLunch} between 0.1 and 9.99`),
    check('glycemia_days_after_lunch_range', sql`${t.afterLunch} is null or ${t.afterLunch} between 0.1 and 9.99`),
    check('glycemia_days_before_dinner_range', sql`${t.beforeDinner} is null or ${t.beforeDinner} between 0.1 and 9.99`),
    check('glycemia_days_after_dinner_range', sql`${t.afterDinner} is null or ${t.afterDinner} between 0.1 and 9.99`),
  ],
);

/**
 * A doctor's saved phrases ("Examen cardio-pulmonaire normal…"), inserted
 * in one click into a consultation field. Each doctor has their own.
 */
export const phrases = pgTable(
  'phrases',
  {
    id: uuid('id').primaryKey().defaultRandom(),
    userId: uuid('user_id')
      .notNull()
      .references(() => users.id, { onDelete: 'cascade' }),
    /** The consultation field it belongs to (complaint, examination…). */
    field: text('field').notNull(),
    text: text('text').notNull(),
    ...timestamps,
  },
  (t) => [index('phrases_user_field_idx').on(t.userId, t.field)],
);

/**
 * A doctor's own take on an AMMPS medicine (the shared medicines database,
 * linked by its AMMPS id): their wording, their usual posology, a favorite,
 * or hidden from their suggestions. Empty fields mean "as the AMMPS says".
 * `base_*` keep the AMMPS name and dosage as they were when the doctor last
 * saved, so a later AMMPS change can be shown to them. Each doctor has their own.
 */
export const medicationOverrides = pgTable(
  'medication_overrides',
  {
    id: uuid('id').primaryKey().defaultRandom(),
    practitionerId: uuid('practitioner_id')
      .notNull()
      .references(() => users.id, { onDelete: 'cascade' }),
    ammpsId: integer('ammps_id').notNull(),
    /** "1 cp matin et soir", filled in when the medicine is picked. */
    defaultPosology: text('default_posology'),
    /** "7 jours", "QSP 1 mois". */
    defaultDuration: text('default_duration'),
    isFavorite: boolean('is_favorite').notNull().default(false),
    isHidden: boolean('is_hidden').notNull().default(false),
    baseName: text('base_name'),
    baseDosage: text('base_dosage'),
    ...timestamps,
  },
  (t) => [
    uniqueIndex('medication_overrides_practitioner_ammps_idx').on(t.practitionerId, t.ammpsId),
  ],
);

/**
 * Medicines outside the AMMPS list that a doctor prescribes (magistral
 * preparations, imported products…), suggested alongside the AMMPS ones.
 * Each doctor has their own.
 */
export const customMedications = pgTable(
  'custom_medications',
  {
    id: uuid('id').primaryKey().defaultRandom(),
    practitionerId: uuid('practitioner_id')
      .notNull()
      .references(() => users.id, { onDelete: 'cascade' }),
    name: text('name').notNull(),
    /** Substance(s) active(s). */
    substances: text('substances'),
    dosage: text('dosage'),
    form: text('form'),
    presentation: text('presentation'),
    defaultPosology: text('default_posology'),
    defaultDuration: text('default_duration'),
    isFavorite: boolean('is_favorite').notNull().default(false),
    ...timestamps,
  },
  (t) => [
    // The same medicine twice for one doctor is a mistake (name and dosage, case aside).
    uniqueIndex('custom_medications_practitioner_name_idx').on(
      t.practitionerId,
      sql`lower(${t.name})`,
      sql`lower(coalesce(${t.dosage}, ''))`,
    ),
  ],
);

/** Why the cabinet or a doctor isn't working (Congés et absences). */
export const closureKind = pgEnum('closure_kind', [
  'vacation',
  'day_off',
  'training',
  'sick',
  'other',
]);

/**
 * Whole days off: the whole cabinet (no practitioner) or one doctor. No
 * booking falls in them; appointments already there are shown to be moved.
 */
export const closures = pgTable(
  'closures',
  {
    id: uuid('id').primaryKey().defaultRandom(),
    /** Null: the whole cabinet is closed. */
    practitionerId: uuid('practitioner_id').references(() => users.id, {
      onDelete: 'cascade',
    }),
    kind: closureKind('kind').notNull(),
    /** Both days included, on the cabinet's calendar. */
    startsOn: date('starts_on').notNull(),
    endsOn: date('ends_on').notNull(),
    note: text('note'),
    createdBy: uuid('created_by').references(() => users.id, {
      onDelete: 'set null',
    }),
    ...timestamps,
  },
  (t) => [
    check('closures_dates_order', sql`${t.endsOn} >= ${t.startsOn}`),
    index('closures_dates_idx').on(t.startsOn, t.endsOn),
  ],
);

export const consultations = pgTable(
  'consultations',
  {
    id: uuid('id').primaryKey().defaultRandom(),
    appointmentId: uuid('appointment_id')
      .notNull()
      .unique()
      .references(() => appointments.id, { onDelete: 'cascade' }),
    patientId: uuid('patient_id')
      .notNull()
      .references(() => patients.id, { onDelete: 'restrict' }),
    practitionerId: uuid('practitioner_id').references(() => users.id, {
      onDelete: 'set null',
    }),
    /** Motif de consultation, in the patient's words. */
    complaint: text('complaint'),
    /** Histoire de la maladie (anamnèse). */
    history: text('history'),
    examination: text('examination'),
    diagnosis: text('diagnosis'),
    /** Conduite à tenir: treatment, tests, advice, follow-up. */
    plan: text('plan'),
    /** Constantes: blood pressure (mmHg), pulse (bpm), SpO2 (%), height (cm). */
    systolic: smallint('systolic'),
    diastolic: smallint('diastolic'),
    heartRate: smallint('heart_rate'),
    spo2: smallint('spo2'),
    heightCm: smallint('height_cm'),
    /** °C, kg and g/L. */
    temperature: numeric('temperature', { precision: 4, scale: 1 }),
    weightKg: numeric('weight_kg', { precision: 5, scale: 1 }),
    glycemia: numeric('glycemia', { precision: 4, scale: 2 }),
    /** Glycémie postprandiale (g/L) and HbA1c (%). */
    glycemiaPostprandial: numeric('glycemia_postprandial', {
      precision: 4,
      scale: 2,
    }),
    hba1c: numeric('hba1c', { precision: 3, scale: 1 }),
    /** Shown once at the patient's next visit ("contrôler la TA"). */
    nextVisitNote: text('next_visit_note'),
    ...timestamps,
  },
  (t) => [index('consultations_patient_idx').on(t.patientId)],
);

/**
 * One line of an ordonnance, as the doctor wrote it: a snapshot that never
 * changes once saved, whatever happens to the AMMPS list or the doctor's
 * own wording later. The ids only say where it was picked from (to warn
 * when renewing a medicine since withdrawn); older lines have none.
 */
export type PrescriptionItem = {
  /** "Amlodipine 5 mg, comprimé" */
  medication: string;
  /** "1 cp le matin" */
  posology: string | null;
  /** "3 mois", "QSP 1 mois" */
  duration: string | null;
  /** Picked from the AMMPS list (medicines database, no key across databases). */
  ammpsId?: number | null;
  /** Picked from the doctor's own medicines (custom_medications.id). */
  customMedicationId?: string | null;
};

/**
 * The ordonnance of one visit (doctors only), printed on the cabinet's
 * letterhead. One per appointment, saved as the doctor types.
 */
export const prescriptions = pgTable(
  'prescriptions',
  {
    id: uuid('id').primaryKey().defaultRandom(),
    appointmentId: uuid('appointment_id')
      .notNull()
      .unique()
      .references(() => appointments.id, { onDelete: 'cascade' }),
    patientId: uuid('patient_id')
      .notNull()
      .references(() => patients.id, { onDelete: 'restrict' }),
    practitionerId: uuid('practitioner_id').references(() => users.id, {
      onDelete: 'set null',
    }),
    items: jsonb('items').$type<PrescriptionItem[]>().notNull().default([]),
    /** Advice printed under the lines ("à prendre au cours des repas"). */
    notes: text('notes'),
    /**
     * The whole ordonnance as the doctor reworded it in the editor
     * (sanitized HTML): printed instead of the lines and advice. Null while
     * they haven't touched it — the lines are printed as they are.
     */
    body: text('body'),
    ...timestamps,
  },
  (t) => [index('prescriptions_patient_idx').on(t.patientId)],
);

// ── Certificats ───────────────────────────────────────────────────────────

/** A certificate for one day, or for a period (repos, arrêt de travail). */
export const certificateKind = pgEnum('certificate_kind', ['day', 'period']);

/**
 * A medical certificate given to a patient (doctors only), printed on the
 * cabinet's letterhead. A legal document: never edited once given; a
 * mistake is cancelled, and stays in the history marked so.
 */
export const certificates = pgTable(
  'certificates',
  {
    id: uuid('id').primaryKey().defaultRandom(),
    patientId: uuid('patient_id')
      .notNull()
      .references(() => patients.id, { onDelete: 'restrict' }),
    /** The visit it was written at, if any. */
    appointmentId: uuid('appointment_id').references(() => appointments.id, {
      onDelete: 'set null',
    }),
    practitionerId: uuid('practitioner_id').references(() => users.id, {
      onDelete: 'set null',
    }),
    kind: certificateKind('kind').notNull(),
    /** The day, or the first day of the period. */
    startsOn: date('starts_on').notNull(),
    /** Last day of the period (inclusive); null for a one-day certificate. */
    endsOn: date('ends_on'),
    /** The text as printed: sanitized HTML from the editor. */
    body: text('body').notNull(),
    /** Given to someone with the patient (a parent, a spouse…); null: the patient. */
    companionName: text('companion_name'),
    cancelledAt: timestamp('cancelled_at', { withTimezone: true }),
    cancelledBy: uuid('cancelled_by').references(() => users.id, {
      onDelete: 'set null',
    }),
    ...timestamps,
  },
  (t) => [
    index('certificates_patient_idx').on(t.patientId),
    check(
      'certificates_period',
      sql`(${t.kind} = 'day' and ${t.endsOn} is null) or (${t.kind} = 'period' and ${t.endsOn} >= ${t.startsOn})`,
    ),
  ],
);

/**
 * A doctor's own certificate models (arrêt de travail, aptitude au sport…):
 * text with blanks ({patient}, {du}, {au}, {jours}…) filled in when used.
 */
export const certificateModels = pgTable(
  'certificate_models',
  {
    id: uuid('id').primaryKey().defaultRandom(),
    practitionerId: uuid('practitioner_id')
      .notNull()
      .references(() => users.id, { onDelete: 'cascade' }),
    name: text('name').notNull(),
    body: text('body').notNull(),
    ...timestamps,
  },
  (t) => [
    uniqueIndex('certificate_models_name_idx').on(t.practitionerId, sql`lower(${t.name})`),
  ],
);

/**
 * Bilan biologique: the analyses the doctor asks the patient to have done,
 * as printed (sanitized HTML from the editor). Saved, reprinted, taken up
 * again at a later visit.
 */
export const labRequests = pgTable(
  'lab_requests',
  {
    id: uuid('id').primaryKey().defaultRandom(),
    patientId: uuid('patient_id')
      .notNull()
      .references(() => patients.id, { onDelete: 'restrict' }),
    /** The visit it was written at, if any. */
    appointmentId: uuid('appointment_id').references(() => appointments.id, {
      onDelete: 'set null',
    }),
    practitionerId: uuid('practitioner_id').references(() => users.id, {
      onDelete: 'set null',
    }),
    /**
     * Written for someone with the patient (a spouse, a parent…) instead of
     * the patient: their name, printed in place of the patient's.
     */
    companionName: text('companion_name'),
    body: text('body').notNull(),
    ...timestamps,
  },
  (t) => [index('lab_requests_patient_idx').on(t.patientId)],
);

/** A letter (to a colleague, a hospital…) or a compte rendu of the consultation. */
export const letterKind = pgEnum('letter_kind', ['letter', 'report']);

/**
 * Lettres and comptes rendus: what the doctor writes about the patient, as
 * printed (sanitized HTML from the editor). Saved, corrected, reprinted.
 */
export const letters = pgTable(
  'letters',
  {
    id: uuid('id').primaryKey().defaultRandom(),
    patientId: uuid('patient_id')
      .notNull()
      .references(() => patients.id, { onDelete: 'restrict' }),
    /** The visit it was written at, if any. */
    appointmentId: uuid('appointment_id').references(() => appointments.id, {
      onDelete: 'set null',
    }),
    practitionerId: uuid('practitioner_id').references(() => users.id, {
      onDelete: 'set null',
    }),
    kind: letterKind('kind').notNull().default('letter'),
    body: text('body').notNull(),
    ...timestamps,
  },
  (t) => [index('letters_patient_idx').on(t.patientId, t.kind)],
);

/** Each doctor's own bilans ("Bilan prénatal du 1er trimestre"…), offered with Cabinova's. */
export const labRequestModels = pgTable(
  'lab_request_models',
  {
    id: uuid('id').primaryKey().defaultRandom(),
    practitionerId: uuid('practitioner_id')
      .notNull()
      .references(() => users.id, { onDelete: 'cascade' }),
    name: text('name').notNull(),
    /** The analyses it asks for (sanitized HTML). */
    body: text('body').notNull(),
    ...timestamps,
  },
  (t) => [
    uniqueIndex('lab_request_models_name_idx').on(t.practitionerId, sql`lower(${t.name})`),
  ],
);

/** What a doctor's own model writes (certificats and bilans have their own tables). */
/** One side of a letterhead: French (start) or Arabic (end), as on Moroccan papers. */
export type LetterheadSide = {
  /** « Dr. Hind OUAKRIM ». */
  name: string;
  /** Specialty lines, under the name. */
  lines: string[];
  /** Everything else (diplomas, what the doctor treats…): rich text, cleaned HTML. */
  body: string;
};

/** Paramètres › Papier à en-tête: what the doctor's printed documents carry. */
export type LetterheadContent = {
  /** Accent colour (#rrggbb): the name, the rules, the footer band. */
  color: string;
  /** The logo, faint, behind the text. */
  watermark: boolean;
  /** How faint, in % (3–30); 7 when saved before it existed. */
  watermarkOpacity?: number;
  /** data:image/… URL (png, jpeg, webp, svg), or null. */
  logo: string | null;
  fr: LetterheadSide;
  ar: LetterheadSide;
  /** The footer band's text (address, phone): rich text, cleaned HTML. */
  footer: string;
};

/**
 * Each doctor's letterhead: printed on their ordonnances, certificats,
 * lettres, comptes rendus and bilans instead of the plain header.
 */
export const letterheads = pgTable('letterheads', {
  practitionerId: uuid('practitioner_id')
    .primaryKey()
    .references(() => users.id, { onDelete: 'cascade' }),
  content: jsonb('content').$type<LetterheadContent>().notNull(),
  ...timestamps,
});

export const documentModelKind = pgEnum('document_model_kind', ['letter', 'report', 'prescription']);

/**
 * Each doctor's own models (Paramètres › Mes modèles): a lettre or a
 * compte rendu to start from (sanitized HTML, with the certificates' blanks),
 * or an ordonnance type — its lines and advice, added in one click.
 */
export const documentModels = pgTable(
  'document_models',
  {
    id: uuid('id').primaryKey().defaultRandom(),
    practitionerId: uuid('practitioner_id')
      .notNull()
      .references(() => users.id, { onDelete: 'cascade' }),
    kind: documentModelKind('kind').notNull(),
    name: text('name').notNull(),
    /** Lettre, compte rendu: the text (sanitized HTML). */
    body: text('body'),
    /** Ordonnance: its lines, as on an ordonnance. */
    items: jsonb('items').$type<PrescriptionItem[]>().notNull().default([]),
    /** Ordonnance: the advice printed under the lines. */
    notes: text('notes'),
    ...timestamps,
  },
  (t) => [
    uniqueIndex('document_models_name_idx').on(t.practitionerId, t.kind, sql`lower(${t.name})`),
  ],
);

/** What a patient's document is, to find it again in the list. */
export const documentCategory = pgEnum('document_category', [
  'lab',
  'imaging',
  'prescription',
  'report',
  'administrative',
  'other',
]);

/**
 * A file brought by the patient (analyses, radio, old ordonnance, mutuelle
 * papers…), scanned or photographed at the reception. The file itself is in
 * the platform's object storage under `storage_key`; this is what we know of it.
 */
export const patientDocuments = pgTable(
  'patient_documents',
  {
    id: uuid('id').primaryKey().defaultRandom(),
    patientId: uuid('patient_id')
      .notNull()
      .references(() => patients.id, { onDelete: 'restrict' }),
    category: documentCategory('category').notNull().default('other'),
    /** The file's name as uploaded, shown and given back on download. */
    name: text('name').notNull(),
    contentType: text('content_type').notNull(),
    /** In bytes. */
    size: integer('size').notNull(),
    storageKey: text('storage_key').notNull().unique(),
    uploadedBy: uuid('uploaded_by').references(() => users.id, { onDelete: 'set null' }),
    ...timestamps,
  },
  (t) => [index('patient_documents_patient_idx').on(t.patientId)],
);

// ── Encaissements ─────────────────────────────────────────────────────────
// Amounts are integers in centimes of MAD, like the platform's invoices.

/** The cabinet's price list (Paramètres › Tarifs), used when checking out a visit. */
export const acts = pgTable(
  'acts',
  {
    id: uuid('id').primaryKey().defaultRandom(),
    name: text('name').notNull(),
    /** Short code ("CS", "CTR", "BL+CG"), shown on the agenda and searched by. */
    abbreviation: text('abbreviation'),
    /** Its colour on the agenda (one of ACT_COLORS, or a custom "#rrggbb"): appointments whose motif is this act wear it. */
    color: text('color').notNull().default('blue'),
    price: integer('price').notNull(),
    /** Archived acts stay on past visits but are no longer offered. */
    active: boolean('active').notNull().default(true),
    ...timestamps,
  },
  (t) => [
    check('acts_price_positive', sql`${t.price} >= 0`),
    check(
      'acts_color_known',
      sql`${t.color} in ('blue', 'green', 'purple', 'orange', 'amber', 'yellow', 'red', 'brand', 'gray') or ${t.color} ~ '^#[0-9a-f]{6}$'`,
    ),
    uniqueIndex('acts_name_idx').on(sql`lower(${t.name})`),
  ],
);

export const mutuelleStatus = pgEnum('mutuelle_status', [
  'to_send', // à envoyer
  'sent', // envoyé
  'reimbursed', // remboursé
  'rejected', // rejeté
]);

/**
 * What a visit costs (honoraires): one per appointment, its acts in
 * charge_items. The balance is the total minus what was paid.
 */
export const charges = pgTable(
  'charges',
  {
    id: uuid('id').primaryKey().defaultRandom(),
    spaceId: uuid('space_id')
      .notNull()
      .references(() => spaces.id, { onDelete: 'restrict' }),
    patientId: uuid('patient_id')
      .notNull()
      .references(() => patients.id, { onDelete: 'restrict' }),
    appointmentId: uuid('appointment_id')
      .notNull()
      .unique()
      .references(() => appointments.id, { onDelete: 'restrict' }),
    /** The doctor of the visit (revenue per doctor). */
    practitionerId: uuid('practitioner_id')
      .notNull()
      .references(() => users.id, { onDelete: 'restrict' }),
    /** What the patient owes: the acts, less the remboursement. */
    total: integer('total').notNull(),
    /**
     * Remboursement: a reduction the doctor grants on the acts (never
     * received, so never revenue). The acts' sum is total + discount.
     */
    discount: integer('discount').notNull().default(0),
    /** The visit goes to the patient's mutuelle (the desk prepares the feuille de soins). */
    mutuelle: boolean('mutuelle').notNull().default(false),
    /** Not used by the app: Comptabilité shows `mutuelle` (Oui / Non) instead. */
    mutuelleStatus: mutuelleStatus('mutuelle_status').notNull().default('to_send'),
    /** « Facture » : a payment receipt of the visit was printed or saved as a PDF. */
    invoiced: boolean('invoiced').notNull().default(false),
    createdBy: uuid('created_by').references(() => users.id, {
      onDelete: 'set null',
    }),
    ...timestamps,
  },
  (t) => [
    check('charges_total_positive', sql`${t.total} >= 0`),
    check('charges_discount_positive', sql`${t.discount} >= 0`),
    index('charges_patient_idx').on(t.patientId),
    index('charges_space_idx').on(t.spaceId),
  ],
);

/** The acts of a visit, label and price copied so later price changes don't rewrite history. */
export const chargeItems = pgTable(
  'charge_items',
  {
    id: uuid('id').primaryKey().defaultRandom(),
    chargeId: uuid('charge_id')
      .notNull()
      .references(() => charges.id, { onDelete: 'cascade' }),
    actId: uuid('act_id').references(() => acts.id, { onDelete: 'set null' }),
    label: text('label').notNull(),
    unitPrice: integer('unit_price').notNull(),
    quantity: smallint('quantity').notNull().default(1),
    position: smallint('position').notNull().default(0),
  },
  (t) => [
    check('charge_items_price_positive', sql`${t.unitPrice} >= 0`),
    check('charge_items_quantity_positive', sql`${t.quantity} > 0`),
    index('charge_items_charge_idx').on(t.chargeId),
  ],
);

export const paymentMethod = pgEnum('payment_method', [
  'cash', // espèces
  'card', // carte bancaire
  'cheque',
  'transfer', // virement
]);

export const paymentKind = pgEnum('payment_kind', ['payment', 'refund']);

/** Receipt numbers ("R-2026-000042"), one series for the cabinet. */
export const receiptNumberSeq = pgSequence('receipt_number_seq');

/**
 * Money received for a visit, or given back (refund). Never deleted: a
 * mistake is cancelled with a reason; a closed day can't change.
 */
export const payments = pgTable(
  'payments',
  {
    id: uuid('id').primaryKey().defaultRandom(),
    spaceId: uuid('space_id')
      .notNull()
      .references(() => spaces.id, { onDelete: 'restrict' }),
    patientId: uuid('patient_id')
      .notNull()
      .references(() => patients.id, { onDelete: 'restrict' }),
    chargeId: uuid('charge_id')
      .notNull()
      .references(() => charges.id, { onDelete: 'restrict' }),
    kind: paymentKind('kind').notNull().default('payment'),
    method: paymentMethod('method').notNull(),
    /** Always positive; a refund takes money out. */
    amount: integer('amount').notNull(),
    /** Cheque number, transfer reference… */
    reference: text('reference'),
    /** Payments only (refunds have none). */
    receiptNumber: text('receipt_number').unique(),
    /** Refunds: why. */
    reason: text('reason'),
    receivedAt: timestamp('received_at', { withTimezone: true })
      .notNull()
      .defaultNow(),
    receivedBy: uuid('received_by').references(() => users.id, {
      onDelete: 'set null',
    }),
    cancelledAt: timestamp('cancelled_at', { withTimezone: true }),
    cancelledBy: uuid('cancelled_by').references(() => users.id, {
      onDelete: 'set null',
    }),
    cancelReason: text('cancel_reason'),
  },
  (t) => [
    check('payments_amount_positive', sql`${t.amount} > 0`),
    index('payments_space_received_idx').on(t.spaceId, t.receivedAt),
    index('payments_charge_idx').on(t.chargeId),
    index('payments_patient_idx').on(t.patientId),
  ],
);

/**
 * Clôture de caisse: a space's day, closed once. The desk counts the cash
 * without seeing what's expected; the owner sees the difference.
 */
export const cashCloses = pgTable(
  'cash_closes',
  {
    id: uuid('id').primaryKey().defaultRandom(),
    spaceId: uuid('space_id')
      .notNull()
      .references(() => spaces.id, { onDelete: 'restrict' }),
    /** The Moroccan day closed. */
    day: date('day').notNull(),
    /** Net received per method that day (payments minus refunds). */
    expected: jsonb('expected')
      .$type<Record<'cash' | 'card' | 'cheque' | 'transfer', number>>()
      .notNull(),
    countedCash: integer('counted_cash').notNull(),
    note: text('note'),
    closedBy: uuid('closed_by').references(() => users.id, {
      onDelete: 'set null',
    }),
    closedAt: timestamp('closed_at', { withTimezone: true })
      .notNull()
      .defaultNow(),
  },
  (t) => [uniqueIndex('cash_closes_space_day_idx').on(t.spaceId, t.day)],
);

// ── Notifications ─────────────────────────────────────────────────────────

/**
 * The bell: one row per recipient. `dedupeKey` keeps one event from arriving
 * twice ("appointment:<id>:arrived", "quote:<id>"…).
 */
export const notifications = pgTable(
  'notifications',
  {
    id: uuid('id').primaryKey().defaultRandom(),
    userId: uuid('user_id')
      .notNull()
      .references(() => users.id, { onDelete: 'cascade' }),
    /** "arrived" | "no_show" | "cancelled" | "team" | "billing" */
    kind: text('kind').notNull(),
    /** French, for rows older than `code` and as a fallback. */
    title: text('title').notNull(),
    body: text('body'),
    /** What the app translates, in each reader's language. */
    code: text('code'),
    params: jsonb('params'),
    /** Where the notification leads in the app. */
    href: text('href'),
    dedupeKey: text('dedupe_key').notNull(),
    readAt: timestamp('read_at', { withTimezone: true }),
    createdAt: timestamp('created_at', { withTimezone: true })
      .notNull()
      .defaultNow(),
  },
  (t) => [
    uniqueIndex('notifications_user_key_idx').on(t.userId, t.dedupeKey),
    index('notifications_user_idx').on(t.userId, t.createdAt),
  ],
);

/** Between the password and the second-factor code; no session exists yet. */
export const twoFactorChallenges = pgTable('two_factor_challenges', {
  id: uuid('id').primaryKey().defaultRandom(),
  userId: uuid('user_id')
    .notNull()
    .references(() => users.id, { onDelete: 'cascade' }),
  tokenHash: text('token_hash').notNull().unique(),
  remember: boolean('remember').notNull().default(true),
  attempts: integer('attempts').notNull().default(0),
  expiresAt: timestamp('expires_at', { withTimezone: true }).notNull(),
  createdAt: timestamp('created_at', { withTimezone: true })
    .notNull()
    .defaultNow(),
});

/**
 * The cabinet's journal (Paramètres › Journal d'activité): who did what,
 * kept a year. Names are copied, so an entry outlives the account or the
 * record it mentions; it never holds medical content.
 */
export const activityLogs = pgTable(
  'activity_logs',
  {
    id: uuid('id').primaryKey().defaultRandom(),
    userId: uuid('user_id').references(() => users.id, {
      onDelete: 'set null',
    }),
    actorName: text('actor_name'),
    /** e.g. "patient.update". */
    action: text('action').notNull(),
    entity: text('entity'),
    entityId: uuid('entity_id'),
    /** The record, in words: "ALAOUI Omar". */
    target: text('target'),
    detail: text('detail'),
    ip: text('ip'),
    createdAt: timestamp('created_at', { withTimezone: true })
      .notNull()
      .defaultNow(),
  },
  (t) => [
    index('activity_logs_created_idx').on(t.createdAt),
    index('activity_logs_user_idx').on(t.userId, t.createdAt),
    index('activity_logs_entity_idx').on(t.entityId, t.createdAt),
  ],
);

// ── Team meetings (Google Meet) ───────────────────────────────────────────

/**
 * Single row: the Google account the responsible doctor connected. Meetings
 * are events of its calendar, with a Meet link. Only the refresh token is
 * kept, encrypted with the master key (bound to the cabinet).
 */
export const googleConnection = pgTable(
  'google_connection',
  {
    id: smallint('id').primaryKey().default(1),
    email: text('email').notNull(),
    refreshToken: text('refresh_token').notNull(),
    keyVersion: integer('key_version').notNull(),
    connectedBy: uuid('connected_by').references(() => users.id, {
      onDelete: 'set null',
    }),
    connectedAt: timestamp('connected_at', { withTimezone: true })
      .notNull()
      .defaultNow(),
  },
  (t) => [check('google_connection_single_row', sql`${t.id} = 1`)],
);

/** A team meeting: a Google Calendar event with its Meet link. */
export const meetings = pgTable(
  'meetings',
  {
    id: uuid('id').primaryKey().defaultRandom(),
    title: text('title').notNull(),
    startsAt: timestamp('starts_at', { withTimezone: true }).notNull(),
    endsAt: timestamp('ends_at', { withTimezone: true }).notNull(),
    meetUrl: text('meet_url').notNull(),
    googleEventId: text('google_event_id').notNull(),
    createdBy: uuid('created_by').references(() => users.id, {
      onDelete: 'set null',
    }),
    cancelledAt: timestamp('cancelled_at', { withTimezone: true }),
    createdAt: timestamp('created_at', { withTimezone: true })
      .notNull()
      .defaultNow(),
  },
  (t) => [index('meetings_starts_idx').on(t.startsAt)],
);

export const meetingParticipants = pgTable(
  'meeting_participants',
  {
    meetingId: uuid('meeting_id')
      .notNull()
      .references(() => meetings.id, { onDelete: 'cascade' }),
    userId: uuid('user_id')
      .notNull()
      .references(() => users.id, { onDelete: 'cascade' }),
  },
  (t) => [
    primaryKey({ columns: [t.meetingId, t.userId] }),
    index('meeting_participants_user_idx').on(t.userId),
  ],
);

/**
 * Staff chat (Messages): a conversation between two colleagues, a named
 * group, or the whole cabinet's room (one, everyone in it). Messages stay
 * in the cabinet's own database, like everything else.
 */
export const conversations = pgTable(
  'conversations',
  {
    id: uuid('id').primaryKey().defaultRandom(),
    /** "direct" | "group" | "cabinet" */
    kind: text('kind').notNull(),
    /** Groups only. */
    name: text('name'),
    /** Two colleagues' ids, sorted: one direct conversation per pair. */
    directKey: text('direct_key').unique(),
    createdBy: uuid('created_by').references(() => users.id, {
      onDelete: 'set null',
    }),
    lastMessageAt: timestamp('last_message_at', { withTimezone: true }),
    ...timestamps,
  },
  (t) => [
    check(
      'conversations_kind',
      sql`${t.kind} in ('direct', 'group', 'cabinet')`,
    ),
    uniqueIndex('conversations_cabinet_idx')
      .on(t.kind)
      .where(sql`${t.kind} = 'cabinet'`),
  ],
);

/** Who is in a conversation, and how each one sees it. */
export const conversationMembers = pgTable(
  'conversation_members',
  {
    conversationId: uuid('conversation_id')
      .notNull()
      .references(() => conversations.id, { onDelete: 'cascade' }),
    userId: uuid('user_id')
      .notNull()
      .references(() => users.id, { onDelete: 'cascade' }),
    /** Messages after this are unread. */
    lastReadAt: timestamp('last_read_at', { withTimezone: true }),
    pinnedAt: timestamp('pinned_at', { withTimezone: true }),
    /** Muted: no unread count in the sidebar. */
    mutedAt: timestamp('muted_at', { withTimezone: true }),
    /** Hidden from the list until a new message comes in. */
    archivedAt: timestamp('archived_at', { withTimezone: true }),
    joinedAt: timestamp('joined_at', { withTimezone: true })
      .notNull()
      .defaultNow(),
  },
  (t) => [
    primaryKey({ columns: [t.conversationId, t.userId] }),
    index('conversation_members_user_idx').on(t.userId),
  ],
);

export const chatMessages = pgTable(
  'chat_messages',
  {
    id: uuid('id').primaryKey().defaultRandom(),
    conversationId: uuid('conversation_id')
      .notNull()
      .references(() => conversations.id, { onDelete: 'cascade' }),
    senderId: uuid('sender_id')
      .notNull()
      .references(() => users.id, { onDelete: 'restrict' }),
    body: text('body').notNull(),
    createdAt: timestamp('created_at', { withTimezone: true })
      .notNull()
      .defaultNow(),
  },
  (t) => [
    check('chat_messages_body', sql`char_length(${t.body}) between 1 and 4000`),
    index('chat_messages_conversation_idx').on(t.conversationId, t.createdAt),
  ],
);

/**
 * A doctor's quick message to the front desk ("Faites entrer le patient
 * suivant"): one row per secretary of the space, shown to them at once as
 * a dialog with a sound, until they acknowledge it.
 */
export const staffAlerts = pgTable(
  'staff_alerts',
  {
    id: uuid('id').primaryKey().defaultRandom(),
    spaceId: uuid('space_id')
      .notNull()
      .references(() => spaces.id, { onDelete: 'cascade' }),
    senderId: uuid('sender_id')
      .notNull()
      .references(() => users.id, { onDelete: 'cascade' }),
    recipientId: uuid('recipient_id')
      .notNull()
      .references(() => users.id, { onDelete: 'cascade' }),
    /** One of clinic-api QUICK_MESSAGES (the text is the reader's language). */
    kind: text('kind').notNull(),
    createdAt: timestamp('created_at', { withTimezone: true })
      .notNull()
      .defaultNow(),
    seenAt: timestamp('seen_at', { withTimezone: true }),
  },
  (t) => [
    index('staff_alerts_pending_idx')
      .on(t.recipientId, t.createdAt)
      .where(sql`${t.seenAt} is null`),
  ],
);

/** Sources the cabinet added to the patient form's Source list (beside the built-in ones). */
export const patientSources = pgTable(
  'patient_sources',
  {
    id: uuid('id').primaryKey().defaultRandom(),
    name: text('name').notNull(),
    createdBy: uuid('created_by').references(() => users.id, { onDelete: 'set null' }),
    ...timestamps,
  },
  // The same source twice (case aside) is a mistake.
  (t) => [uniqueIndex('patient_sources_name_idx').on(sql`lower(${t.name})`)],
);

/**
 * The patient form's Couverture list (Paramètres › Couvertures), started with
 * the Moroccan schemes (kept under their built-in key, so they stay
 * translated). A removed one stays on the files that use it.
 */
export const coverages = pgTable(
  'coverages',
  {
    id: uuid('id').primaryKey().defaultRandom(),
    /** What patients.coverage holds: a built-in key, or the name as typed. */
    name: text('name').notNull(),
    createdBy: uuid('created_by').references(() => users.id, { onDelete: 'set null' }),
    ...timestamps,
  },
  (t) => [uniqueIndex('coverages_name_idx').on(sql`lower(${t.name})`)],
);

/**
 * Note RDV: the doctor, from the dossier, asks the desk for the patient's
 * next visit (an act, in N days or months). The desk sees it on the
 * patient's file and books it (the form starts from it, the desk picks the
 * slot); then it is done, with the appointment booked.
 */
export const appointmentNotes = pgTable(
  'appointment_notes',
  {
    id: uuid('id').primaryKey().defaultRandom(),
    patientId: uuid('patient_id')
      .notNull()
      .references(() => patients.id, { onDelete: 'cascade' }),
    /** The doctor who asked; the appointment is with them by default. */
    practitionerId: uuid('practitioner_id').references(() => users.id, { onDelete: 'set null' }),
    /** The act's name, as appointments keep it (their reason). */
    act: text('act').notNull(),
    /** In `amount` days or months, counted from the day it was written. */
    amount: smallint('amount').notNull(),
    unit: text('unit').notNull(),
    /** The day it points to. */
    targetOn: date('target_on').notNull(),
    note: text('note'),
    /** The visit it was written during, if any. */
    appointmentId: uuid('appointment_id').references(() => appointments.id, { onDelete: 'set null' }),
    /** Booked: the appointment the desk made from it. */
    bookedAppointmentId: uuid('booked_appointment_id').references(() => appointments.id, {
      onDelete: 'set null',
    }),
    doneAt: timestamp('done_at', { withTimezone: true }),
    createdBy: uuid('created_by').references(() => users.id, { onDelete: 'set null' }),
    ...timestamps,
  },
  (t) => [
    check('appointment_notes_unit', sql`${t.unit} in ('days', 'months')`),
    check('appointment_notes_amount', sql`${t.amount} between 1 and 365`),
    // One note per patient waiting to be booked: the doctor edits it.
    uniqueIndex('appointment_notes_pending_idx').on(t.patientId).where(sql`${t.doneAt} is null`),
  ],
);

/**
 * The cabinet's own analyses for the Bilan tab, beside the built-in list
 * (lib/lab-results.ts in the clinic app): added by doctors, a name and its
 * usual unit. Results keep the name they were recorded with; a removed one
 * stays on past results.
 */
export const labTests = pgTable(
  'lab_tests',
  {
    id: uuid('id').primaryKey().defaultRandom(),
    name: text('name').notNull(),
    unit: text('unit'),
    createdBy: uuid('created_by').references(() => users.id, { onDelete: 'set null' }),
    ...timestamps,
  },
  (t) => [uniqueIndex('lab_tests_name_idx').on(sql`lower(${t.name})`)],
);

/**
 * The booking form's motifs (Paramètres › Motifs): one list for the whole
 * cabinet, started with common ones. An appointment keeps the names it was
 * booked with; a removed motif stays on past appointments.
 */
export const appointmentMotifs = pgTable(
  'appointment_motifs',
  {
    id: uuid('id').primaryKey().defaultRandom(),
    name: text('name').notNull(),
    createdBy: uuid('created_by').references(() => users.id, { onDelete: 'set null' }),
    ...timestamps,
  },
  (t) => [uniqueIndex('appointment_motifs_name_idx').on(sql`lower(${t.name})`)],
);

/**
 * Charges du cabinet (what the cabinet spends: loyer, salaires, CNSS, eau…),
 * named "expenses" here: `charges` are what a visit costs the patient.
 * Types: one list for the whole cabinet, each with its usual amount.
 */
export const expenseTypes = pgTable(
  'expense_types',
  {
    id: uuid('id').primaryKey().defaultRandom(),
    name: text('name').notNull(),
    /** Its usual amount in centimes, offered when a charge of this type is entered. */
    defaultAmount: integer('default_amount'),
    ...timestamps,
  },
  (t) => [
    uniqueIndex('expense_types_name_idx').on(sql`lower(${t.name})`),
    check('expense_types_amount_positive', sql`${t.defaultAmount} is null or ${t.defaultAmount} > 0`),
  ],
);

/** A charge that comes back every month (Loyer, 8 000 MAD, le 5): each month due waits to be recorded. */
export const recurringExpenses = pgTable(
  'recurring_expenses',
  {
    id: uuid('id').primaryKey().defaultRandom(),
    spaceId: uuid('space_id')
      .notNull()
      .references(() => spaces.id, { onDelete: 'restrict' }),
    typeId: uuid('type_id')
      .notNull()
      .references(() => expenseTypes.id, { onDelete: 'restrict' }),
    /** Who is paid. */
    payee: text('payee').notNull(),
    amount: integer('amount').notNull(),
    /** Day of the month it is due (1–31; the month's last day when shorter). */
    day: smallint('day').notNull(),
    /** First day of the first month it is due. */
    startsOn: date('starts_on').notNull(),
    note: text('note'),
    /** Stopped: no longer due (its recorded charges stay). */
    active: boolean('active').notNull().default(true),
    createdBy: uuid('created_by').references(() => users.id, { onDelete: 'set null' }),
    ...timestamps,
  },
  (t) => [
    check('recurring_expenses_amount_positive', sql`${t.amount} > 0`),
    check('recurring_expenses_day_range', sql`${t.day} between 1 and 31`),
    index('recurring_expenses_space_idx').on(t.spaceId, t.active),
  ],
);

/** One charge paid by the cabinet, in a space, on a day. Deleted ones are kept (deleted_at). */
export const expenses = pgTable(
  'expenses',
  {
    id: uuid('id').primaryKey().defaultRandom(),
    spaceId: uuid('space_id')
      .notNull()
      .references(() => spaces.id, { onDelete: 'restrict' }),
    typeId: uuid('type_id')
      .notNull()
      .references(() => expenseTypes.id, { onDelete: 'restrict' }),
    /** Who was paid. */
    payee: text('payee').notNull(),
    amount: integer('amount').notNull(),
    paidOn: date('paid_on').notNull(),
    note: text('note'),
    /** Recorded for a recurring charge: which one, and the due day it settles. */
    recurringId: uuid('recurring_id').references(() => recurringExpenses.id, { onDelete: 'set null' }),
    dueOn: date('due_on'),
    createdBy: uuid('created_by').references(() => users.id, { onDelete: 'set null' }),
    deletedAt: timestamp('deleted_at', { withTimezone: true }),
    ...timestamps,
  },
  (t) => [
    check('expenses_amount_positive', sql`${t.amount} > 0`),
    index('expenses_space_day_idx').on(t.spaceId, t.paidOn),
    // One record per month of a recurring charge.
    uniqueIndex('expenses_recurring_due_idx')
      .on(t.recurringId, t.dueOn)
      .where(sql`${t.deletedAt} is null and ${t.recurringId} is not null`),
  ],
);

/**
 * Gestion des employés: the HR file of a team member (identity, contract,
 * pay). The account itself (name, e-mail, role, spaces) stays in users.
 * Amounts in centimes.
 */
export const employeeProfiles = pgTable(
  'employee_profiles',
  {
    userId: uuid('user_id')
      .primaryKey()
      .references(() => users.id, { onDelete: 'cascade' }),
    /** Their job as written on the payslip (Infirmière, Secrétaire médicale…). */
    jobTitle: text('job_title'),
    cin: text('cin'),
    phone: text('phone'),
    address: text('address'),
    birthDate: date('birth_date'),
    hireDate: date('hire_date'),
    /** The space that pays them. */
    spaceId: uuid('space_id').references(() => spaces.id, { onDelete: 'set null' }),
    /** Monthly base salary. */
    salary: integer('salary'),
    cnssNumber: text('cnss_number'),
    /** The employee's CNSS / AMO share, in %, to prefill a first payslip. */
    cnssRate: numeric('cnss_rate', { precision: 5, scale: 2 }),
    /** Income tax withheld each month. */
    incomeTax: integer('income_tax'),
    ...timestamps,
  },
  (t) => [
    uniqueIndex('employee_profiles_cin_idx')
      .on(sql`upper(${t.cin})`)
      .where(sql`${t.cin} is not null`),
    check('employee_profiles_salary_positive', sql`${t.salary} is null or ${t.salary} >= 0`),
    check('employee_profiles_tax_positive', sql`${t.incomeTax} is null or ${t.incomeTax} >= 0`),
    check(
      'employee_profiles_cnss_rate_range',
      sql`${t.cnssRate} is null or ${t.cnssRate} between 0 and 100`,
    ),
  ],
);

/** Gestion de salaire: one pay run a month, draft → validated → paid. */
export const payRuns = pgTable(
  'pay_runs',
  {
    id: uuid('id').primaryKey().defaultRandom(),
    year: smallint('year').notNull(),
    month: smallint('month').notNull(),
    /** draft (editable), validated (locked, payslips visible to staff), paid. */
    status: text('status').notNull().default('draft'),
    validatedAt: timestamp('validated_at', { withTimezone: true }),
    validatedBy: uuid('validated_by').references(() => users.id, { onDelete: 'set null' }),
    paidOn: date('paid_on'),
    createdBy: uuid('created_by').references(() => users.id, { onDelete: 'set null' }),
    ...timestamps,
  },
  (t) => [
    uniqueIndex('pay_runs_month_idx').on(t.year, t.month),
    check('pay_runs_month_range', sql`${t.month} between 1 and 12`),
    check('pay_runs_status', sql`${t.status} in ('draft', 'validated', 'paid')`),
  ],
);

/** An employee's payslip for a pay run. Gross and net are stored as computed. */
export const payslips = pgTable(
  'payslips',
  {
    id: uuid('id').primaryKey().defaultRandom(),
    runId: uuid('run_id')
      .notNull()
      .references(() => payRuns.id, { onDelete: 'cascade' }),
    userId: uuid('user_id')
      .notNull()
      .references(() => users.id, { onDelete: 'restrict' }),
    baseSalary: integer('base_salary').notNull().default(0),
    cnss: integer('cnss').notNull().default(0),
    incomeTax: integer('income_tax').notNull().default(0),
    gross: integer('gross').notNull().default(0),
    net: integer('net').notNull().default(0),
    note: text('note'),
    ...timestamps,
  },
  (t) => [
    uniqueIndex('payslips_run_user_idx').on(t.runId, t.userId),
    index('payslips_user_idx').on(t.userId),
  ],
);

/**
 * The month's items of a payslip: bonuses and overtime add to the gross,
 * unpaid absences come off it, advances come off the net.
 */
export const payslipItems = pgTable(
  'payslip_items',
  {
    id: uuid('id').primaryKey().defaultRandom(),
    payslipId: uuid('payslip_id')
      .notNull()
      .references(() => payslips.id, { onDelete: 'cascade' }),
    type: text('type').notNull(),
    label: text('label').notNull(),
    /** Hours (overtime) or days (absence). */
    quantity: numeric('quantity', { precision: 7, scale: 2 }),
    amount: integer('amount').notNull(),
    position: smallint('position').notNull().default(0),
  },
  (t) => [
    index('payslip_items_payslip_idx').on(t.payslipId),
    check('payslip_items_type', sql`${t.type} in ('bonus', 'overtime', 'absence', 'advance')`),
    check('payslip_items_amount_positive', sql`${t.amount} >= 0`),
  ],
);

// ── Assistant (DeepSeek) ──────────────────────────────────────────────────

/**
 * A staff member's conversation with the assistant: their own only, deleted
 * 30 days after its last message. It holds the questions and answers, never
 * medical content (the assistant's tools read none).
 */
export const assistantConversations = pgTable(
  'assistant_conversations',
  {
    id: uuid('id').primaryKey().defaultRandom(),
    userId: uuid('user_id')
      .notNull()
      .references(() => users.id, { onDelete: 'cascade' }),
    /** The first question, shortened. */
    title: text('title').notNull(),
    createdAt: timestamp('created_at', { withTimezone: true })
      .notNull()
      .defaultNow(),
    updatedAt: timestamp('updated_at', { withTimezone: true })
      .notNull()
      .defaultNow(),
  },
  (t) => [
    index('assistant_conversations_user_idx').on(t.userId, t.updatedAt),
    index('assistant_conversations_updated_idx').on(t.updatedAt),
  ],
);

export const assistantMessages = pgTable(
  'assistant_messages',
  {
    id: uuid('id').primaryKey().defaultRandom(),
    conversationId: uuid('conversation_id')
      .notNull()
      .references(() => assistantConversations.id, { onDelete: 'cascade' }),
    role: text('role').notNull(),
    content: text('content').notNull(),
    createdAt: timestamp('created_at', { withTimezone: true })
      .notNull()
      .defaultNow(),
  },
  (t) => [
    index('assistant_messages_conversation_idx').on(t.conversationId, t.createdAt),
    check('assistant_messages_role', sql`${t.role} in ('user', 'assistant')`),
  ],
);
