import { notFound } from "next/navigation";
import { settingsTitle } from "@/i18n/titles";
import type { ManagedCoverage } from "@/lib/patients";
import { apiGet } from "@/lib/server-api";
import { getClinicState } from "@/lib/session";
import { CoveragesManager } from "./_components/coverages-manager";
import { can } from "@/lib/permissions";

export const generateMetadata = () => settingsTitle("coverages");

/** The patient form's Couverture list: added, renamed and removed here. */
export default async function CoveragesSettingsPage() {
	const state = await getClinicState();
	if (state.status !== "signed-in" || !can(state.session.user, "settings")) notFound();
	const coverages = await apiGet<ManagedCoverage[]>("/coverages/manage");
	return <CoveragesManager coverages={coverages} />;
}
