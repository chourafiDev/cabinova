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

const SUB = 'entete-atlas';

/** A 1×1 PNG. */
const LOGO =
  'data:image/png;base64,iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mNk+M9QDwADhgGAWjR9awAAAABJRU5ErkJggg==';

const LETTERHEAD = {
  color: '#0f766e',
  watermark: true,
  logo: LOGO,
  fr: {
    name: '  Dr. Hind OUAKRIM ',
    lines: ['Spécialiste en endocrinologie', '  ', 'Diabétologie et nutrition'],
    body: '<p><span style="color: #0f766e">Lauréate de la Faculté de Médecine de Marrakech</span></p><ul><li>Diabète</li><li>Thyroïde</li></ul><script>alert(1)</script>',
  },
  ar: {
    name: 'الدكتورة هند وكريم',
    lines: ['اختصاصية في أمراض الغدد'],
    body: '<p></p>',
  },
  footer: '<p>Lotissement Zaytoune N°9, Ait Ourir · Tél : 0525 25 73 63</p>',
};

/**
 * Papier à en-tête: each doctor saves their own letterhead (logo as a data
 * URL), and their printed documents carry it; the secretary has none.
 */
describe('clinic: letterhead', () => {
  let admin: INestApplication;
  let clinic: INestApplication;
  let owner: Agent;
  let secretary: Agent;
  let patientId: string;

  const cab = (agent: Agent) => onCabinet(clinic, SUB, agent);

  beforeAll(async () => {
    admin = await createApp();
    const adminAgent = await signInAdmin(admin);
    const invitations = captureInvitations(admin);
    const tenantId = await provisionCabinet(adminAgent, SUB, 'entete@e2e.test');
    clinic = await createClinicApp();
    owner = await signInDoctor(clinic, SUB, invitations.get('entete@e2e.test')!);
    secretary = await addStaff(clinic, adminAgent, tenantId, SUB, {
      name: 'Salma Accueil',
      email: 'accueil@entete.test',
      role: 'secretary',
    });
    patientId = (
      await cab(owner)
        .post('/patients')
        .send({ firstName: 'Kamal', lastName: 'Benabbou', sex: 'male' })
        .expect(201)
    ).body.id;
  });
  afterAll(async () => {
    await clinic?.close();
    await admin?.close();
  });

  it('saves the doctor’s letterhead, cleaned; doctors only', async () => {
    await cab(secretary).get('/letterhead').expect(403);
    await cab(secretary).put('/letterhead').send(LETTERHEAD).expect(403);
    expect((await cab(owner).get('/letterhead').expect(200)).body).toEqual({
      letterhead: null,
    });

    const { body: saved } = await cab(owner)
      .put('/letterhead')
      .send(LETTERHEAD)
      .expect(200);
    expect(saved).toEqual({
      ...LETTERHEAD,
      // Not sent: the usual faintness.
      watermarkOpacity: 7,
      fr: {
        name: 'Dr. Hind OUAKRIM',
        lines: ['Spécialiste en endocrinologie', 'Diabétologie et nutrition'],
        // Cleaned: the colour and the list stay, the script goes.
        body: '<p><span style="color:#0f766e">Lauréate de la Faculté de Médecine de Marrakech</span></p><ul><li>Diabète</li><li>Thyroïde</li></ul>',
      },
      // An empty editor is no text.
      ar: { ...LETTERHEAD.ar, body: '' },
    });
    expect((await cab(owner).get('/letterhead').expect(200)).body).toEqual({
      letterhead: saved,
    });
  });

  it('refuses what is not an image, a bad colour or too many lines', async () => {
    for (const bad of [
      { logo: 'data:text/html;base64,PHNjcmlwdD4=' },
      { logo: 'https://example.com/logo.png' },
      { color: 'red' },
      { footer: 'x'.repeat(5_001) },
      { watermarkOpacity: 2 },
      { watermarkOpacity: 31 },
      { watermarkOpacity: 12.5 },
    ]) {
      await cab(owner)
        .put('/letterhead')
        .send({ ...LETTERHEAD, ...bad })
        .expect(400);
    }
  });

  it('keeps the watermark opacity the doctor chose', async () => {
    const { body } = await cab(owner)
      .put('/letterhead')
      .send({ ...LETTERHEAD, watermarkOpacity: 18 })
      .expect(200);
    expect(body.watermarkOpacity).toBe(18);
    expect((await cab(owner).get('/letterhead').expect(200)).body.letterhead.watermarkOpacity).toBe(18);
  });

  it('takes a logo of a few hundred KB (body over 100 KB)', async () => {
    const big = `data:image/png;base64,${'A'.repeat(300_000)}`;
    const { body } = await cab(owner)
      .put('/letterhead')
      .send({ ...LETTERHEAD, logo: big })
      .expect(200);
    expect(body.logo).toHaveLength(big.length);
    await cab(owner)
      .put('/letterhead')
      .send({ ...LETTERHEAD, logo: `data:image/png;base64,${'A'.repeat(500_000)}` })
      .expect(400);
    await cab(owner).put('/letterhead').send(LETTERHEAD).expect(200);
  });

  it('prints it on the doctor’s certificates; the plain header once reset', async () => {
    const { body: certificate } = await cab(owner)
      .post('/certificates')
      .send({
        patientId,
        kind: 'day',
        startsOn: '2026-12-19',
        body: '<p>Certifie avoir examiné ce jour le patient.</p>',
      })
      .expect(201);
    const print = () =>
      cab(secretary).get(`/certificates/${certificate.id}/print`).expect(200);
    expect((await print()).body.letterhead).toMatchObject({
      color: '#0f766e',
      fr: { name: 'Dr. Hind OUAKRIM' },
    });

    await cab(owner).delete('/letterhead').expect(204);
    expect((await print()).body.letterhead).toBeNull();
    expect((await cab(owner).get('/letterhead').expect(200)).body).toEqual({
      letterhead: null,
    });
  });
});
