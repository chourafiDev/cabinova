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

const SUB = 'bilans-atlas';
const EMAIL = 'bilans@e2e.test';

/**
 * The cabinet's own analyses for the Bilan tab: doctors add and remove
 * them, the whole team lists them, and results keep their name.
 */
describe('clinic: own lab tests', () => {
  let admin: INestApplication;
  let clinic: INestApplication;
  let owner: Agent;
  let secretary: Agent;
  const cab = (agent: Agent) => onCabinet(clinic, SUB, agent);

  beforeAll(async () => {
    admin = await createApp();
    const adminAgent = await signInAdmin(admin);
    const invitations = captureInvitations(admin);
    const tenantId = await provisionCabinet(adminAgent, SUB, EMAIL);
    clinic = await createClinicApp();
    owner = await signInDoctor(clinic, SUB, invitations.get(EMAIL)!);
    secretary = await addStaff(clinic, adminAgent, tenantId, SUB, {
      name: 'Salma Secrétaire',
      email: 'secretaire@bilans.test',
      role: 'secretary',
    });
  });
  afterAll(async () => {
    await clinic?.close();
    await admin?.close();
  });

  it('lets doctors add a test, once, that everyone sees', async () => {
    const { body: added } = await cab(owner)
      .post('/lab-tests')
      .send({ name: '  Lipase   pancréatique ', unit: 'UI/L' })
      .expect(201);
    expect(added).toMatchObject({ name: 'Lipase pancréatique', unit: 'UI/L' });
    // The same name again (case aside): the existing one.
    const { body: again } = await cab(owner)
      .post('/lab-tests')
      .send({ name: 'LIPASE PANCRÉATIQUE' })
      .expect(201);
    expect(again.id).toBe(added.id);

    const { body: list } = await cab(secretary).get('/lab-tests').expect(200);
    expect(list).toEqual([{ id: added.id, name: 'Lipase pancréatique', unit: 'UI/L' }]);
    const { body } = await cab(secretary).post('/lab-tests').send({ name: 'Amylase' }).expect(403);
    expect(body.code).toBe('MEDICAL_ONLY');
    await cab(owner).post('/lab-tests').send({ name: 'x' }).expect(400);
  });

  it('removes a test from the list, not from past results', async () => {
    const { body: patient } = await cab(owner)
      .post('/patients')
      .send({ firstName: 'Omar', lastName: 'Alaoui', sex: 'male' })
      .expect(201);
    const [test] = (await cab(owner).get('/lab-tests').expect(200)).body;
    await cab(owner)
      .post(`/patients/${patient.id}/lab-results`)
      .send({ name: test.name, unit: test.unit, value: '42', takenOn: '2026-12-01' })
      .expect(201);

    await cab(secretary).delete(`/lab-tests/${test.id}`).expect(403);
    await cab(owner).delete(`/lab-tests/${test.id}`).expect(204);
    await cab(owner).delete(`/lab-tests/${test.id}`).expect(404);
    expect((await cab(owner).get('/lab-tests').expect(200)).body).toEqual([]);
    const { body: results } = await cab(owner).get(`/patients/${patient.id}/lab-results`).expect(200);
    expect(results).toEqual([expect.objectContaining({ name: 'Lipase pancréatique', value: '42' })]);
  });
});
