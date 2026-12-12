import { notFound } from "next/navigation";
import { can } from "@/lib/permissions";
import { getClinicState } from "@/lib/session";
import { spaceLabel } from "@/lib/spaces";

/** The Charges pages are for members with the Charges right; the current space names new charges. */
export async function expensesSession() {
	const state = await getClinicState();
	if (state.status !== "signed-in" || !can(state.session.user, "expenses")) notFound();
	const { spaces } = state.session;
	return {
		spaceName: spaces ? spaceLabel(spaces.current) : "",
		multiSpace: (spaces?.spaces.length ?? 0) > 1,
		spaces: spaces?.spaces ?? [],
	};
}
