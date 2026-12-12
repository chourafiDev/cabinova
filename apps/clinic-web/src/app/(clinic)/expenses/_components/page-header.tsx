import type { AppIcon } from "@/components/icons";

/** The Charges pages' title line: icon tile, title, what the page is for. */
export function PageHeader({ icon: Icon, title, subtitle, action }: { icon: AppIcon; title: string; subtitle: string; action?: React.ReactNode }) {
	return (
		<header className="flex flex-wrap items-center justify-between gap-3">
			<div className="flex items-center gap-3">
				<span className="bg-primary/10 text-primary flex size-9 items-center justify-center rounded-lg">
					<Icon className="size-4" />
				</span>
				<div>
					<h1 className="text-lg font-semibold leading-tight">{title}</h1>
					<p className="text-muted-foreground text-sm">{subtitle}</p>
				</div>
			</div>
			{action}
		</header>
	);
}
