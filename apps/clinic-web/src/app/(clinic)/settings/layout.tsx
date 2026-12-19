import { getTranslations } from "next-intl/server";
import { IconSettings } from "@/components/icons";
import { getClinicState } from "@/lib/session";
import { SETTINGS_SECTIONS } from "@/lib/settings";
import { SettingsNav } from "./_components/settings-nav";
import { can } from "@/lib/permissions";

/** Paramètres: the sections as tabs, above the current section (one page each). */
export default async function SettingsLayout({ children }: { children: React.ReactNode }) {
	const state = await getClinicState();
	const user = state.status === "signed-in" ? state.session.user : { role: "" };
	const isOwner = user.role === "owner";
	const isMedical = can(user, "medical");
	const sections = SETTINGS_SECTIONS.filter(
		(s) => (isOwner || !s.ownerOnly) && (isMedical || !s.medicalOnly) && (!s.permission || can(user, s.permission)),
	);
	const t = await getTranslations("settings");

	return (
		// One column that never grows past the page (the tab row scrolls inside it).
		<div className="grid grid-cols-[minmax(0,1fr)] gap-4">
			<header className="flex items-center gap-3">
				<span className="bg-brand flex size-9 text-white items-center justify-center rounded-full">
					<IconSettings className="size-4" />
				</span>
				<div>
					<h1 className="text-lg font-semibold leading-tight">{t("title")}</h1>
					<p className="text-muted-foreground text-sm">
						{isOwner ? t("ownerHint") : t("staffHint")}
					</p>
				</div>
			</header>
			{/* The sections as tabs above, the current one's page below. */}
			<SettingsNav sections={sections} />
			<div className="grid gap-4">{children}</div>
		</div>
	);
}
