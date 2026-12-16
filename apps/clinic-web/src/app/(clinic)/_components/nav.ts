import {
	type AppIcon,
	IconCalculator,
	IconCalendar,
	IconCalendarClock,
	IconChart,
	IconChat,
	IconClock,
	IconDashboard,
	IconContact,
	IconIdCard,
	IconMoney,
	IconKanban,
	IconReceipt,
	IconReceiptText,
	IconSettings,
	IconTable,
	IconTag,
	IconUserCheck,
	IconUsers,
	IconVacation,
	IconVideo,
	IconWallet,
} from "@/components/icons";
import { can, type Permission, type Viewer } from "@/lib/permissions";

export type NavItem = {
	/** In messages/<locale>/nav.json, under items. */
	key: string;
	href: string;
	icon: AppIcon;
	/** "G" then this letter jumps here (keyboard shortcuts). */
	shortcut?: string;
	/** Only these roles see it (everyone when absent). */
	roles?: string[];
	/** Only members with this right see it (Équipe › Permissions). */
	permission?: Permission;
};

export const navGroups: { key: string; items: NavItem[] }[] = [
	{
		key: "main",
		items: [{ key: "dashboard", href: "/", icon: IconDashboard, shortcut: "d" }],
	},
	// The Agenda page's tabs, one click away each.
	{
		key: "agenda",
		items: [
			{
				key: "board",
				href: "/appointments?tab=board",
				icon: IconKanban,
				shortcut: "b",
			},
			{
				key: "waiting",
				href: "/appointments?tab=waiting",
				icon: IconClock,
				shortcut: "s",
			},
			{
				key: "seen",
				href: "/appointments?tab=seen",
				icon: IconUserCheck,
				shortcut: "v",
			},
			{
				key: "dayList",
				href: "/appointments?tab=day",
				icon: IconTable,
				shortcut: "j",
			},
			{
				key: "calendar",
				href: "/appointments?tab=agenda",
				icon: IconCalendar,
				shortcut: "a",
			},
		],
	},
	{
		key: "cabinet",
		items: [
			{ key: "absences", href: "/absences", icon: IconVacation, shortcut: "c" },
			{ key: "patients", href: "/patients", icon: IconUsers, shortcut: "p" },
			{ key: "meetings", href: "/meetings", icon: IconVideo, shortcut: "m" },
			{ key: "messages", href: "/messages", icon: IconChat, shortcut: "t" },
		],
	},
	{
		key: "management",
		items: [
			{ key: "payments", href: "/payments", icon: IconWallet, shortcut: "e" },
			{ key: "accounting", href: "/accounting", icon: IconCalculator, permission: "cashReports" },
			{
				key: "reports",
				href: "/reports",
				icon: IconChart,
				permission: "reports",
			},
		],
	},
	// Charges du cabinet: the list (with the months to record), recurring ones, types.
	{
		key: "expenses",
		items: [
			{ key: "expenses", href: "/expenses", icon: IconReceipt, permission: "expenses" },
			{ key: "recurringExpenses", href: "/expenses/recurring", icon: IconCalendarClock, permission: "expenses" },
			{ key: "expenseTypes", href: "/expenses/types", icon: IconTag, permission: "expenses" },
		],
	},
	// Ressources humaines: the staff's HR files, the monthly payroll, one's own payslips.
	{
		key: "hr",
		items: [
			{ key: "employees", href: "/employees", icon: IconContact, permission: "employees" },
			{ key: "payroll", href: "/payroll", icon: IconMoney, permission: "payroll" },
			{ key: "myPayslips", href: "/my-payslips", icon: IconReceiptText },
		],
	},
	{
		key: "administration",
		items: [
			{ key: "staff", href: "/staff", icon: IconIdCard, permission: "team" },
			{ key: "settings", href: "/settings", icon: IconSettings },
		],
	},
];

export const allNavItems = navGroups.flatMap((g) => g.items);

/** What this person sees in the sidebar and the command palette. */
export const visibleNavItems = (items: NavItem[], user: Viewer) =>
	items.filter((i) => (!i.roles || i.roles.includes(user.role)) && (!i.permission || can(user, i.permission)));

/**
 * The Agenda page's open tab, as the page decides it: the one in the URL,
 * else the agenda when a link targets it (a date, a view, a booking), else
 * the waiting room.
 */
const agendaTab = (search: URLSearchParams) =>
	search.get("tab") ??
	(search.has("view") || search.has("date") || search.has("book")
		? "agenda"
		: "waiting");

/** The nav item matching the current page (longest path wins; the Agenda's by its tab). */
export function findNavItem(
	pathname: string,
	search: URLSearchParams = new URLSearchParams(),
) {
	return allNavItems
		.filter((i) => {
			const [path, query] = i.href.split("?");
			if (query)
				return (
					pathname === path &&
					new URLSearchParams(query).get("tab") === agendaTab(search)
				);
			return path === "/"
				? pathname === "/"
				: pathname === path || pathname.startsWith(`${path}/`);
		})
		.sort((a, b) => b.href.length - a.href.length)[0];
}
