// The doctor's letterhead on printed documents (Paramètres › Papier à en-tête).
// No hooks: drawn the same by the print pages (server) and the editor's preview.
import type { CSSProperties } from "react";
import { type Letterhead, type LetterheadSide, WATERMARK_OPACITY } from "@/lib/letterhead";
import { hasText, RICH_HEADINGS } from "@/lib/rich-text";
import { cn } from "@/lib/utils";

/**
 * Put on the paper: the accent colour for every piece below, and Arabic
 * glyphs in the app's Arabic font (the Latin text keeps its own).
 */
export const letterheadStyle = (l: Letterhead) =>
	({ "--lh": l.color, fontFamily: "var(--font-sans), var(--font-arabic), sans-serif" }) as CSSProperties;

function Rule() {
	return <span className="my-[0.5em] block h-[0.22em] w-[9em] rounded-full bg-[var(--lh)]" />;
}

/** The rich text under a side: its own colours kept, bullets and numbers in the accent colour. */
const BODY =
	`${RICH_HEADINGS} text-[0.95em] leading-snug [&_p]:mb-[0.25em] [&_p:empty]:min-h-[1.2em] [&_ul]:list-disc [&_ul]:ps-[1.3em] [&_ol]:list-decimal [&_ol]:ps-[1.3em] [&_li]:mb-[0.1em] [&_li::marker]:text-[var(--lh)] [&_li::marker]:font-bold`;

function Side({ side, arabic }: { side: LetterheadSide; arabic?: boolean }) {
	return (
		<div dir={arabic ? "rtl" : "ltr"} className={cn("grid content-start text-start", arabic && "text-[1.06em]")}>
			{side.name && <p className="text-[1.75em] leading-tight font-bold text-[var(--lh)]">{side.name}</p>}
			{side.lines.length > 0 && (
				<>
					<Rule />
					{side.lines.map((line, i) => (
						<p key={i} className="text-[1.05em] leading-snug">
							{line}
						</p>
					))}
				</>
			)}
			{hasText(side.body) && (
				<>
					<Rule />
					<div className={BODY} dangerouslySetInnerHTML={{ __html: side.body }} />
				</>
			)}
		</div>
	);
}

/** French side, logo, Arabic side. */
export function LetterheadHeader({ letterhead: l }: { letterhead: Letterhead }) {
	return (
		<header className="grid grid-cols-[1fr_auto_1fr] items-start gap-[1.2em]">
			<Side side={l.fr} />
			{l.logo ? (
				// eslint-disable-next-line @next/next/no-img-element -- a data URL, nothing to optimize
				<img src={l.logo} alt="" className="h-[9em] w-auto max-w-[11em] object-contain" />
			) : (
				<span />
			)}
			<Side side={l.ar} arabic />
		</header>
	);
}

/** The band's text: centred, white; the doctor's bold, lists and alignment kept. */
const FOOTER = `${RICH_HEADINGS} text-[1.05em] leading-snug font-medium [&_p]:mb-[0.1em] [&_p:empty]:min-h-[1.2em] [&_ul]:list-disc [&_ul]:ps-[1.3em] [&_ol]:list-decimal [&_ol]:ps-[1.3em]`;

/** The logo, faint and large, behind the text. Give the paper `relative isolate`. */
export function LetterheadWatermark({ letterhead: l }: { letterhead: Letterhead | null }) {
	if (!l?.watermark || !l.logo) return null;
	return (
		<div aria-hidden className="pointer-events-none absolute inset-0 -z-10 flex items-center justify-center pt-[18%]">
			{/* eslint-disable-next-line @next/next/no-img-element -- a data URL, nothing to optimize */}
			<img
				src={l.logo}
				alt=""
				className="w-[78%] object-contain grayscale-[30%]"
				style={{ opacity: (l.watermarkOpacity ?? WATERMARK_OPACITY.default) / 100 }}
			/>
		</div>
	);
}

/**
 * The coloured band at the foot of the page, edge to edge: `pad` is the
 * paper's padding, given back as negative margins.
 */
export function LetterheadFooter({ letterhead: l, pad, className }: { letterhead: Letterhead; pad: string; className?: string }) {
	// Always there, as on the paper: the doctor only changes what it says.
	return (
		<footer
			className={cn("grid min-h-[4.2em] content-center gap-[0.2em] bg-[var(--lh)] py-[0.9em] text-center text-white", className)}
			style={{ marginInline: `-${pad}`, marginBottom: `-${pad}`, paddingInline: pad }}
		>
			{hasText(l.footer) && <div dir="auto" className={FOOTER} dangerouslySetInnerHTML={{ __html: l.footer }} />}
		</footer>
	);
}
