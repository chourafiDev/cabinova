import type { Pool } from '@neondatabase/serverless';
import {
  BadRequestException,
  ConflictException,
  ForbiddenException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import type { ClinicUser } from '../auth/auth.types.js';
import { assertCan, EMPLOYEE_ROLE, ROLE_LABELS } from '../auth/roles.js';
import type { CreateEmployeeDto, EmployeeProfileDto } from './dto.js';

export type EmployeeProfile = {
  jobTitle: string | null;
  cin: string | null;
  phone: string | null;
  address: string | null;
  /** "YYYY-MM-DD" */
  birthDate: string | null;
  hireDate: string | null;
  spaceId: string | null;
  salary: number | null;
  cnssNumber: string | null;
  cnssRate: number | null;
  incomeTax: number | null;
};

type EmployeeRow = {
  id: string;
  name: string;
  /** Null for an employee without access to the app. */
  email: string | null;
  role: string;
  active: boolean;
  status: 'active' | 'invited' | 'expired' | 'disabled';
  createdAt: Date;
  spaceIds: string[];
  profile: EmployeeProfile | null;
};

const EMPLOYEES = `
  select u.id, u.name, u.email, u.role, u.active, u.created_at as "createdAt",
         case when not u.active then 'disabled'
              when u.role = '${EMPLOYEE_ROLE}' then 'active'
              when u.password_hash is not null then 'active'
              when u.invite_expires_at > now() then 'invited'
              else 'expired' end as status,
         coalesce(array_agg(m.space_id::text order by m.created_at)
                  filter (where m.space_id is not null), '{}') as "spaceIds",
         case when p.user_id is null then null else json_build_object(
           'jobTitle', p.job_title, 'cin', p.cin, 'phone', p.phone, 'address', p.address,
           'birthDate', to_char(p.birth_date, 'YYYY-MM-DD'),
           'hireDate', to_char(p.hire_date, 'YYYY-MM-DD'),
           'spaceId', p.space_id, 'salary', p.salary, 'cnssNumber', p.cnss_number,
           'cnssRate', p.cnss_rate::float8, 'incomeTax', p.income_tax) end as profile
    from users u
    left join employee_profiles p on p.user_id = u.id
    left join space_members m on m.user_id = u.id`;

const notFound = () =>
  new NotFoundException({
    code: 'EMPLOYEE_NOT_FOUND',
    message: 'Employé introuvable.',
  });
const cinTaken = () =>
  new ConflictException({
    code: 'CIN_TAKEN',
    key: 'EMPLOYEE_CIN_TAKEN',
    message: 'Un autre employé a déjà ce numéro de CIN.',
  });

const toEmployee = (row: EmployeeRow) => ({
  ...row,
  roleLabel: ROLE_LABELS[row.role] ?? row.role,
});

/**
 * Gestion des employés: every team member with their HR file (identity,
 * contract, salary). Accounts are made and changed in Équipe; an employee
 * added here has no access to the app (role "employee").
 */
@Injectable()
export class EmployeesService {
  /** Everyone, the active first; with the spaces to file them under. */
  async list(db: Pool, user: ClinicUser) {
    assertCan(user, 'employees');
    const [{ rows }, spaces] = await Promise.all([
      db.query<EmployeeRow>(
        `${EMPLOYEES} group by u.id, p.user_id
          order by u.active desc, u.name`,
      ),
      db.query<{ id: string; name: string; city: string | null }>(
        'select id, name, city from spaces where active order by created_at, name',
      ),
    ]);
    return {
      employees: rows.map(toEmployee),
      spaces: spaces.rows,
    };
  }

  /** Someone without access to the app, with their HR file. */
  async create(db: Pool, user: ClinicUser, dto: CreateEmployeeDto) {
    assertCan(user, 'employees');
    await this.check(db, dto.profile, null);
    const { rows } = await db.query<{ id: string }>(
      `insert into users (name, role) values ($1, '${EMPLOYEE_ROLE}') returning id`,
      [dto.name],
    );
    const id = rows[0].id;
    try {
      await this.save(db, id, dto.profile);
    } catch (err) {
      // Taken back: no employee without the file they were added with.
      await db.query('delete from users where id = $1', [id]);
      throw err;
    }
    return this.find(db, id);
  }

  /**
   * Deactivates or brings back an employee without access (one with an
   * account changes in Équipe). Gone from the next payroll while off.
   */
  async setActive(db: Pool, user: ClinicUser, id: string, active: boolean) {
    assertCan(user, 'employees');
    const employee = await this.find(db, id);
    if (employee.role !== EMPLOYEE_ROLE) {
      throw new ForbiddenException({
        code: 'EMPLOYEE_HAS_ACCOUNT',
        message: 'Ce compte se désactive dans Équipe.',
      });
    }
    await db.query('update users set active = $2, updated_at = now() where id = $1', [id, active]);
    return this.find(db, id);
  }

  /** Their HR file, saved whole (the account stays in Équipe). */
  async update(db: Pool, user: ClinicUser, id: string, dto: EmployeeProfileDto) {
    assertCan(user, 'employees');
    await this.find(db, id);
    await this.check(db, dto, id);
    await this.save(db, id, dto);
    return this.find(db, id);
  }

  private async find(db: Pool, id: string) {
    const { rows } = await db.query<EmployeeRow>(
      `${EMPLOYEES} where u.id = $1 group by u.id, p.user_id`,
      [id],
    );
    if (!rows[0]) throw notFound();
    return toEmployee(rows[0]);
  }

  /** A CIN once, an open space, hired after being born. */
  private async check(db: Pool, dto: EmployeeProfileDto, userId: string | null) {
    if (dto.birthDate && dto.hireDate && dto.hireDate <= dto.birthDate) {
      throw new BadRequestException({
        code: 'EMPLOYEE_DATES',
        message: 'La date d’embauche doit suivre la date de naissance.',
      });
    }
    const [cin, space] = await Promise.all([
      dto.cin
        ? db.query(
            'select 1 from employee_profiles where upper(cin) = $1 and user_id is distinct from $2',
            [dto.cin.toUpperCase(), userId],
          )
        : null,
      dto.spaceId
        ? db.query('select 1 from spaces where id = $1', [dto.spaceId])
        : null,
    ]);
    if (cin?.rowCount) throw cinTaken();
    if (space && !space.rowCount) {
      throw new BadRequestException({
        code: 'SPACE_NOT_FOUND',
        message: 'Espace introuvable.',
      });
    }
  }

  private async save(db: Pool, userId: string, p: EmployeeProfileDto) {
    try {
      await db.query(
        `insert into employee_profiles
           (user_id, job_title, cin, phone, address, birth_date, hire_date, space_id,
            salary, cnss_number, cnss_rate, income_tax)
         values ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10, $11, $12)
         on conflict (user_id) do update set
           job_title = excluded.job_title, cin = excluded.cin, phone = excluded.phone,
           address = excluded.address, birth_date = excluded.birth_date,
           hire_date = excluded.hire_date, space_id = excluded.space_id,
           salary = excluded.salary, cnss_number = excluded.cnss_number,
           cnss_rate = excluded.cnss_rate, income_tax = excluded.income_tax,
           updated_at = now()`,
        [
          userId,
          p.jobTitle ?? null,
          p.cin ?? null,
          p.phone ?? null,
          p.address ?? null,
          p.birthDate ?? null,
          p.hireDate ?? null,
          p.spaceId ?? null,
          p.salary ?? null,
          p.cnssNumber ?? null,
          p.cnssRate ?? null,
          p.incomeTax ?? null,
        ],
      );
    } catch (err) {
      // Two files saved at once with the same CIN.
      if ((err as { code?: string }).code === '23505') throw cinTaken();
      throw err;
    }
  }
}
