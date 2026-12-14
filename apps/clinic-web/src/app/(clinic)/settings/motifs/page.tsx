import { notFound } from "next/navigation";
import { settingsTitle } from "@/i18n/titles";
import type { ManagedMotif } from "@/lib/appointments";
import { apiGet } from "@/lib/server-api";
import { getClinicState } from "@/lib/session";
import { MotifsManager } from "./_components/motifs-manager";
import { can } from "@/lib/permissions";

export const generateMetadata = () => settingsTitle("motifs");

/** The booking form's motifs: the cabinet's list, renamed or removed here. */
export default async function MotifsSettingsPage() {
	const state = await getClinicState();
	if (state.status !== "signed-in" || !can(state.session.user, "settings")) notFound();
	const motifs = await apiGet<ManagedMotif[]>("/appointment-motifs/manage");
	return <MotifsManager motifs={motifs} />;
}
