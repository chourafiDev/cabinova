import type { INestApplication } from '@nestjs/common';
import { type Agent, createApp, signInAdmin } from './app.js';
import {
  addStaff,
  captureInvitations,
  createClinicApp,
  onCabinet,
  openEveryDay,
  provisionCabinet,
  signInDoctor,
} from './clinic.js';

const SUB = 'stats-atlas';
const EMAIL = 'stats@e2e.test';
/** Lower case, without accents. */
const plain = (s: string) => s.normalize('NFD').replace(/\p{Diacritic}/gu, '').toLowerCase();
const SEPTEMBER = { from: '2026-09-01', to: '2026-09-30' };

/**
 * Statistiques: a known agenda (one visit in August, five appointments in
 * September) read back as totals, rates, series and breakdowns.
 */
describe('clinic: reports', () => {
  let admin: INestApplication;
  let clinic: INestApplication;
  let owner: Agent;
  let doctor: Agent;
  let secretary: Agent;
  let ownerId: string;
  let doctorId: string;

  const cab = (agent: Agent = owner) => onCabinet(clinic, SUB, agent);
  const report = (query: Record<string, string>, agent: Agent = owner) =>
    cab(agent).get('/reports').query(query);

  beforeAll(async () => {
    admin = await createApp();
    const adminAgent = await signInAdmin(admin);
    const invitations = captureInvitations(admin);
    const tenantId = await provisionCabinet(adminAgent, SUB, EMAIL);
    await adminAgent
      .patch(`/tenants/${tenantId}`)
      .send({ maxDoctors: 3 })
      .expect(200);
    clinic = await createClinicApp();
    owner = await signInDoctor(clinic, SUB, invitations.get(EMAIL)!);
    await openEveryDay(clinic, SUB, owner);
    doctor = await addStaff(clinic, adminAgent, tenantId, SUB, {
      name: 'Dr Yassine Amrani',
      email: 'amrani@stats.test',
      role: 'doctor',
    });
    secretary = await addStaff(clinic, adminAgent, tenantId, SUB, {
      name: 'Salma Secrétaire',
      email: 'secretaire@stats.test',
      role: 'secretary',
    });
    ownerId = (await cab().get('/auth/me').expect(200)).body.user.id;
    doctorId = (await cab(doctor).get('/auth/me').expect(200)).body.user.id;

    const patient = async (body: Record<string, string>) =>
      (await cab().post('/patients').send(body).expect(201)).body.id as string;
    const amina = await patient({
      firstName: 'Amina',
      lastName: 'Fassi',
      sex: 'female',
      birthDate: '1990-05-12',
      coverage: 'cnss',
    });
    const omar = await patient({
      firstName: 'Omar',
      lastName: 'Alaoui',
      sex: 'male',
      birthDate: '2015-02-01',
    });
    const leila = await patient({
      firstName: 'Leila',
      lastName: 'Bennani',
      sex: 'female',
      coverage: 'cnops',
    });
    const visit = async (
      patientId: string,
      practitionerId: string,
      start: string,
      status: string,
      motifs: string[] = [],
    ) => {
      const { body } = await cab()
        .post('/appointments')
        .send({
          patientId,
          practitionerId,
          reason: 'Consultation',
          motifs,
          startsAt: `${start}:00+01:00`,
          endsAt: `${start.slice(0, 13)}:30:00+01:00`,
        })
        .expect(201);
      // A visit is finished with its price.
      if (status === 'completed') {
        await cab()
          .post(`/appointments/${body.id}/checkout`)
          .send({ items: [{ label: 'Consultation', unitPrice: 0, quantity: 1 }] })
          .expect(200);
      }
      await cab()
        .post(`/appointments/${body.id}/status`)
        .send({ status })
        .expect(200);
      return body.id as string;
    };
    // August: Amina's first visit (so she is "returning" in September).
    await visit(amina, ownerId, '2026-08-18T09:00', 'completed');
    // September.
    const aminaVisit = await visit(amina, ownerId, '2026-09-07T09:00', 'completed', ['Diabète']);
    const omarVisit = await visit(omar, doctorId, '2026-09-08T10:00', 'completed', ['DIABETE', 'Angine']);
    await visit(leila, ownerId, '2026-09-08T11:00', 'no_show');
    await visit(leila, ownerId, '2026-09-09T09:00', 'cancelled');
    await visit(omar, doctorId, '2026-09-15T09:00', 'completed');
    // Two ordonnances in September, by two doctors: the same medicine in two spellings.
    await cab(owner)
      .put(`/prescriptions/visit/${aminaVisit}`)
      .send({
        items: [
          { medication: 'Paracétamol 1 g', posology: '1 cp x 3 / j', duration: '5 jours' },
          { medication: 'Amoxicilline 1 g', posology: '1 cp x 2 / j', duration: '7 jours' },
        ],
      })
      .expect(200);
    await cab(doctor)
      .put(`/prescriptions/visit/${omarVisit}`)
      .send({ items: [{ medication: 'paracétamol 1 g', posology: '1 cp', duration: '3 jours' }] })
      .expect(200);
  });
  afterAll(async () => {
    await clinic?.close();
    await admin?.close();
  });

  it('adds up the period and compares it with the one before', async () => {
    const { body } = await report(SEPTEMBER).expect(200);
    expect(body.period).toMatchObject({
      days: 30,
      bucket: 'day',
      previous: { from: '2026-08-02', to: '2026-08-31' },
    });
    expect(body.activity.totals).toEqual({
      appointments: 4,
      completed: 3,
      pending: 0,
      noShow: 1,
      cancelled: 1,
      patients: 2,
      newPatients: 1,
      noShowRate: 25,
      cancellationRate: 20,
    });
    expect(body.activity.previous).toMatchObject({
      completed: 1,
      newPatients: 1,
    });
    expect(body.activity.change.completed).toBe(200);
    expect(body.activity.series).toHaveLength(30);
    expect(
      body.activity.series.find(
        (d: { date: string }) => d.date === '2026-09-08',
      ),
    ).toEqual({
      date: '2026-09-08',
      completed: 1,
      pending: 0,
      noShow: 1,
      cancelled: 0,
      newPatients: 1,
      returningPatients: 0,
    });
  });

  it('describes the patients seen, by sex, age and coverage', async () => {
    const { body } = await report(SEPTEMBER).expect(200);
    expect(body.patients.sex).toEqual({ male: 1, female: 1 });
    const age = Object.fromEntries(
      body.patients.age.map((g: { key: string; count: number }) => [
        g.key,
        g.count,
      ]),
    );
    expect(age).toMatchObject({ '0-14': 1, '25-44': 1, unknown: 0 });
    expect(body.patients.coverage).toEqual(
      expect.arrayContaining([
        { key: 'cnss', count: 1 },
        { key: 'none', count: 1 },
      ]),
    );
  });

  it('ranks the motifs and the medicines prescribed in the period', async () => {
    const { body } = await report(SEPTEMBER).expect(200);
    // The motifs picked (« Diabète » and « DIABETE » together), not the act booked.
    expect(
      body.motifs.map((m: { label: string; count: number }) => [plain(m.label), m.count]),
    ).toEqual([['diabete', 2], ['angine', 1]]);
    expect(
      body.medicines.map((m: { label: string }) => m.label.toLowerCase()),
    ).toEqual(['paracétamol 1 g', 'amoxicilline 1 g']);
    expect(body.medicines[0]).toMatchObject({ count: 2, patients: 2 });
    expect(body.medicines[1]).toMatchObject({ count: 1, patients: 1 });
    // One doctor's own figures only count their ordonnances.
    const { body: mine } = await report({ ...SEPTEMBER, practitioner: doctorId }, doctor).expect(200);
    expect(mine.medicines).toEqual([
      expect.objectContaining({ count: 1, patients: 1 }),
    ]);
    expect(mine.motifs).toHaveLength(2);
    // August had no ordonnance.
    const { body: august } = await report({ from: '2026-08-01', to: '2026-08-31' }).expect(200);
    expect(august.medicines).toEqual([]);
  });

  it('splits by doctor, and shows when appointments happen', async () => {
    const { body } = await report(SEPTEMBER).expect(200);
    expect(body.byPractitioner).toEqual([
      expect.objectContaining({ id: doctorId, completed: 2, patients: 1 }),
      expect.objectContaining({ id: ownerId, completed: 1, noShowRate: 50 }),
    ]);
    expect(body.bySpace).toBeNull();
    expect(body.affluence.heatmap).toEqual(
      expect.arrayContaining([
        { weekday: 1, hour: 9, count: 1 },
        { weekday: 2, hour: 10, count: 1 },
      ]),
    );
    expect(
      body.affluence.heatmap.reduce(
        (s: number, c: { count: number }) => s + c.count,
        0,
      ),
    ).toBe(4);
    expect(body.filters.practitioners.map((p: { id: string }) => p.id)).toEqual(
      [ownerId, doctorId],
    );
  });

  it('weekly buckets for a longer period', async () => {
    const { body } = await report({
      from: '2026-08-01',
      to: '2026-10-31',
    }).expect(200);
    expect(body.period.bucket).toBe('week');
    expect(body.activity.totals.completed).toBe(4);
    await report({ from: '2026-01-01', to: '2027-06-30' }).expect(400);
    await report({ from: '2026-09-30', to: '2026-09-01' }).expect(400);
  });

  it('doctors: the cabinet or their own figures; secretaries: nothing', async () => {
    const { body: all } = await report(SEPTEMBER, doctor).expect(200);
    expect(all.activity.totals.completed).toBe(3);
    expect(all.byPractitioner).toBeNull();
    const { body: mine } = await report(
      { ...SEPTEMBER, practitioner: doctorId },
      doctor,
    ).expect(200);
    expect(mine.activity.totals).toMatchObject({ completed: 2, patients: 1 });
    await report({ ...SEPTEMBER, practitioner: ownerId }, doctor).expect(403);
    await report(SEPTEMBER, secretary).expect(403);
  });

  it('tells booked appointments from patients who came without one', async () => {
    // September: five booked, one of them cancelled.
    const { body: september } = await report(SEPTEMBER).expect(200);
    expect(september.affluence.origins).toEqual({ booked: 4, walkIn: 0 });

    const { body: patient } = await cab()
      .post('/patients')
      .send({ firstName: 'Nadia', lastName: 'Idrissi', sex: 'female' })
      .expect(201);
    const { body: walkIn } = await cab()
      .post('/appointments/walk-in')
      .send({ patientId: patient.id, practitionerId: ownerId, reason: 'Consultation' })
      .expect(201);
    const day = String(walkIn.startsAt).slice(0, 10);
    const { body: today } = await report({ from: day, to: day }).expect(200);
    expect(today.affluence.origins).toEqual({ booked: 0, walkIn: 1 });
  });

  it('a visit has its facture until its payments are all cancelled', async () => {
    const { body: patient } = await cab()
      .post('/patients')
      .send({ firstName: 'Rachid', lastName: 'Zniber', sex: 'male' })
      .expect(201);
    const { body: visit } = await cab()
      .post('/appointments/walk-in')
      .send({ patientId: patient.id, practitionerId: ownerId, reason: 'Consultation' })
      .expect(201);
    const pay = async (amount: number) =>
      (
        await cab()
          .post(`/appointments/${visit.id}/checkout`)
          .send({
            items: [{ label: 'Consultation', unitPrice: 30000, quantity: 1 }],
            payment: { method: 'cash', amount },
          })
          .expect(200)
      ).body.paymentId as string;
    const invoiced = async () =>
      (await cab().get('/accounting/visits').query({ search: 'zniber' }).expect(200)).body.visits[0]
        .invoiced;

    const first = await pay(10000);
    const second = await pay(5000);
    expect(await invoiced()).toBe(false);
    // The secretary prints it.
    await cab(secretary).post(`/payments/${first}/printed`).expect(204);
    expect(await invoiced()).toBe(true);
    const cancel = (id: string) =>
      cab().post(`/payments/${id}/cancel`).send({ reason: 'Erreur de saisie' }).expect(200);
    await cancel(first);
    expect(await invoiced()).toBe(true);
    await cancel(second);
    expect(await invoiced()).toBe(false);
  });
});
