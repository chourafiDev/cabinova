import { notFound } from "next/navigation";
import { pageTitle } from "@/i18n/titles";
import type { EmployeesData } from "@/lib/hr";
import { can } from "@/lib/permissions";
import { apiGet } from "@/lib/server-api";
import { getClinicState } from "@/lib/session";
import { EmployeesManager } from "./_components/employees-manager";

export const generateMetadata = () => pageTitle("employees");

/** Gestion des employés: the team with their HR files (identity, contract, salary). */
export default async function EmployeesPage() {
	const state = await getClinicState();
	if (state.status !== "signed-in" || !can(state.session.user, "employees")) notFound();
	const data = await apiGet<EmployeesData>("/employees");
	return <EmployeesManager data={data} canManageTeam={can(state.session.user, "team")} />;
}
