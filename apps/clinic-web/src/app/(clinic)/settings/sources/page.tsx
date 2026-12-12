import { notFound } from "next/navigation";
import { settingsTitle } from "@/i18n/titles";
import type { ManagedSource } from "@/lib/patients";
import { apiGet } from "@/lib/server-api";
import { getClinicState } from "@/lib/session";
import { SourcesManager } from "./_components/sources-manager";
import { can } from "@/lib/permissions";

export const generateMetadata = () => settingsTitle("sources");

/** The patient form's Source list: the cabinet's own answers, renamed or removed here. */
export default async function SourcesSettingsPage() {
	const state = await getClinicState();
	if (state.status !== "signed-in" || !can(state.session.user, "settings")) notFound();
	const sources = await apiGet<ManagedSource[]>("/patient-sources/manage");
	return <SourcesManager sources={sources} />;
}
