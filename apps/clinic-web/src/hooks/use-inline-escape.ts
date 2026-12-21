import { type RefObject, useEffect, useRef } from "react";

/**
 * Escape in an inline field closes that field, not the sheet or dialog around
 * it. Radix listens on the document while the event goes down, before the
 * field's own onKeyDown: this listens one step earlier, on the window.
 */
export function useInlineEscape(field: RefObject<HTMLElement | null>, onEscape: () => void) {
	const latest = useRef(onEscape);
	useEffect(() => {
		latest.current = onEscape;
	});
	useEffect(() => {
		const listen = (e: KeyboardEvent) => {
			if (e.key !== "Escape" || !field.current || e.target !== field.current) return;
			e.preventDefault();
			e.stopPropagation();
			latest.current();
		};
		window.addEventListener("keydown", listen, true);
		return () => window.removeEventListener("keydown", listen, true);
	}, [field]);
}
