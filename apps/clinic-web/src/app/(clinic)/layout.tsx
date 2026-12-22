import { cookies } from "next/headers";
import { redirect } from "next/navigation";
import { Suspense } from "react";
import { CabinetUnavailable } from "@/components/cabinet-unavailable";
import { CurrentUserProvider } from "@/components/current-user";
import { KeyboardShortcuts } from "@/components/keyboard-shortcuts";
import { LiveMeetingStrip } from "@/components/meetings/live-meeting-strip";
import { QuickBooking } from "@/components/quick-booking";
import { DossierLoadingHost } from "@/components/dossier-loading";
import { SidebarInset, SidebarProvider } from "@/components/ui/sidebar";
import { billingNotice } from "@/lib/billing-notice";
import { can } from "@/lib/permissions";
import { getClinicState } from "@/lib/session";
import { DEFAULT_OPENING_HOURS } from "@/lib/settings";
import { AppSidebar } from "./_components/app-sidebar";
import { BillingBanner } from "./_components/billing/billing-banner";
import { DueExpensesAlert } from "./_components/due-expenses-alert";
import { Dock } from "./_components/dock";
import { apiGet } from "@/lib/server-api";
import type { DueExpense } from "@/lib/expenses";
import { allNavItems } from "./_components/nav";
import { SiteFooter } from "./_components/site-footer";
import { SiteHeader } from "./_components/site-header";
import { StaffAlerts } from "./_components/staff-alerts";
import { ProductTour } from "./_components/tour/product-tour";
import { PatientSheet } from "./patients/_components/patient-sheet";

/** The cabinet comes from the subdomain (clinic-api); every page needs a session. */
export default async function ClinicLayout({ children }: LayoutProps<"/">) {
	const state = await getClinicState();
	if (state.status === "unavailable")
		return <CabinetUnavailable reason={state.reason} />;
	if (state.status === "signed-out") redirect("/login");
	const { session } = state;
	if (session.user.twoFactorSetupRequired) redirect("/securite");
	const cookieStore = await cookies();
	// Remember whether the sidebar was collapsed (cookie set by the sidebar).
	const defaultOpen = cookieStore.get("sidebar_state")?.value !== "false";
	// Stays up for the whole trial (and while an invoice is unpaid): no close button.
	const notice = billingNotice(session, new Date());
	// Recurring charges due and not recorded: for whoever manages the charges.
	const dues = can(session.user, "expenses")
		? await apiGet<DueExpense[]>("/recurring-expenses/dues").catch(() => [])
		: [];

	return (
		<CurrentUserProvider
			user={{
				id: session.user.id,
				name: session.user.name,
				role: session.user.role,
				permissions: session.user.permissions,
			}}
		>
			{/* Over the whole app, sidebar included; --top-bar moves both below it. */}
			<DueExpensesAlert dues={dues} />
			<SidebarProvider
				defaultOpen={defaultOpen}
				style={{ "--top-bar": dues.length > 0 ? "1.75rem" : "0px" } as React.CSSProperties}
				className="pt-[var(--top-bar)]"
			>
				<AppSidebar
					cabinet={session.cabinet}
					spaces={session.spaces}
					subscription={session.subscription}
				/>
				{/* The top bar on the sidebar's colour, the page below in a panel
            with a rounded corner: fixed frame on desktop, the page scrolls inside. */}
				<div className="flex min-w-0 flex-1 flex-col md:h-[calc(100svh-var(--top-bar))]">
					<SiteHeader user={session.user} spaces={session.spaces} />
					<SidebarInset className="min-w-0 flex-1 md:overflow-y-auto md:rounded-ss-[1rem]">
						<LiveMeetingStrip />
						{notice && <BillingBanner notice={notice} />}
						<div className="flex min-w-0 flex-1 flex-col p-4">{children}</div>
						<SiteFooter />
						<Dock spaces={session.spaces} assistant={session.features?.assistant ?? false} />
						<StaffAlerts />
						{/* A patient's file opens over any page (?patient=…), not only the Patients list. */}
						<Suspense>
							<PatientSheet medical={can(session.user, "medical")} />
						</Suspense>
						{/* A patient calls: booked over any page (top bar, R, ⌘K). */}
						<QuickBooking
							openingHours={
								session.spaces?.current.openingHours ?? DEFAULT_OPENING_HOURS
							}
						/>
						<DossierLoadingHost />
						<KeyboardShortcuts
							book={can(session.user, "agenda")}
							navigation={allNavItems
								.filter((i) => i.shortcut)
								.map((i) => ({ key: i.shortcut!, name: i.key, href: i.href }))}
						/>
						{/* useSearchParams (replay link): client-only. */}
						<Suspense fallback={null}>
							<ProductTour
								autoStart={!session.onboarding.tourCompleted}
								firstName={session.user.name}
							/>
						</Suspense>
					</SidebarInset>
				</div>
			</SidebarProvider>
		</CurrentUserProvider>
	);
}
