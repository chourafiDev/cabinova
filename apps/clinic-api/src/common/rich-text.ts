import sanitizeHtml from 'sanitize-html';

/** Alignment, on any block. */
const ALIGN = { 'text-align': [/^(left|right|center|justify)$/] };

/** The editor's fonts (clinic-web rich-text-editor FONTS), quoted or not, with their fallback. */
export const FONT_FAMILY =
  /^["']?(Arial|Georgia|Verdana|Tahoma|Times New Roman|Courier New|Comic Sans MS)["']?(,\s*(sans-serif|serif|monospace|cursive))?$/;

/**
 * What a rich-text field may hold (certificates, consultation notes,
 * antécédents): the editor's formatting, nothing else, so no scripts,
 * links or images get through.
 */
export function cleanBody(html: string) {
  return sanitizeHtml(html, {
    allowedTags: [
      'p', 'br', 'strong', 'b', 'em', 'i', 'u', 's', 'ul', 'ol', 'li',
      'h1', 'h2', 'h3', 'h4', 'h5', 'h6', 'span',
    ],
    // ol start: an ordonnance numbers each medication in its own list (1., 2., …).
    // span: the editor's colour and font, nothing else.
    allowedAttributes: {
      p: ['style'], li: ['style'], ol: ['start'],
      h1: ['style'], h2: ['style'], h3: ['style'], h4: ['style'], h5: ['style'], h6: ['style'],
      span: ['style'],
    },
    allowedStyles: {
      p: ALIGN, li: ALIGN,
      h1: ALIGN, h2: ALIGN, h3: ALIGN, h4: ALIGN, h5: ALIGN, h6: ALIGN,
      span: {
        color: [/^#[0-9a-f]{3}([0-9a-f]{3})?$/i, /^rgb\(\s*\d{1,3}\s*,\s*\d{1,3}\s*,\s*\d{1,3}\s*\)$/],
        'font-family': [FONT_FAMILY],
      },
    },
  }).trim();
}

/** Cleaned HTML, or null when no text is left (an empty editor gives "<p></p>"). */
export function richOrNull(html: string | null | undefined) {
  if (!html) return null;
  const clean = cleanBody(html);
  const text = sanitizeHtml(clean, { allowedTags: [], allowedAttributes: {} });
  return text.trim() === '' ? null : clean;
}
