"use client";

import { useQuery } from "@tanstack/react-query";
import { useTranslations } from "next-intl";
import { useState } from "react";
import { ActBadges } from "@/components/act-badge";
import { IconReceipt, IconWallet } from "@/components/icons";
import { FRAME, FRAME_HEADER, SHEET } from "@/components/panel";
import { Button } from "@/components/ui/button";
import { Skeleton } from "@/components/ui/skeleton";
import { api } from "@/lib/api-client";
import type { PatientAccount } from "@/lib/payments";
import { useFormat } from "@/lib/use-format";
import { cn } from "@/lib/utils";
import { CheckoutDialog } from "../../payments/_components/checkout-dialog";

const useAccount = (patientId: string) =>
	useQuery({
		queryKey: ["patient-account", patientId],
		queryFn: () => api<PatientAccount>(`/patients/${patientId}/account`),
	});

/** Overview: what the patient still owes, when anything. */
export function PatientBalance({ patientId }: { patientId: string }) {
	const { data } = useAccount(patientId);
	const t = useTranslations("patients.account");
	const format = useFormat();
	if (!data || data.balance <= 0) return null;
	return (
		// A signal, so it isn't missed: the whole banner vibrates and pulses, its icon rings (off with reduced motion).
		<p
			role="status"
			className="animate-signal flex items-center gap-2 rounded-xl border border-amber-200 bg-amber-50 px-4 py-3 text-sm text-amber-900 [--signal-border:var(--color-amber-200)] [--signal-peak:var(--color-amber-200)] [--signal-rest:var(--color-amber-50)] motion-reduce:animate-none dark:border-amber-900 dark:bg-amber-950 dark:text-amber-200 dark:[--signal-border:var(--color-amber-900)] dark:[--signal-peak:var(--color-amber-900)] dark:[--signal-rest:var(--color-amber-950)]"
		>
			<IconWallet className="animate-signal-ring size-4 shrink-0 origin-top motion-reduce:animate-none" />
			<span>
				{t("due")} <strong className="tabular-nums">{format.mad(data.balance)}</strong>
			</span>
		</p>
	);
}

/** The patient's visits with acts in this space: amount, paid, still owed. */
export function PatientPayments({ patientId }: { patientId: string }) {
	const { data } = useAccount(patientId);
	const [checkout, setCheckout] = useState<string | null>(null);
	const t = useTranslations("patients.account");
	const format = useFormat();

	if (!data) return <Skeleton className="h-32" />;
	if (data.visits.length === 0) {
		return (
			<div className="flex flex-col items-center gap-3 py-12 text-center">
				<IconWallet className="text-muted-foreground size-6" />
				<p className="text-muted-foreground text-sm">{t("noVisits")}</p>
			</div>
		);
	}
	return (
		// Two-layer card: what is left to pay in the grey frame, the visits on the white sheet.
		<section className={FRAME}>
			<header className={cn(FRAME_HEADER, "items-baseline")}>
				<h3 className="text-sm font-medium">{t("dueTitle")}</h3>
				<span className={cn("text-lg font-semibold tabular-nums", data.balance > 0 && "text-amber-700 dark:text-amber-300")}>
					{format.mad(data.balance)}
				</span>
			</header>
			<ul className={cn(SHEET, "divide-y px-4")}>
				{data.visits.map((v) => (
					<li key={v.appointmentId} className="flex items-center gap-3 py-3">
						<div className="min-w-0 flex-1">
							<p className="truncate text-sm font-medium">
								{format.date(v.startsAt, { month: "short" })} · {format.clock(v.startsAt)}
								{/* How long ago, beside the date (« il y a 1 mois »). */}
								<span className="text-muted-foreground font-normal"> · {format.ago(v.startsAt)}</span> · {v.practitioner}
							</p>
							<ActBadges acts={v.acts.map((name) => ({ name }))} max={3} className="mt-1" />
						</div>
						<div className="text-end text-sm tabular-nums">
							{/* What the patient pays; the acts' price struck through when the doctor reduced it. */}
							<p className="font-medium">
								{v.discount > 0 && (
									<span className="text-muted-foreground me-1.5 text-xs font-normal line-through">{format.mad(v.subtotal)}</span>
								)}
								{format.mad(v.total)}
							</p>
							{v.discount > 0 && (
								<p className="text-xs text-emerald-700">{t("discount", { amount: format.mad(v.discount) })}</p>
							)}
							<p className={cn("text-xs", v.balance > 0 ? "text-amber-700 dark:text-amber-300" : "text-muted-foreground")}>
								{v.balance > 0
									? t("remaining", { amount: format.mad(v.balance) })
									: v.balance < 0
										? t("overpaid", { amount: format.mad(-v.balance) })
										: t("settled")}
							</p>
						</div>
						<Button size="sm" variant={v.balance > 0 ? "default" : "outline"} onClick={() => setCheckout(v.appointmentId)}>
							{v.balance > 0 ? (
								<>
									<IconReceipt /> {t("collect")}
								</>
							) : (
								t("view")
							)}
						</Button>
					</li>
				))}
			</ul>
			<CheckoutDialog appointmentId={checkout} onOpenChange={(o) => !o && setCheckout(null)} />
		</section>
	);
}
