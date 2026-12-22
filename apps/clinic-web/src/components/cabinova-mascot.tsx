import { FuzzyMascot, type FuzzyMascotProps } from "@/components/ui/fuzzy-mascot";

/** The palette's warning yellow (--warning): SVG fills can't read CSS variables. */
const WARNING = "#FFC857";
/** A warm orange for the shadow side, so the yellow deepens instead of turning brown. */
const SHADE = "#E8890C";

/**
 * Cabinova's mascot: the rounded square in warning yellow with smooth shading (no
 * fur), wearing a surgical mask. Decorative unless given a label.
 */
export function CabinovaMascot(props: Omit<FuzzyMascotProps, "shape" | "color" | "mask" | "shading" | "shadeColor">) {
	return <FuzzyMascot shape="square" color={WARNING} shading="smooth" shadeColor={SHADE} shadeOpacity={0.45} mask label="" {...props} />;
}
