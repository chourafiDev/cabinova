import { Frame } from "../../reports/_components/panel";

/**
 * Dashboard chart card, in the app's two-layer frame: the title (and controls:
 * legend, range switch) in the grey header; the headline figure and the chart
 * on the white sheet.
 */
export function ChartCard({
	title,
	headline,
	action,
	className,
	children,
}: {
	/** Kept for callers; the frame no longer shows an eyebrow. */
	eyebrow?: string;
	title: string;
	/** A key figure, at the top of the sheet, e.g. "+3 nouveaux". */
	headline?: React.ReactNode;
	action?: React.ReactNode;
	className?: string;
	children: React.ReactNode;
}) {
	return (
		<Frame title={title} action={action} className={className}>
			{headline && <div className="mb-4">{headline}</div>}
			{children}
		</Frame>
	);
}
