import { notFound } from "next/navigation";
import { settingsTitle } from "@/i18n/titles";
import { getClinicState } from "@/lib/session";
import { LetterheadEditor } from "./_components/letterhead-editor";

export const generateMetadata = () => settingsTitle("letterhead");

/** Papier à en-tête: each doctor's letterhead, on all their printed documents. */
export default async function LetterheadSettingsPage() {
	const state = await getClinicState();
	if (state.status !== "signed-in" || !["owner", "doctor"].includes(state.session.user.role)) notFound();
	return <LetterheadEditor doctor={state.session.user.name} specialty={state.session.cabinet.specialty} />;
}
