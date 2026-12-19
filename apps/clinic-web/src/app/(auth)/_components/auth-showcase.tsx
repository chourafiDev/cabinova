import { useTranslations } from "next-intl";
import {
	type AppIcon,
	IconCalculator,
	IconCalendar,
	IconChart,
	IconClock,
	IconMessage,
	IconPill,
	IconStethoscope,
	IconWallet,
} from "@/components/icons";

/** What the cabinet gets, shown as a row of marks under the quote. */
const MODULES: { key: string; icon: AppIcon }[] = [
	{ key: "agenda", icon: IconCalendar },
	{ key: "waitingRoom", icon: IconClock },
	{ key: "dossier", icon: IconStethoscope },
	{ key: "prescriptions", icon: IconPill },
	{ key: "payments", icon: IconWallet },
	{ key: "accounting", icon: IconCalculator },
	{ key: "statistics", icon: IconChart },
	{ key: "messages", icon: IconMessage },
];

/**
 * The dark panel beside the auth forms (large screens only): the sidebar's
 * deep colour lit from the top corner, a headline, a quote, and the modules.
 * Follows the theme (--brand, --sidebar).
 */
export function AuthShowcase() {
	const t = useTranslations("auth.showcase");
	return (
		<div className="hidden lg:block">
			<div className="bg-sidebar relative flex h-full flex-col justify-between overflow-hidden px-12 py-14 text-white xl:px-16">
				{/* A wide, soft light from the top corner; a faint grid fading out under it. */}
				<div className="absolute inset-0 bg-[radial-gradient(120%_80%_at_100%_0%,color-mix(in_oklab,var(--brand)_75%,transparent)_0%,transparent_65%)]" />
				<div className="absolute inset-0 bg-[linear-gradient(to_right,rgb(255_255_255/0.04)_1px,transparent_1px),linear-gradient(to_bottom,rgb(255_255_255/0.04)_1px,transparent_1px)] [mask-image:radial-gradient(70%_60%_at_100%_0%,black,transparent)] bg-[size:48px_48px]" />

				<div className="relative mt-[10vh] max-w-lg">
					<p className="text-4xl leading-[1.15] font-medium tracking-tight text-balance xl:text-[44px]">{t("title")}</p>

					<figure className="mt-10 border-s border-white/15 ps-5">
						<blockquote className="text-base leading-relaxed text-white/75">
							{t("quote")}
						</blockquote>
						<figcaption className="mt-5 flex items-center gap-3">
							<span className="flex size-9 items-center justify-center rounded-full bg-white/10 text-sm font-semibold">
								C
							</span>
							<span className="grid">
								<span className="text-sm font-medium">{t("author")}</span>
								<span className="text-xs text-white/55">{t("role")}</span>
							</span>
						</figcaption>
					</figure>
				</div>

				<div className="relative">
					<div className="flex items-center gap-4">
						<p className="shrink-0 text-[11px] font-medium tracking-[0.18em] text-white/55 uppercase">{t("modules")}</p>
						<span className="h-px flex-1 bg-white/10" />
					</div>
					<ul className="mt-6 grid grid-cols-2 gap-2 2xl:grid-cols-4">
						{MODULES.map(({ key, icon: Icon }) => (
							<li
								key={key}
								className="flex min-w-0 items-center gap-2 rounded-lg border border-white/10 bg-white/[0.04] px-3 py-2.5 text-white/80"
							>
								<Icon className="size-4 shrink-0 opacity-80" />
								<span className="truncate text-[13px] font-medium">{t(`module.${key}`)}</span>
							</li>
						))}
					</ul>
				</div>
			</div>
		</div>
	);
}
