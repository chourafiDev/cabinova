import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { getTranslations } from "next-intl/server";
import { getFormat } from "@/lib/get-format";
import { monthLabel, type PayRun } from "@/lib/hr";
import { can } from "@/lib/permissions";
import { apiGet } from "@/lib/server-api";
import { getClinicState } from "@/lib/session";
import { PayRunView } from "../_components/pay-run";

export async function generateMetadata({ params }: PageProps<"/payroll/[id]">): Promise<Metadata> {
	const run = await apiGet<PayRun>(`/payroll/runs/${(await params).id}`).catch(() => null);
	const t = await getTranslations("hr.payroll.run");
	if (!run) return { title: t("back") };
	const format = await getFormat();
	return { title: t("title", { month: monthLabel(run.year, run.month, format.date) }) };
}

/** One month's payroll: every payslip, its totals, and validate → paid. */
export default async function PayRunPage({ params }: PageProps<"/payroll/[id]">) {
	const state = await getClinicState();
	if (state.status !== "signed-in" || !can(state.session.user, "payroll")) notFound();
	const { id } = await params;
	if (!/^[0-9a-f-]{36}$/i.test(id)) notFound();
	const run = await apiGet<PayRun>(`/payroll/runs/${id}`).catch(() => null);
	if (!run) notFound();
	return <PayRunView run={run} />;
}
