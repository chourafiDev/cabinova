import { notFound } from "next/navigation";
import { settingsTitle } from "@/i18n/titles";
import { apiGet } from "@/lib/server-api";
import { getClinicState } from "@/lib/session";
import type { TeamSession } from "@/lib/settings";
import { TeamSessions } from "./_components/team-sessions";
import { can } from "@/lib/permissions";

export const generateMetadata = () => settingsTitle("sessions");

/** Who is signed in, on what, and since when: for the responsible doctor. */
export default async function SessionsPage() {
	const state = await getClinicState();
	if (state.status !== "signed-in" || !can(state.session.user, "team")) notFound();
	const sessions = await apiGet<TeamSession[]>("/team/sessions");
	return <TeamSessions sessions={sessions} ownId={state.session.user.id} />;
}
