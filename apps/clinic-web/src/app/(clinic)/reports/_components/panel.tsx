import { Panel as AppPanel } from "@/components/panel";

/** A block of Statistiques: the app's two-layer panel (title, grey line, control). */
export function Panel(props: {
	title: string;
	description?: React.ReactNode;
	action?: React.ReactNode;
	className?: string;
	children: React.ReactNode;
}) {
	return <AppPanel {...props} />;
}

/** Kept for the dashboard's ChartCard. */
export const Frame = AppPanel;
