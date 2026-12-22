import type { Pool, PoolClient } from '@neondatabase/serverless';
import {
  BadRequestException,
  ConflictException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import type {
  HomonymsQuery,
  ListPatientsQuery,
  MedicalProfileDto,
  PatientDto,
} from './dto.js';
import { noShowsOf } from './no-shows.js';
import { patientSearch } from './search.js';
import { richOrNull } from '../common/rich-text.js';

/** A name as compared for homonyms: no accents, case or extra spaces. */
const NAME = (sql: string) =>
  `lower(unaccent(regexp_replace(btrim(${sql}), '\\s+', ' ', 'g')))`;

/** Column list of a patient as the API returns it (camelCase). */
const PATIENT = `
  p.id, p.file_number as "fileNumber", p.first_name as "firstName",
  p.last_name as "lastName", p.sex, to_char(p.birth_date, 'YYYY-MM-DD') as "birthDate",
  p.cin, p.phone, p.email, p.address, p.city, p.coverage,
  p.coverage_number as "coverageNumber", p.insurer, p.source,
  p.emergency_contact_name as "emergencyContactName",
  p.emergency_contact_phone as "emergencyContactPhone", p.notes,
  p.archived_at as "archivedAt", p.archive_reason as "archiveReason", p.created_at as "createdAt",
  p.updated_at as "updatedAt", ${noShowsOf('p.id')} as "noShows"`;

const SORT_COLUMNS = {
  lastName: 'p.last_name',
  fileNumber: 'p.file_number',
  birthDate: 'p.birth_date',
  createdAt: 'p.created_at',
} as const;

/** Writable columns, in the DTO's order. */
const FIELDS = [
  ['first_name', 'firstName'],
  ['last_name', 'lastName'],
  ['sex', 'sex'],
  ['birth_date', 'birthDate'],
  ['cin', 'cin'],
  ['phone', 'phone'],
  ['email', 'email'],
  ['address', 'address'],
  ['city', 'city'],
  ['coverage', 'coverage'],
  ['coverage_number', 'coverageNumber'],
  ['insurer', 'insurer'],
  ['source', 'source'],
  ['emergency_contact_name', 'emergencyContactName'],
  ['emergency_contact_phone', 'emergencyContactPhone'],
  ['notes', 'notes'],
] as const;

const PROFILE_FIELDS = [
  ['blood_group', 'bloodGroup'],
  ['medical_history', 'medicalHistory'],
  ['surgical_history', 'surgicalHistory'],
  ['family_history', 'familyHistory'],
  ['current_treatments', 'currentTreatments'],
  ['toxic_habits', 'toxicHabits'],
  ['gyneco_history', 'gynecoHistory'],
  ['risk_factors', 'riskFactors'],
  ['permanent_note', 'permanentNote'],
] as const;

/** Postgres unique_violation on the CIN index. */
const isCinTaken = (err: unknown) =>
  (err as { code?: string; constraint?: string } | null)?.code === '23505' &&
  (err as { constraint?: string }).constraint === 'patients_space_cin_idx';

const values = (dto: PatientDto) =>
  FIELDS.map(([, key]) =>
    key === 'coverage' ? (dto.coverage ?? 'none') : (dto[key] ?? null),
  );

/**
 * Patients of the request's space, in the cabinet's own database. Every
 * query is filtered by the space: a file from another space answers 404.
 * Records are archived, never deleted. The medical profile is a separate
 * table, read and written by doctors only (checked by the controller).
 */
@Injectable()
export class PatientsService {
  async list(db: Pool, spaceId: string, query: ListPatientsQuery) {
    const params: unknown[] = [spaceId];
    const search = query.search && patientSearch(query.search, 2, 'p.');
    // A search also finds archived files (after the active ones, marked as
    // such), so an old patient is never re-created by mistake.
    const withArchived = query.status === 'active' && !!search;
    const where = ['p.space_id = $1'];
    if (query.status === 'archived') where.push('p.archived_at is not null');
    else if (!withArchived) where.push('p.archived_at is null');
    if (search) {
      where.push(search.sql);
      params.push(...search.values);
    }
    const [field, dir] = query.sort.split('.') as [
      keyof typeof SORT_COLUMNS,
      'asc' | 'desc',
    ];
    const order = `${withArchived ? 'p.archived_at is not null, ' : ''}${SORT_COLUMNS[field]} ${dir} nulls last, p.last_name, p.first_name, p.file_number`;
    const filter = where.join(' and ');
    const offset = (query.page - 1) * query.perPage;

    const [rows, total] = await Promise.all([
      db.query(
        `select ${PATIENT} from patients p where ${filter}
          order by ${order} limit ${query.perPage} offset ${offset}`,
        params,
      ),
      db.query<{ count: string }>(
        `select count(*) from patients p where ${filter}`,
        params,
      ),
    ]);
    const count = Number(total.rows[0].count);
    return {
      data: rows.rows,
      total: count,
      pageCount: Math.max(1, Math.ceil(count / query.perPage)),
    };
  }

  async get(db: Pool, spaceId: string, id: string, withMedical: boolean) {
    const patient = await this.find(db, spaceId, id);
    if (!withMedical) return patient;
    const { rows } = await db.query(
      `select blood_group as "bloodGroup",
              medical_history as "medicalHistory",
              surgical_history as "surgicalHistory",
              family_history as "familyHistory",
              current_treatments as "currentTreatments",
              toxic_habits as "toxicHabits",
              gyneco_history as "gynecoHistory",
              risk_factors as "riskFactors",
              permanent_note as "permanentNote",
              antecedents,
              updated_at as "updatedAt"
         from medical_profiles where patient_id = $1`,
      [id],
    );
    return { ...patient, medicalProfile: rows[0] ?? null };
  }

  /**
   * Files of this space with the same name, accents, case and spaces aside,
   * first and last name swapped too (a common slip at the desk). Archived
   * ones included: the patient may be back.
   */
  async homonyms(
    db: Pool,
    spaceId: string,
    { firstName, lastName, exceptId }: HomonymsQuery,
  ) {
    const { rows } = await db.query(
      `select p.id, p.file_number as "fileNumber", p.first_name as "firstName",
              p.last_name as "lastName", p.sex,
              to_char(p.birth_date, 'YYYY-MM-DD') as "birthDate", p.phone, p.cin,
              p.archived_at as "archivedAt"
         from patients p
        where p.space_id = $1
          and p.id <> coalesce($4::uuid, '00000000-0000-0000-0000-000000000000')
          and ((${NAME('p.first_name')} = ${NAME('$2')} and ${NAME('p.last_name')} = ${NAME('$3')})
            or (${NAME('p.first_name')} = ${NAME('$3')} and ${NAME('p.last_name')} = ${NAME('$2')}))
        order by p.archived_at nulls first, p.file_number
        limit 5`,
      [spaceId, firstName, lastName, exceptId ?? null],
    );
    return rows;
  }

  async create(db: Pool, spaceId: string, dto: PatientDto, userId: string) {
    await this.checkCoverage(db, dto.coverage);
    await this.refuseHomonym(db, spaceId, dto);
    const columns = [...FIELDS.map(([c]) => c), 'created_by', 'space_id'];
    const placeholders = columns.map((_, i) => `$${i + 1}`);
    try {
      const { rows } = await db.query<{ id: string }>(
        `insert into patients (${columns.join(', ')})
         values (${placeholders.join(', ')}) returning id`,
        [...values(dto), userId, spaceId],
      );
      return this.find(db, spaceId, rows[0].id);
    } catch (err) {
      throw await this.cinConflict(db, spaceId, err, dto.cin);
    }
  }

  async update(db: Pool, spaceId: string, id: string, dto: PatientDto) {
    const current = await this.find(db, spaceId, id);
    // A coverage since removed from the list stays on the files that have it.
    if (dto.coverage !== current.coverage) await this.checkCoverage(db, dto.coverage);
    // Only a new name is checked: an existing pair of homonyms stays editable.
    if (
      current.firstName !== dto.firstName ||
      current.lastName !== dto.lastName
    ) {
      await this.refuseHomonym(db, spaceId, dto, id);
    }
    const set = FIELDS.map(([c], i) => `${c} = $${i + 2}`).join(', ');
    try {
      await db.query(
        `update patients set ${set}, updated_at = now() where id = $1`,
        [id, ...values(dto)],
      );
    } catch (err) {
      throw await this.cinConflict(db, spaceId, err, dto.cin, id);
    }
    return this.find(db, spaceId, id);
  }

  /** One of the cabinet's coverages (Paramètres › Couvertures), or none. */
  private async checkCoverage(db: Pool, coverage?: string | null) {
    if (!coverage || coverage === 'none') return;
    const { rowCount } = await db.query('select 1 from coverages where name = $1', [coverage]);
    if (!rowCount) {
      throw new BadRequestException({
        code: 'COVERAGE_UNKNOWN',
        message: 'Cette couverture n’est plus dans la liste du cabinet.',
      });
    }
  }

  /** Archived with its reason, or restored (the reason goes with it). */
  async setArchived(db: Pool, spaceId: string, id: string, archived: boolean, reason?: string) {
    const { rowCount } = await db.query(
      `update patients set archived_at = ${archived ? 'coalesce(archived_at, now())' : 'null'},
              archive_reason = $3, updated_at = now() where id = $1 and space_id = $2`,
      [id, spaceId, archived ? (reason ?? null) : null],
    );
    if (!rowCount) throw this.notFound();
    return this.find(db, spaceId, id);
  }

  /**
   * Permanent deletion of a file and everything about the patient: visits,
   * consultations, documents, payments and charges (Comptabilité and the
   * caisse lose them too). One transaction; returns the stored files' keys,
   * removed from storage afterwards. The journal keeps the name.
   */
  async purge(db: Pool, spaceId: string, id: string) {
    const client = await db.connect();
    try {
      await client.query('begin');
      const { rowCount } = await client.query(
        'select 1 from patients where id = $1 and space_id = $2 for update',
        [id, spaceId],
      );
      if (!rowCount) throw this.notFound();
      const { rows: files } = await client.query<{ storage_key: string }>(
        'select storage_key from patient_documents where patient_id = $1',
        [id],
      );
      // Children first: several point at the appointments without a cascade.
      for (const table of [
        'vital_signs',
        'lab_results',
        'glycemia_days',
        'consultations',
        'prescriptions',
        'certificates',
        'lab_requests',
        'letters',
        'patient_documents',
        'payments',
        'charges',
      ]) {
        await client.query(`delete from ${table} where patient_id = $1`, [id]);
      }
      await client.query(
        `delete from charges where appointment_id in (select id from appointments where patient_id = $1)`,
        [id],
      );
      await client.query('delete from appointments where patient_id = $1', [id]);
      // Bell notifications that lead to the file.
      await client.query(`delete from notifications where href like '%' || $1 || '%'`, [id]);
      await client.query('delete from patients where id = $1', [id]);
      await client.query('commit');
      return files.map((f) => f.storage_key);
    } catch (err) {
      await client.query('rollback').catch(() => undefined);
      throw err;
    } finally {
      client.release();
    }
  }

  async saveMedicalProfile(
    db: Pool,
    spaceId: string,
    id: string,
    dto: MedicalProfileDto,
    userId: string,
  ) {
    await this.find(db, spaceId, id);
    const columns = PROFILE_FIELDS.map(([c]) => c);
    const params = [
      id,
      ...PROFILE_FIELDS.map(([, k]) => dto[k] ?? null),
      userId,
    ];
    await db.query(
      `insert into medical_profiles (patient_id, ${columns.join(', ')}, updated_by)
       values ($1, ${columns.map((_, i) => `$${i + 2}`).join(', ')}, $${columns.length + 2})
       on conflict (patient_id) do update set
         ${columns.map((c) => `${c} = excluded.${c}`).join(', ')},
         updated_by = excluded.updated_by, updated_at = now()`,
      params,
    );
    return this.get(db, spaceId, id, true);
  }

  /** The permanent note alone, as rich text (cleaned); the rest of the profile is left as is. */
  async savePermanentNote(
    db: Pool,
    spaceId: string,
    id: string,
    html: string | null,
    userId: string,
  ) {
    await this.find(db, spaceId, id);
    const { rows } = await db.query<{ permanentNote: string | null; updatedAt: string }>(
      `insert into medical_profiles (patient_id, permanent_note, updated_by)
       values ($1, $2, $3)
       on conflict (patient_id) do update set
         permanent_note = excluded.permanent_note,
         updated_by = excluded.updated_by, updated_at = now()
       returning permanent_note as "permanentNote", updated_at as "updatedAt"`,
      [id, richOrNull(html), userId],
    );
    return rows[0];
  }

  /** Rich text, cleaned; only this column changes (created with the profile row if needed). */
  async saveAntecedents(
    db: Pool,
    spaceId: string,
    id: string,
    html: string | null,
    userId: string,
  ) {
    await this.find(db, spaceId, id);
    const { rows } = await db.query<{ antecedents: string | null; updatedAt: string }>(
      `insert into medical_profiles (patient_id, antecedents, updated_by)
       values ($1, $2, $3)
       on conflict (patient_id) do update set
         antecedents = excluded.antecedents,
         updated_by = excluded.updated_by, updated_at = now()
       returning antecedents, updated_at as "updatedAt"`,
      [id, richOrNull(html), userId],
    );
    return rows[0];
  }

  private async find(db: Pool | PoolClient, spaceId: string, id: string) {
    const { rows } = await db.query(
      `select ${PATIENT} from patients p where p.id = $1 and p.space_id = $2`,
      [id, spaceId],
    );
    if (!rows[0]) throw this.notFound();
    return rows[0] as Record<string, unknown>;
  }

  /** Another file has this name: the user says whether it is the same person. */
  private async refuseHomonym(
    db: Pool,
    spaceId: string,
    dto: PatientDto,
    exceptId?: string,
  ) {
    if (dto.allowHomonym) return;
    const patients = await this.homonyms(db, spaceId, {
      firstName: dto.firstName,
      lastName: dto.lastName,
      exceptId,
    });
    if (patients.length) {
      throw new ConflictException({
        code: 'PATIENT_HOMONYM',
        message:
          'Un patient porte déjà ce nom. Ouvrez sa fiche, ou confirmez qu’il s’agit d’une autre personne.',
        patients,
      });
    }
  }

  /** The CIN belongs to another file: say which one. */
  private async cinConflict(
    db: Pool,
    spaceId: string,
    err: unknown,
    cin: string | null | undefined,
    exceptId?: string,
  ) {
    if (!isCinTaken(err) || !cin) return err;
    const { rows } = await db.query<{ file_number: number }>(
      `select file_number from patients
        where space_id = $1 and cin = $2
          and id <> coalesce($3::uuid, '00000000-0000-0000-0000-000000000000')`,
      [spaceId, cin, exceptId ?? null],
    );
    return new ConflictException({
      code: 'CIN_TAKEN',
      params: { number: rows[0]?.file_number ?? '?' },
      message: `Ce CIN correspond déjà au dossier n° ${rows[0]?.file_number ?? '?'}.`,
    });
  }

  private notFound() {
    return new NotFoundException({
      code: 'PATIENT_NOT_FOUND',
      message: 'Patient introuvable.',
    });
  }
}
