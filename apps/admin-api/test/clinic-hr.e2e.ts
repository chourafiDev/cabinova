import type { INestApplication } from '@nestjs/common';
import { type Agent, createApp, signInAdmin } from './app.js';
import {
  addStaff,
  captureInvitations,
  createClinicApp,
  onCabinet,
  provisionCabinet,
  signInDoctor,
} from './clinic.js';

const SUB = 'rh-atlas';
const EMAIL = 'rh@e2e.test';

/**
 * Ressources humaines: the secretary's HR file, a pay month opened from the
 * files, a payslip edited with its items, validated then paid, and the
 * secretary's « Mes bulletins ». Only the owner (Employés, Salaires) manages.
 */
describe('clinic: employees and payroll', () => {
  let admin: INestApplication;
  let clinic: INestApplication;
  let owner: Agent;
  let secretary: Agent;
  let secretaryId: string;
  let runId: string;

  const cab = (agent: Agent = owner) => onCabinet(clinic, SUB, agent);

  beforeAll(async () => {
    admin = await createApp();
    const adminAgent = await signInAdmin(admin);
    const invitations = captureInvitations(admin);
    const tenantId = await provisionCabinet(adminAgent, SUB, EMAIL);
    clinic = await createClinicApp();
    owner = await signInDoctor(clinic, SUB, invitations.get(EMAIL)!);
    secretary = await addStaff(clinic, adminAgent, tenantId, SUB, {
      name: 'Salma Secrétaire',
      email: 'secretaire@rh.test',
      role: 'secretary',
    });
    const { body: me } = await cab(secretary).get('/auth/me').expect(200);
    secretaryId = me.user.id;
  });
  afterAll(async () => {
    await clinic?.close();
    await admin?.close();
  });

  it('keeps an HR file per member, for the owner only', async () => {
    await cab(secretary).get('/employees').expect(403);
    const { body: saved } = await cab()
      .put(`/employees/${secretaryId}`)
      .send({
        jobTitle: 'Secrétaire médicale',
        cin: ' ab123456 ',
        hireDate: '2024-03-01',
        birthDate: '1995-05-02',
        salary: 500000,
        cnssNumber: '123456789',
        cnssRate: 4.48,
        incomeTax: 10000,
      })
      .expect(200);
    expect(saved.profile).toMatchObject({ cin: 'AB123456', salary: 500000, cnssRate: 4.48 });
    await cab()
      .put(`/employees/${secretaryId}`)
      .send({ birthDate: '2000-01-01', hireDate: '1999-01-01' })
      .expect(400);
    const { body } = await cab().get('/employees').expect(200);
    // The owner has no file yet: not on the payroll.
    const withFile = body.employees.map((e: { role: string; profile: unknown }) => [e.role, e.profile !== null]);
    expect(withFile).toEqual(expect.arrayContaining([['owner', false], ['secretary', true]]));
  });

  it('opens a month from the files, edits a payslip, validates then pays it', async () => {
    await cab(secretary).get('/payroll/runs').expect(403);
    runId = (await cab().post('/payroll/runs').send({ year: 2026, month: 11 }).expect(201)).body.id;
    await cab().post('/payroll/runs').send({ year: 2026, month: 11 }).expect(409);

    const { body: run } = await cab().get(`/payroll/runs/${runId}`).expect(200);
    // Only the member with a file; CNSS at their rate.
    expect(run.payslips).toHaveLength(1);
    expect(run.payslips[0]).toMatchObject({ baseSalary: 500000, cnss: 22400, incomeTax: 10000, net: 467600 });

    const { body: slip } = await cab()
      .put(`/payroll/payslips/${run.payslips[0].id}`)
      .send({
        baseSalary: 500000,
        cnss: 22400,
        incomeTax: 10000,
        items: [
          { type: 'bonus', label: 'Prime de rendement', amount: 50000 },
          { type: 'overtime', label: 'Heures sup', quantity: 4.5, amount: 20000 },
          { type: 'advance', label: 'Avance', amount: 100000 },
        ],
      })
      .expect(200);
    expect(slip).toMatchObject({ gross: 570000, net: 437600, advances: 100000 });

    // Nothing to see before the month is validated.
    expect((await cab(secretary).get('/payroll/mine').expect(200)).body.payslips).toEqual([]);
    await cab(secretary).get(`/payroll/payslips/${slip.id}`).expect(403);

    await cab().post(`/payroll/runs/${runId}/status`).send({ action: 'pay' }).expect(409);
    await cab().post(`/payroll/runs/${runId}/status`).send({ action: 'validate' }).expect(200);
    await cab().put(`/payroll/payslips/${slip.id}`).send({ baseSalary: 1, cnss: 0, incomeTax: 0, items: [] }).expect(409);
    await cab().delete(`/payroll/runs/${runId}`).expect(409);
    await cab()
      .post(`/payroll/runs/${runId}/status`)
      .send({ action: 'pay', paidOn: '2026-12-01' })
      .expect(200);

    const { body: runs } = await cab().get('/payroll/runs').expect(200);
    expect(runs[0]).toMatchObject({ status: 'paid', paidOn: '2026-12-01', employees: 1, net: 437600 });
  });

  it('shows the secretary their own payslips once validated', async () => {
    const { body: mine } = await cab(secretary).get('/payroll/mine').expect(200);
    expect(mine.payslips).toHaveLength(1);
    expect(mine.payslips[0]).toMatchObject({ month: 11, net: 437600, status: 'paid' });
    const { body: printed } = await cab(secretary)
      .get(`/payroll/payslips/${mine.payslips[0].id}`)
      .expect(200);
    expect(printed).toMatchObject({ name: 'Salma Secrétaire', position: 'Secrétaire médicale', items: expect.any(Array) });
    expect(printed.cabinet.name).toBeTruthy();
  });

  it('copies CNSS and income tax into the next month, and deletes a draft', async () => {
    const { body: dec } = await cab().post('/payroll/runs').send({ year: 2026, month: 12 }).expect(201);
    const { body: run } = await cab().get(`/payroll/runs/${dec.id}`).expect(200);
    expect(run.payslips[0]).toMatchObject({ cnss: 22400, incomeTax: 10000, items: [] });
    await cab().delete(`/payroll/runs/${dec.id}`).expect(200);
    await cab().get(`/payroll/runs/${dec.id}`).expect(404);
  });

  it('adds an employee without access to the app: on the payroll, not in Équipe', async () => {
    await cab(secretary).post('/employees').send({ name: 'Nadia Infirmière', profile: {} }).expect(403);
    await cab().post('/employees').send({ name: 'N', profile: {} }).expect(400);
    // Their CIN is the secretary's: nothing is added.
    await cab().post('/employees').send({ name: 'Nadia Infirmière', profile: { cin: 'AB123456' } }).expect(409);
    const { body: nurse } = await cab()
      .post('/employees')
      .send({ name: ' Nadia  Infirmière ', profile: { jobTitle: 'Infirmière', salary: 400000 } })
      .expect(201);
    expect(nurse).toMatchObject({ name: 'Nadia Infirmière', email: null, role: 'employee', status: 'active' });
    expect(nurse.profile).toMatchObject({ jobTitle: 'Infirmière', salary: 400000 });

    const { body: team } = await cab().get('/team').expect(200);
    expect(team.members.map((m: { id: string }) => m.id)).not.toContain(nurse.id);
    await cab().put(`/team/${nurse.id}`).send({ name: 'Nadia', role: 'secretary', spaceIds: [team.spaces[0].id] }).expect(404);

    const { body: jan } = await cab().post('/payroll/runs').send({ year: 2027, month: 1 }).expect(201);
    const { body: run } = await cab().get(`/payroll/runs/${jan.id}`).expect(200);
    expect(run.payslips.map((p: { name: string }) => p.name)).toContain('Nadia Infirmière');
    await cab().delete(`/payroll/runs/${jan.id}`).expect(200);

    // Off, then back; an account is deactivated in Équipe instead.
    await cab(secretary).patch(`/employees/${nurse.id}/active`).send({ active: false }).expect(403);
    expect((await cab().patch(`/employees/${nurse.id}/active`).send({ active: false }).expect(200)).body.status).toBe('disabled');
    expect((await cab().patch(`/employees/${nurse.id}/active`).send({ active: true }).expect(200)).body.status).toBe('active');
    await cab().patch(`/employees/${secretaryId}/active`).send({ active: false }).expect(403);
  });
});
