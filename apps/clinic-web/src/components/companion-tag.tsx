"use client";

import { useTranslations } from "next-intl";
import { IconUsers } from "@/components/icons";

/** « Pour {name} »: a certificat or bilan made out to the patient's companion. */
export function CompanionTag({ name }: { name: string }) {
	const t = useTranslations("dossier.certificate");
	return (
		<p className="text-primary flex items-center gap-1 text-xs font-medium">
			<IconUsers className="size-3 shrink-0" />
			<span className="truncate">{t("forCompanion", { name })}</span>
		</p>
	);
}
