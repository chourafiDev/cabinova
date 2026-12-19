import { useTranslations } from "next-intl";
import { IconShieldCheck } from "@/components/icons";
import { LanguageSwitcher } from "@/components/language-switcher";
import type { CabinetInfo } from "@/lib/session";
import { AuthShowcase } from "./auth-showcase";

/**
 * Split auth layout: the cabinet's mark, title, description and form on one
 * side, a plum panel with a preview of the app on the other (large screens only).
 */
export function AuthCard({
	cabinet,
	title,
	description,
	languages = true,
	children,
}: {
	cabinet: CabinetInfo;
	title: string;
	description: React.ReactNode;
	/** Off once someone is signed in: their account decides the language. */
	languages?: boolean;
	children?: React.ReactNode;
}) {
	const t = useTranslations("common");
	const a = useTranslations("auth.secure");
	return (
		<main className="bg-background grid min-h-screen lg:grid-cols-2">
			<div className="flex min-h-screen flex-col px-6 py-8 sm:px-12">
				<div className="flex items-center gap-3 self-center">
					<span className="bg-primary text-primary-foreground flex size-10 items-center justify-center rounded-xl text-lg font-semibold">
						{cabinet.name.replace(/^cabinet\s+/i, "").charAt(0).toUpperCase()}
					</span>
					<span className="grid leading-tight">
						<span className="text-lg font-semibold">{cabinet.name}</span>
						{cabinet.specialty && <span className="text-muted-foreground text-xs">{cabinet.specialty}</span>}
					</span>
				</div>

				<div className="mx-auto flex w-full max-w-md flex-1 flex-col justify-center py-12">
					<h1 className="text-xl font-semibold tracking-tight sm:text-2xl">{title}</h1>
					<p className="text-muted-foreground mt-1 text-sm">{description}</p>
					{children}
				</div>

				<div className="mx-auto grid w-full max-w-md gap-6">
					<div className="border-green/20 bg-green/10 flex items-start gap-3 rounded-xl border px-3 py-3">
						<IconShieldCheck className="text-green mt-0.5 size-5 shrink-0" />
						<div className="grid gap-0.5">
							<p className="text-sm font-medium">{a("title")}</p>
							<p className="text-muted-foreground text-xs">{a("text")}</p>
						</div>
					</div>
					<div className="flex flex-wrap items-center justify-between gap-3">
						<p className="text-muted-foreground text-xs">{t("poweredBy")}</p>
						{languages && <LanguageSwitcher />}
					</div>
				</div>
			</div>

			<AuthShowcase />
		</main>
	);
}
