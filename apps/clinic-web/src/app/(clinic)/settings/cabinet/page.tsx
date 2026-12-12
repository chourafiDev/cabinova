import { notFound } from "next/navigation";
import { settingsTitle } from "@/i18n/titles";
import { apiGet } from "@/lib/server-api";
import { getClinicState } from "@/lib/session";
import type { CabinetIdentity } from "@/lib/settings";
import { CabinetForm } from "./_components/cabinet-form";
import { can } from "@/lib/permissions";

export const generateMetadata = () => settingsTitle("cabinet");

/** The responsible doctor only (the API refuses others too). */
export default async function CabinetSettingsPage() {
	const state = await getClinicState();
	if (state.status !== "signed-in" || !can(state.session.user, "settings")) notFound();
	const cabinet = await apiGet<CabinetIdentity>("/settings/cabinet");
	return <CabinetForm initial={cabinet} />;
}
