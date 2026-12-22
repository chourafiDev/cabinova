"use client";

import { NOTICE_TONES, NoticeAction, type NoticeTone } from "@/components/notice";
import { useTranslations } from "next-intl";
import { useState } from "react";
import { IconSparkles, IconWarning } from "@/components/icons";
import type { BillingNotice } from "@/lib/billing-notice";
import { useFormat } from "@/lib/use-format";
import { cn } from "@/lib/utils";
import { SubscriptionDialog } from "./subscription-dialog";

/** Solid, as every alert: the trial in the brand colour, then the alert tones. */
const TONES: Record<BillingNotice["tone"], { box: string; action: NoticeTone | null }> = {
	info: { box: "bg-primary text-primary-foreground", action: null },
	warning: { box: NOTICE_TONES.warning.box, action: "warning" },
	danger: { box: NOTICE_TONES.danger.box, action: "danger" },
};

function Message({ notice }: { notice: BillingNotice }) {
	const t = useTranslations("billing.banner");
	const format = useFormat();
	const short = (date: string) => format.date(date, { year: undefined });
	const strong = (text: string) => (
		<strong className="font-semibold">{text}</strong>
	);
	const hint = (text: string) => (
		<span className="hidden sm:inline">{text}</span>
	);
	switch (notice.kind) {
		case "trial":
			return (
				<>
					{strong(t("trial", { days: notice.daysLeft }))}
					<span className="hidden opacity-80 sm:inline">
						{" "}
						{t("trialUntil", { date: short(notice.endsAt) })}
					</span>
				</>
			);
		case "trial-last-day":
			return strong(t("lastDay"));
		case "trial-ended":
			return (
				<>
					{strong(t("ended"))} {hint(t("endedHint"))}
				</>
			);
		case "quote-due":
			return (
				<>
					{strong(t("quoteDue"))} {hint(t("quoteDueHint"))}
				</>
			);
		case "renewal-due":
			return strong(t("renewal", { date: short(notice.dueAt) }));
		case "past-due":
			return (
				<>
					{strong(t("pastDue"))} {hint(t("pastDueHint"))}
				</>
			);
	}
}

/**
 * Subscription banner under the header, for the responsible doctor: trial
 * countdown, renewal or unpaid invoice, with the offer and payment details one click
 * away. It can't be closed: it stays up for the whole trial.
 */
export function BillingBanner({ notice }: { notice: BillingNotice }) {
	const [open, setOpen] = useState(false);
	const t = useTranslations("billing.banner");
	const Icon = notice.tone === "info" ? IconSparkles : IconWarning;

	return (
		<div
			role={notice.tone === "danger" ? "alert" : "status"}
			className={cn(
				"mx-4 mt-2 flex items-center gap-3 rounded-xl p-2 text-sm",
				TONES[notice.tone].box,
			)}
		>
			<span className="flex size-7 shrink-0 items-center justify-center rounded-lg bg-current/15">
				<Icon className="size-3.5" />
			</span>
			<p className="min-w-0 flex-1 truncate">
				<Message notice={notice} />
			</p>
			<NoticeAction
				tone={TONES[notice.tone].action ?? "info"}
				className={cn("shrink-0", !TONES[notice.tone].action && "text-primary bg-white hover:bg-white/90")}
				onClick={() => setOpen(true)}
			>
				{notice.kind === "past-due" || notice.kind === "renewal-due"
					? t("howToPay")
					: notice.kind === "quote-due" ||
							("quotePending" in notice && notice.quotePending)
						? t("seeQuote")
						: t("chooseOffer")}
			</NoticeAction>
			<SubscriptionDialog open={open} onOpenChange={setOpen} />
		</div>
	);
}
