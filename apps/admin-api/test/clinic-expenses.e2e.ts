import type { INestApplication } from '@nestjs/common';
import { moroccoDay } from '@cabinova/morocco-time';
import { type Agent, createApp, signInAdmin } from './app.js';
import {
  addStaff,
  captureInvitations,
  createClinicApp,
  onCabinet,
  provisionCabinet,
  signInDoctor,
} from './clinic.js';

const SUB = 'charges-atlas';
const EMAIL = 'charges@e2e.test';

/**
 * Charges du cabinet: types with a usual amount, charges with their
 * filters and totals, a recurring charge whose due months wait in
 * « À enregistrer » until recorded, and the year's Résultat. The
 * secretary has no access until the owner gives the right.
 */
describe('clinic: charges (expenses)', () => {
  let admin: INestApplication;
  let clinic: INestApplication;
  let owner: Agent;
  let secretary: Agent;
  let secretaryId: string;
  let rent: { id: string };
  let water: { id: string };

  const cab = (agent: Agent = owner) => onCabinet(clinic, SUB, agent);
  const today = moroccoDay();
  const month = today.slice(0, 7);

  beforeAll(async () => {
    admin = await createApp();
    const adminAgent = await signInAdmin(admin);
    const invitations = captureInvitations(admin);
    const tenantId = await provisionCabinet(adminAgent, SUB, EMAIL);
    clinic = await createClinicApp();
    owner = await signInDoctor(clinic, SUB, invitations.get(EMAIL)!);
    secretary = await addStaff(clinic, adminAgent, tenantId, SUB, {
      name: 'Salma Secrétaire',
      email: 'secretaire@charges.test',
      role: 'secretary',
    });
    const { body: me } = await cab(secretary).get('/auth/me').expect(200);
    secretaryId = me.user.id;
  });
  afterAll(async () => {
    await clinic?.close();
    await admin?.close();
  });

  it('keeps one list of types, each with its usual amount', async () => {
    rent = (
      await cab().post('/expense-types').send({ name: ' Loyer ', defaultAmount: 800000 }).expect(201)
    ).body;
    water = (await cab().post('/expense-types').send({ name: 'Eau' }).expect(201)).body;
    const { body: taken } = await cab().post('/expense-types').send({ name: 'loyer' }).expect(409);
    expect(taken.code).toBe('EXPENSE_TYPE_TAKEN');
    const { body: types } = await cab().get('/expense-types').expect(200);
    expect(types.map((t: { name: string }) => t.name)).toEqual(['Eau', 'Loyer']);
    expect(types.find((t: { name: string }) => t.name === 'Loyer').defaultAmount).toBe(800000);
  });

  it('records charges, filters them and totals them', async () => {
    await cab()
      .post('/expenses')
      .send({ typeId: water.id, payee: 'Lydec', amount: 45000, paidOn: today, note: ' Facture ' })
      .expect(201);
    const { body: other } = await cab()
      .post('/expenses')
      .send({ typeId: water.id, payee: 'Lydec', amount: 30000, paidOn: today })
      .expect(201);
    const { body: page } = await cab().get('/expenses?q=lydec').expect(200);
    expect(page.totals).toMatchObject({ amount: 75000, count: 2, top: { name: 'Eau', amount: 75000 } });
    expect(page.data[0]).toMatchObject({ payee: 'Lydec', type: { name: 'Eau' } });

    await cab().delete(`/expenses/${other.id}`).expect(200);
    const { body: after } = await cab().get(`/expenses?type=${water.id}`).expect(200);
    expect(after.totals.amount).toBe(45000);

    const { body: inUse } = await cab().delete(`/expense-types/${water.id}`).expect(409);
    expect(inUse.code).toBe('EXPENSE_TYPE_IN_USE');
  });

  it('lists a recurring charge’s due month until it is recorded, once', async () => {
    const { body: recurring } = await cab()
      .post('/recurring-expenses')
      .send({ typeId: rent.id, payee: 'Propriétaire', amount: 800000, day: 1, startMonth: month })
      .expect(201);
    const { body: dues } = await cab().get('/recurring-expenses/dues').expect(200);
    expect(dues).toEqual([
      expect.objectContaining({ recurringId: recurring.id, month, payee: 'Propriétaire', amount: 800000 }),
    ]);

    const { body: recorded } = await cab()
      .post(`/recurring-expenses/${recurring.id}/record`)
      .send({ month })
      .expect(200);
    expect(recorded).toMatchObject({ amount: 800000, recurring: true, type: { name: 'Loyer' } });
    await cab().post(`/recurring-expenses/${recurring.id}/record`).send({ month }).expect(409);
    expect((await cab().get('/recurring-expenses/dues').expect(200)).body).toEqual([]);

    const { body: list } = await cab().get('/recurring-expenses').expect(200);
    expect(list[0]).toMatchObject({ id: recurring.id, pending: 0, active: true });
  });

  it('gives the year’s result: received minus charges', async () => {
    const { body } = await cab().get(`/reports/result?from=${month}-01&to=${today}`).expect(200);
    const current = body.months.at(-1);
    expect(current).toMatchObject({ month, expenses: 845000, received: 0, result: -845000 });
    expect(body.total.expenses).toBe(845000);
  });

  it('is the owner’s until the right is given', async () => {
    const { body: refused } = await cab(secretary).get('/expenses').expect(403);
    expect(refused).toMatchObject({ code: 'PERMISSION_DENIED', permission: 'expenses' });
    const { body: team } = await cab().get('/team').expect(200);
    const salma = team.members.find((m: { id: string }) => m.id === secretaryId);
    await cab()
      .put(`/team/${secretaryId}`)
      .send({ name: salma.name, role: 'secretary', spaceIds: salma.spaceIds, permissions: { expenses: true } })
      .expect(200);
    await cab(secretary).get('/expenses').expect(200);
  });
});
