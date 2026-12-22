import { createServer, type Server } from 'node:http';
import type { AddressInfo } from 'node:net';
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
  signInAgain,
  signInDoctor,
} from './clinic.js';

const SUB = 'assistant-atlas';
const EMAIL = 'assistant@e2e.test';
const SECRETARY = 'secretaire@assistant.test';
const STAFF_PASSWORD = 'mot-de-passe-equipe';

type Body = {
  model: string;
  messages: { role: string; content: string | null; tool_call_id?: string }[];
  tools?: { function: { name: string } }[];
};

/**
 * A stand-in for DeepSeek's chat API: a question naming a topic gets a tool
 * call, the tool's answer gets a final reply; « crédit » answers 402 as an
 * empty account would. Every request is kept to check what left the app.
 */
function fakeDeepseek() {
  const requests: Body[] = [];
  const server = createServer((req, res) => {
    let raw = '';
    req.on('data', (c: Buffer) => (raw += c.toString()));
    req.on('end', () => {
      const body = JSON.parse(raw) as Body;
      requests.push(body);
      const last = body.messages.at(-1)!;
      const reply = (message: object) => {
        res.setHeader('Content-Type', 'application/json');
        res.end(JSON.stringify({ choices: [{ message, finish_reason: 'stop' }] }));
      };
      const call = (name: string, args: object) =>
        reply({
          role: 'assistant',
          content: null,
          tool_calls: [{ id: `call-${requests.length}`, type: 'function', function: { name, arguments: JSON.stringify(args) } }],
        });
      if (last.role === 'tool') return reply({ role: 'assistant', content: 'Voici : **Omar ALAOUI**, [Salle d’attente](/appointments?tab=waiting).' });
      const q = last.content ?? '';
      if (q.includes('crédit')) {
        res.statusCode = 402;
        return res.end('{"error":"Insufficient Balance"}');
      }
      if (q.includes('attente')) return call('salle_attente', {});
      if (q.includes('patient')) return call('rechercher_patient', { recherche: 'Alaoui' });
      if (q.includes('compta')) return call('comptabilite', {});
      return reply({ role: 'assistant', content: 'Bonjour !' });
    });
  });
  return { server, requests };
}

/**
 * The DeepSeek assistant: off unless the cabinet's offer includes it; then
 * each staff member asks within their rights, conversations are their own,
 * and the tools return administrative data only (no CIN, phones masked,
 * nothing medical).
 */
describe('clinic: assistant', () => {
  let admin: INestApplication;
  let clinic: INestApplication;
  let adminAgent: Agent;
  let tenantId: string;
  let owner: Agent;
  let secretary: Agent;
  let deepseek: ReturnType<typeof fakeDeepseek>;
  const env = { ...process.env };

  const cab = (agent: Agent) => onCabinet(clinic, SUB, agent);
  /** What the app sent back to DeepSeek from its tools, in the last exchange. */
  const toolOutputs = () =>
    deepseek.requests
      .at(-1)!
      .messages.filter((m) => m.role === 'tool')
      .map((m) => m.content ?? '');

  beforeAll(async () => {
    deepseek = fakeDeepseek();
    await new Promise<void>((resolve) => deepseek.server.listen(0, '127.0.0.1', resolve));
    const { port } = deepseek.server.address() as AddressInfo;
    process.env.DEEPSEEK_API_KEY = 'e2e-fake-key';
    process.env.DEEPSEEK_BASE_URL = `http://127.0.0.1:${port}`;

    admin = await createApp();
    adminAgent = await signInAdmin(admin);
    const invitations = captureInvitations(admin);
    tenantId = await provisionCabinet(adminAgent, SUB, EMAIL);
    clinic = await createClinicApp();
    owner = await signInDoctor(clinic, SUB, invitations.get(EMAIL)!);
    await openEveryDay(clinic, SUB, owner);
    await addStaff(clinic, adminAgent, tenantId, SUB, {
      name: 'Salma Secrétaire',
      email: SECRETARY,
      role: 'secretary',
    });
    const { body: me } = await cab(owner).get('/auth/me').expect(200);
    const { body: patient } = await cab(owner)
      .post('/patients')
      .send({
        firstName: 'Omar',
        lastName: 'Alaoui',
        sex: 'male',
        coverage: 'cnss',
        phone: '0623038907',
        cin: 'AB123456',
      })
      .expect(201);
    const visit = await bookToday(clinic, SUB, owner, { agent: adminAgent, tenantId }, {
      patientId: patient.id,
      practitionerId: me.user.id,
      from: '10:00',
      to: '10:30',
    });
    await cab(owner).post(`/appointments/${visit.id}/status`).send({ status: 'arrived' }).expect(200);
  });
  afterAll(async () => {
    process.env = env;
    await clinic?.close();
    await admin?.close();
    await new Promise((resolve) => deepseek.server.close(resolve));
  });

  it('is off while the cabinet’s offer leaves it out', async () => {
    const { body: me } = await cab(owner).get('/auth/me').expect(200);
    expect(me.features).toEqual({ assistant: false });
    const { body } = await cab(owner)
      .post('/assistant/messages')
      .send({ message: 'Qui est en salle d’attente ?' })
      .expect(403);
    expect(body.code).toBe('FEATURE_DISABLED');
    expect(deepseek.requests).toHaveLength(0);
  });

  it('answers once Super Admin gives the cabinet the feature', async () => {
    // The catalog knows the feature (synced from @cabinova/features at startup).
    const { body: features } = await adminAgent.get(`/tenants/${tenantId}/features`).expect(200);
    expect(features.features.map((f: { key: string }) => f.key)).toContain('assistant');
    await adminAgent
      .put(`/tenants/${tenantId}/features/assistant`)
      .send({ level: 'included', note: 'Test e2e' })
      .expect(200);
    // A new clinic app: the feature is cached a minute per instance.
    await clinic.close();
    clinic = await createClinicApp();
    owner = await signInAgain(clinic, SUB, EMAIL);
    secretary = await signInAgain(clinic, SUB, SECRETARY, STAFF_PASSWORD);

    const { body: me } = await cab(owner).get('/auth/me').expect(200);
    expect(me.features).toEqual({ assistant: true });

    const { body } = await cab(secretary)
      .post('/assistant/messages')
      .send({ message: 'Qui est en salle d’attente ?' })
      .expect(200);
    expect(body.answer).toContain('Omar ALAOUI');
    const [waiting] = toolOutputs().map((o) => JSON.parse(o));
    expect(waiting.enAttente).toEqual([
      expect.objectContaining({ patient: 'ALAOUI Omar', rendezVous: '10:00' }),
    ]);
    const sent = deepseek.requests.at(-1)!;
    expect(sent.messages[0].content).toContain('Salma Secrétaire');
    expect(sent.messages[0].content).toContain('aucune donnée médicale');
  });

  it('offers each person only the tools their rights allow', async () => {
    const offered = (agent: Agent) =>
      cab(agent)
        .post('/assistant/messages')
        .send({ message: 'Bonjour' })
        .expect(200)
        .then(() => deepseek.requests.at(-1)!.tools!.map((t) => t.function.name).sort());
    expect(await offered(secretary)).toEqual(
      ['agenda', 'caisse_du_jour', 'rechercher_patient', 'retards_paiement', 'salle_attente'],
    );
    expect(await offered(owner)).toEqual(
      ['agenda', 'caisse_du_jour', 'comptabilite', 'rechercher_patient', 'retards_paiement', 'salle_attente', 'statistiques'],
    );
    // Asked anyway for a tool it wasn't offered: refused.
    await cab(secretary).post('/assistant/messages').send({ message: 'La compta du mois ?' }).expect(200);
    expect(toolOutputs()).toEqual([JSON.stringify({ erreur: 'Outil indisponible.' })]);
  });

  it('never sends the CIN or a full phone number', async () => {
    await cab(secretary).post('/assistant/messages').send({ message: 'Le patient Alaoui ?' }).expect(200);
    const [out] = toolOutputs();
    expect(out).not.toContain('AB123456');
    expect(out).not.toContain('0623038907');
    expect(JSON.parse(out).patients[0]).toMatchObject({
      nom: 'ALAOUI Omar',
      telephone: '06••••••07',
      couverture: 'cnss',
    });
  });

  it('keeps each conversation to its owner', async () => {
    const first = await cab(secretary)
      .post('/assistant/messages')
      .send({ message: 'Qui est en salle d’attente ?' })
      .expect(200);
    const id = first.body.conversationId;
    await cab(secretary)
      .post('/assistant/messages')
      .send({ message: 'Bonjour', conversationId: id })
      .expect(200);
    // The earlier exchange went back to DeepSeek with the new question.
    expect(deepseek.requests.at(-1)!.messages.map((m) => m.role)).toEqual([
      'system',
      'user',
      'assistant',
      'user',
    ]);

    const { body: mine } = await cab(secretary).get(`/assistant/conversations/${id}`).expect(200);
    expect(mine.messages.map((m: { role: string }) => m.role)).toEqual(['user', 'assistant', 'user', 'assistant']);
    const { body: list } = await cab(secretary).get('/assistant/conversations').expect(200);
    expect(list.map((c: { id: string }) => c.id)).toContain(id);

    await cab(owner).get(`/assistant/conversations/${id}`).expect(404);
    await cab(owner).delete(`/assistant/conversations/${id}`).expect(404);
    const { body: theirs } = await cab(owner).get('/assistant/conversations').expect(200);
    expect(theirs.map((c: { id: string }) => c.id)).not.toContain(id);

    await cab(secretary).delete(`/assistant/conversations/${id}`).expect(204);
    await cab(secretary).get(`/assistant/conversations/${id}`).expect(404);
  });

  it('says so when the DeepSeek account has no credit left', async () => {
    const { body } = await cab(owner)
      .post('/assistant/messages')
      .send({ message: 'Plus de crédit ?' })
      .expect(503);
    expect(body.code).toBe('ASSISTANT_CREDIT');
  });

  it('journals the question, never its text', async () => {
    // Entries are written after the response: wait for them before reading.
    const { ActivityService } = (await import(
      new URL('../../clinic-api/src/activity/activity.service.ts', import.meta.url).href
    )) as { ActivityService: new (...args: never[]) => { settled(): Promise<void> } };
    await clinic.get(ActivityService).settled();
    const { body } = await cab(owner).get('/activity').expect(200);
    const entries = body.data as { action: string; detail: string | null }[];
    const asked = entries.filter((e) => e.action === 'assistant.question');
    expect(asked.length).toBeGreaterThan(0);
    for (const e of asked) {
      expect(e.detail).toMatch(/^\d+ caractères$/);
    }
  });
});
