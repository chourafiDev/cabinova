import { redirect } from "next/navigation";
import { pageTitle } from "@/i18n/titles";
import { getClinicState } from "@/lib/session";
import { NotificationsView } from "./_components/notifications-view";

export const generateMetadata = () => pageTitle("notifications");

/** Notifications: everything the bell kept (90 days), filtered. */
export default async function NotificationsPage() {
	const state = await getClinicState();
	if (state.status !== "signed-in") redirect("/login");
	return <NotificationsView />;
}
