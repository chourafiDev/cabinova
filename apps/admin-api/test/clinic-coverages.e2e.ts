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

const SUB = 'couvertures-atlas';
const EMAIL = 'couvertures@e2e.test';

/** Paramètres › Couvertures: the cabinet's own list, used by the patient files. */
describe('clinic: coverages', () => {
  let admin: INestApplication;
  let clinic: INestApplication;
  let owner: Agent;
  let secretary: Agent;

  const cab = (agent: Agent = owner) => onCabinet(clinic, SUB, agent);
  const names = async () =>
    (await cab(secretary).get('/coverages').expect(200)).body.map((c: { name: string }) => c.name);
  const idOf = async (name: string) =>
    (await cab().get('/coverages').expect(200)).body.find((c: { name: string }) => c.name === name)
      .id as string;
  const omar = { firstName: 'Omar', lastName: 'Alaoui', sex: 'male' };

  beforeAll(async () => {
    admin = await createApp();
    const adminAgent = await signInAdmin(admin);
    const invitations = captureInvitations(admin);
    const tenantId = await provisionCabinet(adminAgent, SUB, EMAIL);
    clinic = await createClinicApp();
    owner = await signInDoctor(clinic, SUB, invitations.get(EMAIL)!);
    secretary = await addStaff(clinic, adminAgent, tenantId, SUB, {
      name: 'Salma Secrétaire',
      email: 'secretaire@couvertures.test',
      role: 'secretary',
    });
  });
  afterAll(async () => {
    await clinic?.close();
    await admin?.close();
  });

  it('starts with the Moroccan schemes; only the settings right renames or removes them', async () => {
    expect(await names()).toEqual(['cnss', 'cnops', 'amo_tadamon', 'far', 'private']);
    await cab(secretary).patch(`/coverages/${await idOf('far')}`).send({ name: 'FAR 2' }).expect(403);
    await cab(secretary).get('/coverages/manage').expect(403);
    await cab(secretary).delete(`/coverages/${await idOf('far')}`).expect(403);
  });

  it('adds one, without doubles or reserved names', async () => {
    // The desk too, from the patient form.
    const { body: added } = await cab(secretary)
      .post('/coverages')
      .send({ name: '  MGPAP ' })
      .expect(201);
    expect(added.name).toBe('MGPAP');
    expect(await names()).toEqual(['cnss', 'cnops', 'amo_tadamon', 'far', 'private', 'MGPAP']);
    // Already there: the existing one is given back.
    const { body: again } = await cab().post('/coverages').send({ name: 'mgpap' }).expect(201);
    expect(again).toEqual(added);
    const { body: cnss } = await cab().post('/coverages').send({ name: 'CNSS (AMO)' }).expect(201);
    expect(cnss.name).toBe('cnss');
    expect(await names()).toHaveLength(6);
    await cab().post('/coverages').send({ name: 'Aucune' }).expect(400);
    await cab().post('/coverages').send({ name: 'Wafa, Saham' }).expect(400);
  });

  it('a patient takes one of the list; renaming follows, removing keeps it', async () => {
    await cab().post('/patients').send({ ...omar, coverage: 'Inconnue' }).expect(400);
    const { body: patient } = await cab()
      .post('/patients')
      .send({ ...omar, coverage: 'MGPAP' })
      .expect(201);
    expect(patient.coverage).toBe('MGPAP');

    const id = await idOf('MGPAP');
    await cab().patch(`/coverages/${id}`).send({ name: 'CNOPS' }).expect(409);
    await cab().patch(`/coverages/${id}`).send({ name: 'MGPAP Maroc' }).expect(200);
    const read = async () => (await cab().get(`/patients/${patient.id}`).expect(200)).body.coverage;
    expect(await read()).toBe('MGPAP Maroc');
    const { body: managed } = await cab().get('/coverages/manage').expect(200);
    expect(managed.find((c: { id: string }) => c.id === id)).toMatchObject({ patients: 1 });

    await cab().delete(`/coverages/${id}`).expect(200);
    expect(await names()).not.toContain('MGPAP Maroc');
    // The file keeps it, and still saves; another file can't take it any more.
    await cab()
      .put(`/patients/${patient.id}`)
      .send({ ...omar, city: 'Fès', coverage: 'MGPAP Maroc' })
      .expect(200);
    expect(await read()).toBe('MGPAP Maroc');
    await cab()
      .post('/patients')
      .send({ ...omar, firstName: 'Ali', coverage: 'MGPAP Maroc' })
      .expect(400);
  });

  it('a starting scheme can go and come back under its key', async () => {
    await cab().delete(`/coverages/${await idOf('far')}`).expect(200);
    expect(await names()).not.toContain('far');
    const { body } = await cab().post('/coverages').send({ name: 'FAR' }).expect(201);
    expect(body.name).toBe('far');
  });
});
