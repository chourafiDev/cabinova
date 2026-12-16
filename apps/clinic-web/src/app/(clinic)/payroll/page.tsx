import { notFound } from "next/navigation";
import { pageTitle } from "@/i18n/titles";
import type { PayRunRow } from "@/lib/hr";
import { can } from "@/lib/permissions";
import { apiGet } from "@/lib/server-api";
import { getClinicState } from "@/lib/session";
import { PayrollManager } from "./_components/payroll-manager";

export const generateMetadata = () => pageTitle("payroll");

/** Gestion de salaire: every pay month, the latest one's totals first. */
export default async function PayrollPage() {
	const state = await getClinicState();
	if (state.status !== "signed-in" || !can(state.session.user, "payroll")) notFound();
	const runs = await apiGet<PayRunRow[]>("/payroll/runs");
	return <PayrollManager runs={runs} />;
}
