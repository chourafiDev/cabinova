/**
 * Settings: the same entrance between its sections (the clinic template stays mounted inside Paramètres): the new page fades
 * in and rises a few pixels (sidebar and top bar stay put). See .page-enter.
 */
export default function SettingsTemplate({ children }: { children: React.ReactNode }) {
	return <div className="page-enter flex min-w-0 flex-1 flex-col gap-4">{children}</div>;
}
