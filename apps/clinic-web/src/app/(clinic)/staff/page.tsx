import { notFound } from "next/navigation";
import { pageTitle } from "@/i18n/titles";
import { apiGet } from "@/lib/server-api";
import { getClinicState } from "@/lib/session";
import type { Team } from "@/lib/team";
import { TeamManager } from "./_components/team-manager";
import { can } from "@/lib/permissions";

export const generateMetadata = () => pageTitle("staff");

/** The responsible doctor's staff: invitations, roles, spaces, access. */
export default async function StaffPage() {
	const state = await getClinicState();
	if (state.status !== "signed-in" || !can(state.session.user, "team")) notFound();
	const team = await apiGet<Team>("/team");
	return <TeamManager team={team} plan={state.session.subscription.plan} />;
}
