/**
 * Remounted on every navigation between the clinic pages: the new page fades
 * in and rises a few pixels (sidebar and top bar stay put). See .page-enter.
 */
export default function ClinicTemplate({ children }: { children: React.ReactNode }) {
	return <div className="page-enter flex min-w-0 flex-1 flex-col">{children}</div>;
}
