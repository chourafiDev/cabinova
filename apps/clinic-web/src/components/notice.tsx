import type { ComponentType } from "react";
import { cn } from "@/lib/utils";

export type NoticeTone = "warning" | "danger" | "info" | "success";

/**
 * Solid alert colours from the palette: the yellow with ink text, the rest
 * deep enough for white text in both themes.
 */
export const NOTICE_TONES: Record<
	NoticeTone,
	{ box: string; tile: string; muted: string; badge: string; action: string }
> = {
	warning: {
		box: "bg-warning text-[var(--ink)]",
		tile: "bg-[var(--ink)]/10",
		muted: "text-[var(--ink)]/75",
		badge: "bg-[var(--ink)] text-warning",
		action: "bg-[var(--ink)] text-white hover:bg-[var(--ink)]/90",
	},
	danger: {
		box: "bg-[#b42318] text-white",
		tile: "bg-white/15",
		muted: "text-white/80",
		badge: "bg-white text-[#b42318]",
		action: "bg-white text-[#b42318] hover:bg-white/90",
	},
	info: {
		box: "bg-[#19647E] text-white",
		tile: "bg-white/15",
		muted: "text-white/80",
		badge: "bg-white text-[#19647E]",
		action: "bg-white text-[#19647E] hover:bg-white/90",
	},
	success: {
		box: "bg-[#1f7a5c] text-white",
		tile: "bg-white/15",
		muted: "text-white/80",
		badge: "bg-white text-[#1f7a5c]",
		action: "bg-white text-[#1f7a5c] hover:bg-white/90",
	},
};

/**
 * An alert as a solid card: the icon on a tile, a bold title, a softer line
 * (children), an optional pill (badge) and action. `sm` inside forms and
 * dialogs, `md` on pages and files.
 */
export function Notice({
	tone,
	icon: Icon,
	title,
	badge,
	action,
	size = "md",
	role = "status",
	className,
	children,
}: {
	tone: NoticeTone;
	icon?: ComponentType<{ className?: string }>;
	title?: React.ReactNode;
	badge?: React.ReactNode;
	action?: React.ReactNode;
	size?: "sm" | "md";
	role?: "status" | "alert" | "note";
	className?: string;
	children?: React.ReactNode;
}) {
	const t = NOTICE_TONES[tone];
	const sm = size === "sm";
	return (
		<div
			role={role}
			className={cn(
				"flex items-center p-2 ",
				sm ? "gap-2.5 rounded-xl text-sm" : "gap-3 rounded-xl text-sm",
				t.box,
				className,
			)}
		>
			{Icon && (
				<span
					className={cn(
						"flex shrink-0 items-center justify-center",
						sm ? "size-7 rounded-lg" : "size-9 rounded-lg",
						t.tile,
					)}
				>
					<Icon className={sm ? "size-3.5" : "size-4"} />
				</span>
			)}
			<div className={cn("grid min-w-0 flex-1 gap-1", Icon && (sm ? "pt-0.5" : "pt-1"))}>
				{(title || badge) && (
					<div className="flex items-start justify-between gap-3">
						{title && <p className={cn("min-w-0 font-semibold", !sm && "text-[15px]")}>{title}</p>}
						{badge && (
							<span className={cn("shrink-0 rounded-full px-2.5 py-0.5 text-xs font-semibold", t.badge)}>{badge}</span>
						)}
					</div>
				)}
				{children && <div className={cn("min-w-0", title ? t.muted : undefined, sm ? "text-xs" : "text-[13px]")}>{children}</div>}
			</div>
			{action && <div className="shrink-0 self-center">{action}</div>}
		</div>
	);
}

/** The notice's own button: solid on the card's colour. */
export function NoticeAction({
	tone,
	className,
	...props
}: React.ComponentProps<"button"> & { tone: NoticeTone }) {
	return (
		<button
			type="button"
			className={cn(
				"inline-flex h-8 items-center gap-1.5 rounded-lg px-3 text-xs font-semibold transition-colors disabled:opacity-60 [&_svg]:size-3.5",
				NOTICE_TONES[tone].action,
				className,
			)}
			{...props}
		/>
	);
}
