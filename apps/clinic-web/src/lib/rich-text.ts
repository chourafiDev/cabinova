/** Plain text as editor HTML: escaped, one paragraph per line. */
export function textToHtml(text: string) {
	const escaped = text.replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;");
	return escaped
		.split("\n")
		.map((line) => `<p>${line}</p>`)
		.join("");
}

/** Whether editor HTML holds any text ("<p></p>" doesn't). */
export const hasText = (html: string | null | undefined) =>
	!!html && html.replace(/<[^>]*>/g, "").replace(/&nbsp;/g, " ").trim() !== "";

/** Titles 1 to 6 (the editor's « Titre »), sized in em: they follow the page's text size. */
export const RICH_HEADINGS =
	"[&_h1]:mb-[0.4em] [&_h1]:text-[1.75em] [&_h1]:leading-tight [&_h1]:font-bold [&_h2]:mb-[0.4em] [&_h2]:text-[1.5em] [&_h2]:leading-tight [&_h2]:font-bold [&_h3]:mb-[0.4em] [&_h3]:text-[1.3em] [&_h3]:leading-snug [&_h3]:font-semibold [&_h4]:mb-[0.4em] [&_h4]:text-[1.15em] [&_h4]:font-semibold [&_h5]:mb-[0.4em] [&_h5]:text-[1em] [&_h5]:font-semibold [&_h6]:mb-[0.4em] [&_h6]:text-[0.85em] [&_h6]:font-semibold [&_h6]:tracking-wide [&_h6]:uppercase";

/** How saved rich text reads outside the editor (history): paragraphs, lists, alignment kept. */
export const RICH_TEXT = `${RICH_HEADINGS} [&_li]:mb-0.5 [&_ol]:list-decimal [&_ol]:ps-5 [&_p]:mb-1.5 [&_p:empty]:min-h-[1.25em] [&_p:last-child]:mb-0 [&_ul]:list-disc [&_ul]:ps-5`;

/** Editor HTML as plain text, one line per paragraph or list item (saved phrases). */
export function htmlToText(html: string) {
	return html
		.replace(/<br\s*\/?>/gi, "\n")
		.replace(/<\/(p|li)>/gi, "\n")
		.replace(/<[^>]*>/g, "")
		.replace(/&nbsp;/g, " ")
		.replace(/&lt;/g, "<")
		.replace(/&gt;/g, ">")
		.replace(/&quot;/g, '"')
		.replace(/&#39;/g, "'")
		.replace(/&amp;/g, "&")
		.replace(/\n{3,}/g, "\n\n")
		.trim();
}
