import { FRAME, FRAME_HEADER, SHEET } from "@/components/panel";
import { cn } from "@/lib/utils";

/**
 * A list straight on the card's white sheet, rows edge to edge (no box in the
 * box); rows use `px-5` to line up with the sheet's padding.
 */
export const SHEET_LIST =
	"-mx-5 divide-y first:-mt-5 last:-mb-5 [&:not(:first-child)]:border-t [&:not(:last-child)]:border-b";

/**
 * One block of a settings page, in the app's two-layer card: the title, its
 * explanation and an action in the grey frame; the content and an optional
 * footer (hint on the left, the action on the right) on the white sheet.
 */
export function SettingsCard({
	id,
	title,
	description,
	action,
	footer,
	className,
	children,
}: {
	/** Anchor for links to this block (e.g. "#holidays"). */
	id?: string;
	title: React.ReactNode;
	description?: React.ReactNode;
	/** Beside the title (e.g. "Nouvel espace"). */
	action?: React.ReactNode;
	footer?: React.ReactNode;
	className?: string;
	children?: React.ReactNode;
}) {
	return (
		<section id={id} className={cn(FRAME, "scroll-mt-20", className)}>
			<header className={cn(FRAME_HEADER, "items-start py-2")}>
				<div className="grid min-w-0 flex-1 gap-0.5">
					<h2 className="text-sm leading-tight font-medium">{title}</h2>
					{description && <p className="text-muted-foreground text-xs leading-snug">{description}</p>}
				</div>
				{action && <div className="flex shrink-0 flex-wrap items-center gap-2">{action}</div>}
			</header>
			{(children || footer) && (
				<div className={SHEET}>
					{children && <div className="p-5">{children}</div>}
					{footer && (
						<div className={cn("bg-muted/30 flex flex-wrap items-center justify-between gap-3 px-5 py-3", children && "border-t")}>
							{footer}
						</div>
					)}
				</div>
			)}
		</section>
	);
}
