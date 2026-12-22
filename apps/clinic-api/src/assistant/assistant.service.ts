import { moroccoDay } from '@cabinova/morocco-time';
import type { Pool } from '@neondatabase/serverless';
import { Injectable, NotFoundException } from '@nestjs/common';
import type { ClinicUser } from '../auth/auth.types.js';
import { ROLE_LABELS } from '../auth/roles.js';
import type { ClinicTenant } from '../tenancy/tenancy.service.js';
import { type ChatMessage, DeepseekClient } from './deepseek.client.js';
import { pagesFor } from './pages.js';
import { AssistantTools, type ToolContext } from './tools.js';

/** Conversations are kept this long after their last message. */
const KEEP_DAYS = 30;
/** Past messages sent back with a new question. */
const HISTORY = 12;
/** Tool rounds before the model must answer. */
const MAX_ROUNDS = 5;

const KEPT = `now() - interval '${KEEP_DAYS} days'`;

/**
 * The assistant: a staff member asks, DeepSeek answers using read-only
 * tools over the app's services (within their rights and space) and the
 * list of pages they can open. It never changes data and never reads
 * medical content. Conversations are the person's own, kept 30 days.
 */
@Injectable()
export class AssistantService {
  constructor(
    private readonly deepseek: DeepseekClient,
    private readonly tools: AssistantTools,
  ) {}

  get configured() {
    return this.deepseek.enabled;
  }

  async conversations(db: Pool, user: ClinicUser) {
    await this.purge(db);
    const { rows } = await db.query(
      `select id, title, updated_at as "updatedAt" from assistant_conversations
        where user_id = $1 order by updated_at desc limit 50`,
      [user.id],
    );
    return rows;
  }

  async conversation(db: Pool, user: ClinicUser, id: string) {
    const { rows } = await db.query<{ id: string; title: string }>(
      `select id, title from assistant_conversations
        where id = $1 and user_id = $2 and updated_at >= ${KEPT}`,
      [id, user.id],
    );
    if (!rows[0]) throw this.notFound();
    const messages = await db.query<{ id: string; role: 'user' | 'assistant'; content: string; createdAt: Date }>(
      `select id, role, content, created_at as "createdAt" from assistant_messages
        where conversation_id = $1 order by created_at, role desc`,
      [id],
    );
    return { ...rows[0], messages: messages.rows };
  }

  async remove(db: Pool, user: ClinicUser, id: string) {
    const { rowCount } = await db.query(
      'delete from assistant_conversations where id = $1 and user_id = $2',
      [id, user.id],
    );
    if (!rowCount) throw this.notFound();
  }

  /** A question: the answer (after any tool calls), both kept in the conversation. */
  async ask(
    ctx: ToolContext,
    tenant: ClinicTenant,
    message: string,
    conversationId?: string,
  ) {
    const { db, user } = ctx;
    const past = conversationId ? await this.conversation(db, user, conversationId) : null;
    const history: ChatMessage[] = (past?.messages ?? [])
      .slice(-HISTORY)
      .map((m) => ({ role: m.role, content: m.content }));
    const messages: ChatMessage[] = [
      { role: 'system', content: this.system(ctx, tenant) },
      ...history,
      { role: 'user', content: message },
    ];
    const specs = this.tools.specsFor(user);

    let answer = '';
    for (let round = 0; round <= MAX_ROUNDS; round++) {
      // The last round offers no tool: the model has to answer with what it has.
      const choice = await this.deepseek.chat(messages, round < MAX_ROUNDS ? specs : []);
      const calls = choice.message.tool_calls ?? [];
      if (!calls.length) {
        answer = choice.message.content?.trim() ?? '';
        break;
      }
      messages.push({ role: 'assistant', content: choice.message.content ?? null, tool_calls: calls });
      for (const call of calls) {
        messages.push({
          role: 'tool',
          tool_call_id: call.id,
          content: await this.tools.run(ctx, call.function.name, call.function.arguments),
        });
      }
    }
    if (!answer) answer = 'Je n’ai pas pu formuler de réponse. Reformulez votre question, s’il vous plaît.';

    const id = past
      ? past.id
      : (
          await db.query<{ id: string }>(
            'insert into assistant_conversations (user_id, title) values ($1, $2) returning id',
            [user.id, message.replace(/\s+/g, ' ').slice(0, 80)],
          )
        ).rows[0].id;
    await db.query(
      `with touched as (update assistant_conversations set updated_at = now() where id = $1)
       insert into assistant_messages (conversation_id, role, content, created_at)
       values ($1, 'user', $2, now()), ($1, 'assistant', $3, now() + interval '1 millisecond')`,
      [id, message, answer],
    );
    return { conversationId: id, answer };
  }

  private system({ user, space }: ToolContext, tenant: ClinicTenant) {
    return `Tu es l’assistant intégré de Cabinova, le logiciel de gestion du cabinet médical « ${tenant.name} » (Maroc). Tu aides l’équipe à travailler plus facilement dans l’application.

Contexte :
- Utilisateur : ${user.name} (${ROLE_LABELS[user.role] ?? user.role}).
- Espace actuel : ${space.name}${space.city ? ` (${space.city})` : ''}.
- Aujourd’hui : ${moroccoDay()} (heure du Maroc). Les montants sont en dirhams (MAD).

Règles :
- Réponds dans la langue de la question (français, arabe ou darija), de façon courte et claire. Utilise des listes et du gras quand ça aide.
- Pour les chiffres et les personnes, appelle les outils : n’invente jamais un chiffre, un nom, une heure ou une date. Si un outil ne donne pas l’information, dis-le.
- Tu ne peux rien modifier (ni créer, ni encaisser, ni annuler, ni supprimer). Pour une action, explique où la faire et donne le lien de la page.
- Donne les liens en Markdown, uniquement vers les pages ci-dessous ou les « lien » renvoyés par les outils, tels quels.
- Tu n’as accès à aucune donnée médicale (consultations, ordonnances, bilans, antécédents, constantes) et tu ne donnes jamais d’avis médical, de diagnostic ni de traitement : renvoie vers le médecin.
- Ne demande ni ne répète jamais de mot de passe, de CIN ou de numéro de téléphone complet.
- Si la question sort du cadre du cabinet et de l’application, réponds brièvement que tu es là pour Cabinova.

Pages que cet utilisateur peut ouvrir :
${pagesFor(user)}`;
  }

  /** Conversations untouched for 30 days go (anyone's), whenever someone opens the list. */
  private purge(db: Pool) {
    return db.query(`delete from assistant_conversations where updated_at < ${KEPT}`);
  }

  private notFound() {
    return new NotFoundException({
      code: 'CONVERSATION_NOT_FOUND',
      message: 'Conversation introuvable.',
    });
  }
}
