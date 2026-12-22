import type { INestApplication } from '@nestjs/common';
import { type Agent, createApp, signInAdmin } from './app.js';
import {
  addStaff,
  bookToday,
  captureInvitations,
  createClinicApp,
  onCabinet,
  openEveryDay,
  provisionCabinet,
  signInDoctor,
  withTenantDb,
} from './clinic.js';

const SUB = 'purge-atlas';
const EMAIL = 'purge@e2e.test';
const PASSWORD = 'mot-de-passe-docteur';

/**
 * Permanent deletion of a patient file: the responsible doctor only, with
 * their password; everything about the patient goes, payments included.
 */
describe('clinic: permanent patient deletion', () => {
  let admin: INestApplication;
  let clinic: INestApplication;
  let owner: Agent;
  let doctor: Agent;
  let tenant: { agent: Agent; tenantId: string };
  let patientId: string;
  let otherId: string;
  const cab = (agent: Agent) => onCabinet(clinic, SUB, agent);
  const count = (table: string, id: string) =>
    withTenantDb(tenant.agent, tenant.tenantId, async (pool) =>
      Number(
        (
          await pool.query<{ n: string }>(
            `select count(*) as n from ${table} where ${table === 'patients' ? 'id' : 'patient_id'} = $1`,
            [id],
          )
        ).rows[0].n,
      ),
    );

  beforeAll(async () => {
    admin = await createApp();
    const adminAgent = await signInAdmin(admin);
    const invitations = captureInvitations(admin);
    const tenantId = await provisionCabinet(adminAgent, SUB, EMAIL);
    tenant = { agent: adminAgent, tenantId };
    clinic = await createClinicApp();
    owner = await signInDoctor(clinic, SUB, invitations.get(EMAIL)!, PASSWORD);
    await openEveryDay(clinic, SUB, owner);
    doctor = await addStaff(clinic, adminAgent, tenantId, SUB, {
      name: 'Dr Associé',
      email: 'associe@purge.test',
      role: 'doctor',
    });

    // A patient with a visit, vitals, a bilan, a charge and a payment.
    const { body: me } = await cab(owner).get('/auth/me').expect(200);
    const { body: patient } = await cab(owner)
      .post('/patients')
      .send({ firstName: 'Omar', lastName: 'Alaoui', sex: 'male' })
      .expect(201);
    patientId = patient.id;
    const { body: other } = await cab(owner)
      .post('/patients')
      .send({ firstName: 'Salma', lastName: 'Bennani', sex: 'female' })
      .expect(201);
    otherId = other.id;
    const visit = await bookToday(clinic, SUB, owner, tenant, {
      patientId,
      practitionerId: me.user.id,
      from: '10:00',
      to: '10:30',
    });
    await cab(owner)
      .post(`/patients/${patientId}/vitals`)
      .send({ appointmentId: visit.id, weightKg: 80 })
      .expect(201);
    await cab(owner)
      .post(`/patients/${patientId}/lab-results`)
      .send({ name: 'CRP', unit: 'mg/L', value: '4', takenOn: '2026-12-01', appointmentId: visit.id })
      .expect(201);
    const { body: act } = await cab(owner)
      .post('/acts')
      .send({ name: 'Consultation', price: 25000 })
      .expect(201);
    await cab(owner)
      .post(`/appointments/${visit.id}/checkout`)
      .send({
        items: [{ actId: act.id, label: act.name, unitPrice: act.price, quantity: 1 }],
        payment: { amount: 25000, method: 'cash' },
      })
      .expect(200);
  });
  afterAll(async () => {
    await clinic?.close();
    await admin?.close();
  });

  it('is for the responsible doctor, with the right password', async () => {
    const { body: notOwner } = await cab(doctor)
      .post(`/patients/${patientId}/purge`)
      .send({ password: 'mot-de-passe-equipe' })
      .expect(403);
    expect(notOwner.code).toBe('OWNER_ONLY');
    const { body: wrong } = await cab(owner)
      .post(`/patients/${patientId}/purge`)
      .send({ password: 'pas-le-bon' })
      .expect(400);
    expect(wrong.code).toBe('WRONG_PASSWORD');
    await cab(owner).post(`/patients/${patientId}/purge`).send({}).expect(400);
    expect(await count('patients', patientId)).toBe(1);
  });

  it('deletes the file and everything about the patient, and only that', async () => {
    await cab(owner)
      .post(`/patients/${patientId}/purge`)
      .send({ password: PASSWORD })
      .expect(204);
    for (const table of ['patients', 'appointments', 'vital_signs', 'lab_results', 'charges', 'payments']) {
      expect(await count(table, patientId), table).toBe(0);
    }
    await cab(owner).get(`/patients/${patientId}`).expect(404);
    await cab(owner).post(`/patients/${patientId}/purge`).send({ password: PASSWORD }).expect(404);
    // The other patient is untouched.
    await cab(owner).get(`/patients/${otherId}`).expect(200);

    // The journal keeps who deleted whom.
    const { body: journal } = await cab(owner).get('/activity').expect(200);
    expect(journal.data).toEqual(
      expect.arrayContaining([
        expect.objectContaining({ action: 'patient.purge', target: 'ALAOUI Omar' }),
      ]),
    );
  });
});
