import { notFound } from "next/navigation";
import { settingsTitle } from "@/i18n/titles";
import { getClinicState } from "@/lib/session";
import { ModelsSettings } from "./_components/models-settings";

export const generateMetadata = () => settingsTitle("models");

/** Mes modèles: each doctor's own comptes rendus, lettres, bilans, ordonnances and certificats. */
export default async function ModelsSettingsPage() {
	const state = await getClinicState();
	if (state.status !== "signed-in" || !["owner", "doctor"].includes(state.session.user.role)) notFound();
	return <ModelsSettings />;
}
