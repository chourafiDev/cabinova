// Shared bits of the auth forms (usable from server and client components).
import type { AppIcon } from "@/components/icons";

/** Label with the "*" of required fields. */
export function AuthLabel({ htmlFor, children }: { htmlFor: string; children: React.ReactNode }) {
	return (
		<label htmlFor={htmlFor} className="text-sm font-medium">
			{children}
			<span className="text-destructive">*</span>
		</label>
	);
}

/** An icon at the start of a field; give the input `ps-11`. */
export function AuthIconField({ icon: Icon, children }: { icon: AppIcon; children: React.ReactNode }) {
	return (
		<div className="relative">
			<Icon className="text-muted-foreground pointer-events-none absolute start-4 top-1/2 z-10 size-[18px] -translate-y-1/2" />
			{children}
		</div>
	);
}

/** Big plum submit button of the auth forms. */
export const authButtonClass =
	"h-12 w-full rounded-xl bg-primary text-primary-foreground hover:bg-primary/90 text-sm font-medium";
export const authInputClass = "h-12 rounded-xl px-5";
