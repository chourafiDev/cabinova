import { notFound } from "next/navigation";
import { settingsTitle } from "@/i18n/titles";
import { apiGet } from "@/lib/server-api";
import { getClinicState } from "@/lib/session";
import type { ManagedSpace } from "@/lib/settings";
import { SpacesManager } from "./_components/spaces-manager";
import { can } from "@/lib/permissions";

export const generateMetadata = () => settingsTitle("spaces");

export default async function SpacesSettingsPage() {
	const state = await getClinicState();
	if (state.status !== "signed-in" || !can(state.session.user, "settings")) notFound();
	const spaces = await apiGet<ManagedSpace[]>("/spaces/manage");
	return <SpacesManager spaces={spaces} currentId={state.session.spaces?.current.id ?? null} />;
}
