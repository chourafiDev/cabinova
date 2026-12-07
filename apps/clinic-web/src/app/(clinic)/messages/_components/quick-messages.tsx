"use client";

import { useTranslations } from "next-intl";
import { useState } from "react";
import { toast } from "sonner";
import { IconCheck, IconClock, IconFolderOpen, IconSpinner, IconUserCheck, IconUsers } from "@/components/icons";
import { ApiError, api } from "@/lib/api-client";
import { QUICK_MESSAGES, type QuickMessage } from "@/lib/chat";
import { cn } from "@/lib/utils";

const ICONS: Record<QuickMessage, React.ComponentType<{ className?: string }>> = {
	next_patient: IconUsers,
	come: IconUserCheck,
	wait: IconClock,
	file: IconFolderOpen,
};

/**
 * A doctor's four quick messages to the front desk: one click, and they pop
 * up on the secretaries' screens with a sound.
 */
export function QuickMessages({ onSent }: { onSent?: () => void } = {}) {
	const t = useTranslations("chat.quick");
	const [sending, setSending] = useState<QuickMessage | null>(null);
	const [sent, setSent] = useState<QuickMessage | null>(null);

	const send = async (kind: QuickMessage) => {
		setSending(kind);
		try {
			const { sent: count } = await api<{ sent: number }>("/chat/alerts", {
				method: "POST",
				body: JSON.stringify({ kind }),
			});
			toast.success(t("sent", { count }));
			setSent(kind);
			setTimeout(() => setSent((k) => (k === kind ? null : k)), 2500);
			onSent?.();
		} catch (err) {
			toast.error(err instanceof ApiError || err instanceof Error ? err.message : t("error"));
		} finally {
			setSending(null);
		}
	};

	return (
		<section aria-label={t("title")} className="grid gap-1.5">
			<p className="text-muted-foreground text-xs font-medium">{t("title")}</p>
			<div className="grid grid-cols-2 gap-1.5">
				{QUICK_MESSAGES.map((kind) => {
					const Icon = sent === kind ? IconCheck : ICONS[kind];
					return (
						<button
							key={kind}
							type="button"
							disabled={sending !== null}
							onClick={() => void send(kind)}
							className={cn(
								"bg-highlight hover:bg-highlight/90 flex min-h-10 items-center gap-2 rounded-lg px-2.5 py-1.5 text-start text-xs leading-snug font-medium text-white shadow-xs transition-colors disabled:opacity-60",
								sent === kind && "bg-success hover:bg-success",
							)}
						>
							{sending === kind ? (
								<IconSpinner className="size-4 shrink-0 animate-spin" />
							) : (
								<Icon className="size-4 shrink-0" />
							)}
							<span>{t(`messages.${kind}`)}</span>
						</button>
					);
				})}
			</div>
		</section>
	);
}
