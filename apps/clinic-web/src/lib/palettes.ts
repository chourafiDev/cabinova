/**
 * The app's colour themes (on top of light / dark). Thème 1 is the default
 * palette of globals.css; any other is a `data-palette` on <html> with its
 * own block in globals.css. Chosen per browser, kept in a cookie so the
 * page is rendered in it from the start.
 */
export const PALETTES = [
	// swatch: the brand and the sidebar frame, for the picker.
	{ id: "plum", swatch: ["#613F75", "#24122e"] },
	{ id: "teal", swatch: ["#0E9594", "#0a2e2e"] },
] as const;

export type Palette = (typeof PALETTES)[number]["id"];

export const DEFAULT_PALETTE: Palette = "plum";
export const PALETTE_COOKIE = "cabinova-palette";

export const isPalette = (value: unknown): value is Palette => PALETTES.some((p) => p.id === value);

/** Applies a theme at once and remembers it for a year. */
export function applyPalette(palette: Palette) {
	const root = document.documentElement;
	if (palette === DEFAULT_PALETTE) delete root.dataset.palette;
	else root.dataset.palette = palette;
	document.cookie = `${PALETTE_COOKIE}=${palette}; path=/; max-age=31536000; samesite=lax`;
}
