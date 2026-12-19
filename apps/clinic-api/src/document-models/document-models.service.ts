import type { Pool } from '@neondatabase/serverless';
import {
  BadRequestException,
  ConflictException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import { richOrNull } from '../common/rich-text.js';
import type {
  DocumentModelDto,
  DocumentModelKind,
} from './dto.js';

const MODEL = `id, kind, name, body, items, notes, updated_at as "updatedAt"`;

/**
 * Each doctor's own models of lettres, comptes rendus and ordonnances
 * (Paramètres › Mes modèles); only they see and change them.
 */
@Injectable()
export class DocumentModelsService {
  async list(db: Pool, userId: string, kind?: DocumentModelKind) {
    const { rows } = await db.query(
      `select ${MODEL} from document_models
        where practitioner_id = $1 and ($2::document_model_kind is null or kind = $2)
        order by kind, lower(name)`,
      [userId, kind ?? null],
    );
    return rows;
  }

  async create(db: Pool, userId: string, kind: DocumentModelKind, dto: DocumentModelDto) {
    const v = values(kind, dto);
    return uniqueName(() =>
      db
        .query(
          `insert into document_models (practitioner_id, kind, name, body, items, notes)
           values ($1, $2, $3, $4, $5, $6) returning ${MODEL}`,
          [userId, kind, dto.name, v.body, JSON.stringify(v.items), v.notes],
        )
        .then((r) => r.rows[0]),
    );
  }

  async update(db: Pool, userId: string, id: string, dto: DocumentModelDto) {
    const kind = await db.query<{ kind: DocumentModelKind }>(
      `select kind from document_models where id = $1 and practitioner_id = $2`,
      [id, userId],
    );
    if (!kind.rows[0]) throw notFound();
    const v = values(kind.rows[0].kind, dto);
    const { rows } = await uniqueName(() =>
      db.query(
        `update document_models set name = $3, body = $4, items = $5, notes = $6, updated_at = now()
          where id = $1 and practitioner_id = $2 returning ${MODEL}`,
        [id, userId, dto.name, v.body, JSON.stringify(v.items), v.notes],
      ),
    );
    if (!rows[0]) throw notFound();
    return rows[0];
  }

  async remove(db: Pool, userId: string, id: string) {
    const { rowCount } = await db.query(
      `delete from document_models where id = $1 and practitioner_id = $2`,
      [id, userId],
    );
    if (!rowCount) throw notFound();
  }
}

/** What a model of this kind keeps: a text, or ordonnance lines and advice. */
function values(kind: DocumentModelKind, dto: DocumentModelDto) {
  if (kind === 'prescription') {
    const items = (dto.items ?? []).map((i) => ({
      medication: i.medication,
      posology: i.posology ?? null,
      duration: i.duration ?? null,
      ammpsId: i.ammpsId ?? null,
      customMedicationId: i.customMedicationId ?? null,
    }));
    if (!items.length) {
      throw new BadRequestException({
        code: 'DOCUMENT_MODEL_EMPTY',
        message: 'Ajoutez au moins un médicament.',
      });
    }
    return { body: null, items, notes: dto.notes ?? null };
  }
  const body = richOrNull(dto.body);
  if (!body) {
    throw new BadRequestException({
      code: 'DOCUMENT_MODEL_EMPTY',
      message: 'Écrivez le texte du modèle.',
    });
  }
  return { body, items: [], notes: null };
}

const notFound = () =>
  new NotFoundException({
    code: 'DOCUMENT_MODEL_NOT_FOUND',
    message: 'Modèle introuvable.',
  });

/** A doctor's models of one kind can't share a name (case-insensitive). */
async function uniqueName<T>(fn: () => Promise<T>) {
  try {
    return await fn();
  } catch (err) {
    if ((err as { code?: string }).code === '23505') {
      throw new ConflictException({
        code: 'DOCUMENT_MODEL_NAME_TAKEN',
        message: 'Un modèle porte déjà ce nom.',
      });
    }
    throw err;
  }
}
