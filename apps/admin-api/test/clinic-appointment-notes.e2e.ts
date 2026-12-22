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
} from './clinic.js';

const SUB = 'notes-rdv';
const EMAIL = 'notes-rdv@e2e.test';

/**
 * Note RDV: the doctor asks the desk for the next visit; the desk sees it on
 * the patient's file, books it, and the note is done.
 */
describe('clinic: appointment notes', () => {
  let admin: INestApplication;
  let clinic: INestApplication;
  let owner: Agent;
  let secretary: Agent;
  let tenant: { agent: Agent; tenantId: string };
  let doctorId: string;
  let patientId: string;
  let otherId: string;
  const cab = (agent: Agent) => onCabinet(clinic, SUB, agent);

  beforeAll(async () => {
    admin = await createApp();
    const adminAgent = await signInAdmin(admin);
    const invitations = captureInvitations(admin);
    const tenantId = await provisionCabinet(adminAgent, SUB, EMAIL);
    tenant = { agent: adminAgent, tenantId };
    clinic = await createClinicApp();
    owner = await signInDoctor(clinic, SUB, invitations.get(EMAIL)!);
    await openEveryDay(clinic, SUB, owner);
    secretary = await addStaff(clinic, adminAgent, tenantId, SUB, {
      name: 'Salma Secrétaire',
      email: 'secretaire@notes.test',
      role: 'secretary',
    });
    doctorId = (await cab(owner).get('/auth/me').expect(200)).body.user.id;
    patientId = (
      await cab(owner)
        .post('/patients')
        .send({ firstName: 'Omar', lastName: 'Alaoui', sex: 'male' })
        .expect(201)
    ).body.id;
    otherId = (
      await cab(owner)
        .post('/patients')
        .send({ firstName: 'Salma', lastName: 'Bennani', sex: 'female' })
        .expect(201)
    ).body.id;
  });
  afterAll(async () => {
    await clinic?.close();
    await admin?.close();
  });

  it('lets a doctor write one, counted from today', async () => {
    const { body } = await cab(secretary)
      .post(`/patients/${patientId}/appointment-notes`)
      .send({ act: 'Consultation', amount: 3, unit: 'months' })
      .expect(403);
    expect(body.code).toBe('MEDICAL_ONLY');
    await cab(owner)
      .post(`/patients/${patientId}/appointment-notes`)
      .send({ act: 'Consultation', amount: 0, unit: 'months' })
      .expect(400);
    await cab(owner)
      .post(`/patients/${patientId}/appointment-notes`)
      .send({ act: 'Consultation', amount: 2, unit: 'weeks' })
      .expect(400);

    const { body: note } = await cab(owner)
      .post(`/patients/${patientId}/appointment-notes`)
      .send({ act: ' Contrôle ', amount: 15, unit: 'days', note: 'À jeun' })
      .expect(201);
    expect(note).toMatchObject({
      act: 'Contrôle',
      amount: 15,
      unit: 'days',
      note: 'À jeun',
      practitioner: { id: doctorId },
    });
    expect(note.targetOn).toMatch(/^\d{4}-\d{2}-\d{2}$/);
    const days = (Date.parse(note.targetOn) - Date.parse(note.createdAt.slice(0, 10))) / 86_400_000;
    expect(Math.round(days)).toBe(15);
  });

  it('keeps one note per patient: a second is refused, the doctor edits it', async () => {
    const { body } = await cab(owner)
      .post(`/patients/${patientId}/appointment-notes`)
      .send({ act: 'ECG', amount: 1, unit: 'months' })
      .expect(409);
    expect(body.code).toBe('APPOINTMENT_NOTE_EXISTS');

    await cab(secretary)
      .patch(`/patients/${patientId}/appointment-note`)
      .send({ act: 'ECG', amount: 1, unit: 'months' })
      .expect(403);
    await cab(owner)
      .patch(`/patients/${otherId}/appointment-note`)
      .send({ act: 'ECG', amount: 1, unit: 'months' })
      .expect(404);
    const { body: edited } = await cab(owner)
      .patch(`/patients/${patientId}/appointment-note`)
      .send({ act: 'Contrôle', amount: 1, unit: 'months', note: null })
      .expect(200);
    expect(edited).toMatchObject({ act: 'Contrôle', amount: 1, unit: 'months', note: null });
    const { body: pending } = await cab(secretary)
      .get(`/patients/${patientId}/appointment-notes`)
      .expect(200);
    expect(pending).toHaveLength(1);
    expect(pending[0].id).toBe(edited.id);
  });

  it('shows pending notes to the desk, who books one; then it is done', async () => {
    const { body: pending } = await cab(secretary)
      .get(`/patients/${patientId}/appointment-notes`)
      .expect(200);
    expect(pending).toHaveLength(1);
    const note = pending[0];

    // Another patient's appointment can't close it.
    const foreign = await bookToday(clinic, SUB, secretary, tenant, {
      patientId: otherId,
      practitionerId: doctorId,
      from: '09:00',
      to: '09:30',
    });
    await cab(secretary)
      .post(`/appointment-notes/${note.id}/booked`)
      .send({ appointmentId: foreign.id })
      .expect(404);

    const visit = await bookToday(clinic, SUB, secretary, tenant, {
      patientId,
      practitionerId: doctorId,
      from: '10:00',
      to: '10:30',
    });
    await cab(secretary)
      .post(`/appointment-notes/${note.id}/booked`)
      .send({ appointmentId: visit.id })
      .expect(200);
    expect(
      (await cab(secretary).get(`/patients/${patientId}/appointment-notes`).expect(200)).body,
    ).toEqual([]);
    // Done once.
    await cab(secretary)
      .post(`/appointment-notes/${note.id}/booked`)
      .send({ appointmentId: visit.id })
      .expect(404);
  });

  it('lets the doctor withdraw a note, not the desk', async () => {
    const { body: note } = await cab(owner)
      .post(`/patients/${patientId}/appointment-notes`)
      .send({ act: 'ECG', amount: 6, unit: 'months' })
      .expect(201);
    await cab(secretary).delete(`/appointment-notes/${note.id}`).expect(403);
    await cab(owner).delete(`/appointment-notes/${note.id}`).expect(204);
    expect(
      (await cab(owner).get(`/patients/${patientId}/appointment-notes`).expect(200)).body,
    ).toEqual([]);
  });

  it('refuses an archived file, and goes with a deleted one', async () => {
    await cab(owner)
      .post(`/patients/${otherId}/archive`)
      .send({ reason: 'Patient déménagé' })
      .expect(200);
    const { body } = await cab(owner)
      .post(`/patients/${otherId}/appointment-notes`)
      .send({ act: 'ECG', amount: 1, unit: 'months' })
      .expect(400);
    expect(body.code).toBe('APPOINTMENT_NOTE_ARCHIVED');

    await cab(owner)
      .post(`/patients/${patientId}/appointment-notes`)
      .send({ act: 'ECG', amount: 1, unit: 'months' })
      .expect(201);
    await cab(owner)
      .post(`/patients/${patientId}/purge`)
      .send({ password: 'mot-de-passe-docteur' })
      .expect(204);
  });
});
