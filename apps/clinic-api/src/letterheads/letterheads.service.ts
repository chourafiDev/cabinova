import { Injectable } from '@nestjs/common';
import type { Pool } from '@neondatabase/serverless';
import { richOrNull } from '../common/rich-text.js';
import type { LetterheadDto, LetterheadSideDto } from './dto.js';

/** The watermark's opacity (%) before the doctor could choose it. */
const WATERMARK_OPACITY = 7;

const side = (s: LetterheadSideDto) => ({
  name: s.name,
  lines: s.lines,
  body: richOrNull(s.body) ?? '',
});

const escapeHtml = (s: string) => s.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;');

/** Saved as lines of text before it became rich text. */
const footerOf = (footer: string | string[] | undefined) =>
  Array.isArray(footer) ? footer.map((l) => `<p>${escapeHtml(l)}</p>`).join('') : (footer ?? '');

/** The letterhead a printed document carries: its doctor's, or null (the plain header). */
export async function letterheadOf(db: Pool, practitionerId: string | null) {
  if (!practitionerId) return null;
  let content: LetterheadDto | undefined;
  try {
    const { rows } = await db.query<{ content: LetterheadDto }>(
      `select content from letterheads where practitioner_id = $1`,
      [practitionerId],
    );
    content = rows[0]?.content;
  } catch (error) {
    // This clinic's database is not migrated yet (0060): print with the plain header.
    if ((error as { code?: string }).code === '42P01') return null;
    throw error;
  }
  if (!content) return null;
  // One saved before the rich-text field existed has none.
  return {
    color: content.color,
    watermark: content.watermark,
    watermarkOpacity: content.watermarkOpacity ?? WATERMARK_OPACITY,
    logo: content.logo,
    fr: side(content.fr),
    ar: side(content.ar),
    footer: footerOf(content.footer),
  };
}

/** Each doctor's letterhead (Paramètres › Papier à en-tête). */
@Injectable()
export class LetterheadsService {
  get(db: Pool, practitionerId: string) {
    return letterheadOf(db, practitionerId);
  }

  async save(db: Pool, practitionerId: string, dto: LetterheadDto) {
    const content = {
      color: dto.color,
      watermark: dto.watermark,
      watermarkOpacity: dto.watermarkOpacity ?? WATERMARK_OPACITY,
      logo: dto.logo ?? null,
      fr: side(dto.fr),
      ar: side(dto.ar),
      footer: richOrNull(dto.footer) ?? '',
    };
    await db.query(
      `insert into letterheads (practitioner_id, content) values ($1, $2)
       on conflict (practitioner_id) do update set content = excluded.content, updated_at = now()`,
      [practitionerId, JSON.stringify(content)],
    );
    return content;
  }

  async remove(db: Pool, practitionerId: string) {
    await db.query(`delete from letterheads where practitioner_id = $1`, [
      practitionerId,
    ]);
  }
}
