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

const SUB = 'cloche-atlas';
const EMAIL = 'cloche@e2e.test';
const MONDAY = '2030-01-07';

type Inbox = {
  unread: number;
  data: {
    id: string;
    kind: string;
    title: string;
    code: string;
    params: Record<string, unknown>;
    href: string | null;
    readAt: string | null;
  }[];
};

/** The bell: who hears about what, once, and that nobody reads another's. */
describe('clinic: notifications', () => {
  let admin: INestApplication;
  let clinic: INestApplication;
  let adminAgent: Agent;
  let owner: Agent;
  let doctor: Agent;
  let secretary: Agent;
  let tenantId: string;
  let doctorId: string;
  let patientId: string;

  const cab = (agent: Agent) => onCabinet(clinic, SUB, agent);
  const inbox = async (agent: Agent) =>
    (await cab(agent).get('/notifications').expect(200)).body as Inbox;
  const book = async (time: string) =>
    (
      await cab(secretary)
        .post('/appointments')
        .send({
          patientId,
          practitionerId: doctorId,
          reason: 'Consultation',
          startsAt: `${MONDAY}T${time}:00+00:00`,
          endsAt: `${MONDAY}T${time.slice(0, 3)}30:00+00:00`,
        })
        .expect(201)
    ).body.id as string;
  const setStatus = (agent: Agent, id: string, status: string) =>
    cab(agent).post(`/appointments/${id}/status`).send({ status }).expect(200);

  beforeAll(async () => {
    admin = await createApp();
    adminAgent = await signInAdmin(admin);
    const invitations = captureInvitations(admin);
    tenantId = await provisionCabinet(adminAgent, SUB, EMAIL);
    await adminAgent
      .patch(`/tenants/${tenantId}`)
      .send({ maxDoctors: 3 })
      .expect(200);
    clinic = await createClinicApp();
    owner = await signInDoctor(clinic, SUB, invitations.get(EMAIL)!);
    doctor = await addStaff(clinic, adminAgent, tenantId, SUB, {
      name: 'Dr Yassine Amrani',
      email: 'amrani@cloche.test',
      role: 'doctor',
    });
    secretary = await addStaff(clinic, adminAgent, tenantId, SUB, {
      name: 'Salma Secrétaire',
      email: 'secretaire@cloche.test',
      role: 'secretary',
    });
    doctorId = (await cab(doctor).get('/auth/me').expect(200)).body.user.id;
    patientId = (
      await cab(owner)
        .post('/patients')
        .send({ firstName: 'Omar', lastName: 'Alaoui', sex: 'male', coverage: 'cnss' })
        .expect(201)
    ).body.id;
  });
  afterAll(async () => {
    await clinic?.close();
    await admin?.close();
  });

  it('tells the responsible doctor about a new patient, not the one who added it', async () => {
    const { body } = await cab(secretary)
      .post('/patients')
      .send({ firstName: 'Nadia', lastName: 'Bennani', sex: 'female' })
      .expect(201);
    expect((await inbox(owner)).data[0]).toMatchObject({
      kind: 'patient',
      title: 'Nouveau patient : BENNANI Nadia',
      code: 'patient_created',
      params: { patient: 'BENNANI Nadia', by: 'Salma Secrétaire' },
      href: `/patients?patient=${body.id}`,
    });
    expect((await inbox(secretary)).data).toHaveLength(0);
    expect((await inbox(doctor)).data).toHaveLength(0);
  });

  it('tells the visit’s doctor and the owner about a new appointment', async () => {
    const id = await book('10:00');
    for (const agent of [doctor, owner]) {
      expect((await inbox(agent)).data[0]).toMatchObject({
        kind: 'appointment',
        code: 'appointment_booked',
        params: { patient: 'ALAOUI Omar', day: MONDAY, time: '10:00' },
        href: `/appointments?view=day&date=${MONDAY}`,
      });
    }
    expect((await inbox(secretary)).data).toHaveLength(0);
    // Arrivals, absences and cancellations are no longer told.
    const before = (await inbox(doctor)).unread;
    await setStatus(secretary, id, 'arrived');
    await setStatus(secretary, id, 'scheduled');
    await setStatus(secretary, id, 'no_show');
    expect((await inbox(doctor)).unread).toBe(before);
  });

  it('tells them about a payment and each mutuelle switch', async () => {
    const { body: act } = await cab(owner)
      .post('/acts')
      .send({ name: 'Consultation', price: 25000 })
      .expect(201);
    const id = await book('15:00');
    await cab(secretary)
      .post(`/appointments/${id}/checkout`)
      .send({
        items: [{ actId: act.id, label: act.name, unitPrice: act.price, quantity: 1 }],
        mutuelle: true,
        payment: { amount: 10000, method: 'cash' },
      })
      .expect(200);
    for (const agent of [doctor, owner]) {
      expect((await inbox(agent)).data[0]).toMatchObject({
        kind: 'payment',
        code: 'payment_received',
        params: { patient: 'ALAOUI Omar', amount: 10000 },
        href: '/payments',
      });
    }
    await cab(secretary).put(`/appointments/${id}/mutuelle`).send({ mutuelle: false }).expect(200);
    await cab(secretary).put(`/appointments/${id}/mutuelle`).send({ mutuelle: true }).expect(200);
    // The same answer again: nothing new.
    await cab(secretary).put(`/appointments/${id}/mutuelle`).send({ mutuelle: true }).expect(200);
    const codes = (await inbox(doctor)).data.filter((n) => n.kind === 'mutuelle').map((n) => n.code);
    expect(codes).toEqual(['mutuelle_on', 'mutuelle_off']);
    expect((await inbox(secretary)).data).toHaveLength(0);
  });

  it('lets each person read only their own', async () => {
    const before = await inbox(doctor);
    const first = before.data[0];
    await cab(secretary).post(`/notifications/${first.id}/read`).expect(204);
    expect((await inbox(doctor)).unread).toBe(before.unread);

    await cab(doctor).post(`/notifications/${first.id}/read`).expect(204);
    expect((await inbox(doctor)).unread).toBe(before.unread - 1);

    await cab(doctor).post('/notifications/read').expect(204);
    expect((await inbox(doctor)).unread).toBe(0);
  });
});
