import { notFound } from "next/navigation";
import { settingsTitle } from "@/i18n/titles";
import type { Act } from "@/lib/payments";
import { apiGet } from "@/lib/server-api";
import { getClinicState } from "@/lib/session";
import { ActsManager } from "./_components/acts-manager";
import { can } from "@/lib/permissions";

export const generateMetadata = () => settingsTitle("tarifs");

/** The responsible doctor's price list, offered when checking out a visit. */
export default async function TarifsSettingsPage() {
	const state = await getClinicState();
	if (state.status !== "signed-in" || !can(state.session.user, "tarifs")) notFound();
	const acts = await apiGet<Act[]>("/acts?archived=true");
	return <ActsManager acts={acts} />;
}
