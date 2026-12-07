import { notFound } from "next/navigation";
import { settingsTitle } from "@/i18n/titles";
import type { ManagedSource } from "@/lib/patients";
import { apiGet } from "@/lib/server-api";
import { getClinicState } from "@/lib/session";
import { SourcesManager } from "./_components/sources-manager";

export const generateMetadata = () => settingsTitle("sources");

/** The patient form's Source list: the cabinet's own answers, renamed or removed here. */
export default async function SourcesSettingsPage() {
	const state = await getClinicState();
	if (state.status !== "signed-in" || state.session.user.role !== "owner") notFound();
	const sources = await apiGet<ManagedSource[]>("/patient-sources/manage");
	return <SourcesManager sources={sources} />;
}
