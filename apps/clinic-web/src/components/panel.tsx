/**
 * The app's titled card, in two layers (as in the school project): a soft grey
 * frame with a small header (title, a grey line, controls at the end) and a
 * white sheet inside holding the content. Charts use <Panel>; titled tables
 * use the class names directly (frame › header, then the sheet).
 */
import { cn } from "@/lib/utils";

export const FRAME = "flex min-w-0 flex-col rounded-xl border bg-[color-mix(in_oklab,var(--muted)_50%,var(--card))] p-1";
export const FRAME_HEADER = "flex min-h-9 flex-wrap items-center justify-between gap-x-3 gap-y-1 px-2.5 py-1.5";
export const SHEET = "bg-card min-h-0 flex-1 overflow-hidden rounded-lg border shadow-[0_1px_2px_rgb(0_0_0/0.03)]";

export function Panel({
	title,
	description,
	action,
	padded = true,
	className,
	children,
}: {
	title: React.ReactNode;
	description?: React.ReactNode;
	action?: React.ReactNode;
	/** Free content (a chart, bars): padding inside the sheet; false for a table. */
	padded?: boolean;
	className?: string;
	children: React.ReactNode;
}) {
	return (
		<section className={cn(FRAME, className)}>
			<header className={FRAME_HEADER}>
				<div className="grid min-w-0 flex-1 leading-tight">
					<h2 className="truncate text-sm font-medium">{title}</h2>
					{description && <div className="text-muted-foreground mt-0.5 text-xs leading-snug">{description}</div>}
				</div>
				{action && <div className="ms-auto flex shrink-0 flex-wrap items-center gap-2">{action}</div>}
			</header>
			<div className={cn(SHEET, padded && "p-4")}>{children}</div>
		</section>
	);
}
