import type { ComponentType, ReactNode } from "react";
import { IconArrowRight, IconCheck } from "@/components/icons";
import { Footer } from "@/components/landing/footer";
import { Navbar } from "@/components/landing/navbar";
import { CONTACT_EMAIL } from "@/lib/site";
import { cn } from "@/lib/utils";

/*
 * A legal page (privacy policy, terms of use), after the one on the school
 * project's site: a centred header, then the text with a numbered table of
 * contents beside it, « L'essentiel » in a plum box on top and a contact box
 * at the end. Borders only, no shadows.
 */

export type LegalSection = { id: string; title: string; body: ReactNode };

type Props = {
	icon: ComponentType<{ className?: string }>;
	badge: string;
	title: ReactNode;
	intro: string;
	updated: string;
	/** A few short points read before the full text. */
	summary: string[];
	sections: LegalSection[];
};

const num = (i: number) => String(i + 1).padStart(2, "0");

/** Running text of a section: paragraphs, small headings, bullet lists and links. */
const TEXT = cn(
	"text-muted-foreground grid gap-4 text-base leading-[1.75]",
	"[&_h3]:text-foreground [&_h3]:mt-2 [&_h3]:text-[17px] [&_h3]:font-semibold",
	"[&_ul]:grid [&_ul]:list-disc [&_ul]:gap-2 [&_ul]:ps-5 [&_li]:marker:text-primary",
	"[&_strong]:text-foreground [&_strong]:font-semibold",
	"[&_a]:text-primary [&_a]:font-medium [&_a]:underline [&_a]:underline-offset-[3px]",
);

export function LegalPage({ icon: Icon, badge, title, intro, updated, summary, sections }: Props) {
	return (
		<>
			<Navbar overPhoto={false} />
			<main className="pt-24">
				<header className="mx-auto max-w-4xl px-6 pt-12 pb-14 text-center sm:px-10 sm:pt-16 sm:pb-16">
					<span className="bg-card inline-flex items-center gap-1.5 rounded-full border px-3.5 py-1.5 text-xs font-medium">
						<Icon className="text-primary size-3.5" /> {badge}
					</span>
					<h1 className="mx-auto mt-5 max-w-3xl text-4xl leading-[1.08] font-semibold tracking-tight text-balance sm:text-6xl">{title}</h1>
					<p className="text-muted-foreground mx-auto mt-4 max-w-2xl text-lg leading-relaxed text-pretty">{intro}</p>
					<p className="text-muted-foreground mt-6 inline-flex rounded-full bg-gray-100/80 px-3 py-1 text-xs font-medium">
						Dernière mise à jour : {updated}
					</p>
				</header>

				<div className="border-t">
					<div className="mx-auto grid max-w-7xl gap-12 px-6 py-14 sm:px-10 sm:py-16 lg:grid-cols-[15rem_1fr] lg:gap-16">
						<aside className="hidden lg:block">
							<nav aria-label="Sur cette page" className="sticky top-28">
								<p className="text-sm font-semibold">Sur cette page</p>
								<ol className="mt-4 grid gap-2.5 border-s ps-4">
									{sections.map((s, i) => (
										<li key={s.id}>
											<a href={`#${s.id}`} className="text-muted-foreground hover:text-primary flex gap-2.5 text-sm leading-snug transition-colors">
												<span className="w-5 shrink-0 tabular-nums">{num(i)}</span>
												{s.title}
											</a>
										</li>
									))}
								</ol>
							</nav>
						</aside>

						<article className="max-w-3xl">
							<div className="bg-primary text-primary-foreground rounded-xl p-7 sm:p-8">
								<p className="text-lg font-semibold">L’essentiel</p>
								<ul className="mt-4 grid gap-3">
									{summary.map((point) => (
										<li key={point} className="flex gap-3 text-[15px] leading-relaxed">
											<span className="mt-0.5 grid size-5 shrink-0 place-items-center rounded-full bg-white/15">
												<IconCheck className="size-3.5" />
											</span>
											{point}
										</li>
									))}
								</ul>
							</div>

							<div className="mt-14 grid gap-12">
								{sections.map((s, i) => (
									<section key={s.id} id={s.id} aria-labelledby={`${s.id}-title`} className="scroll-mt-28">
										<h2 id={`${s.id}-title`} className="flex items-baseline gap-3 text-2xl font-semibold tracking-tight">
											<span className="text-primary font-serif text-lg font-normal italic tabular-nums">{num(i)}</span>
											{s.title}
										</h2>
										<div className={cn(TEXT, "mt-4")}>{s.body}</div>
									</section>
								))}
							</div>

							<div className="mt-16 flex flex-col items-start justify-between gap-5 rounded-xl border bg-brand p-7 sm:flex-row sm:items-center sm:p-9">
								<div>
									<p className="text-xl text-white font-semibold">Une question sur vos données ?</p>
									<p className="text-white/70 mt-1.5">Écrivez-nous : nous répondons à chaque demande.</p>
								</div>
								<a
									href={`mailto:${CONTACT_EMAIL}`}
									className="btn-3d bg-white text-ink inline-flex h-11 shrink-0 items-center gap-2 px-6 text-sm font-semibold"
								>
									Nous contacter
									<IconArrowRight className="size-4 rtl:rotate-180" />
								</a>
							</div>
						</article>
					</div>
				</div>
			</main>
			<Footer />
		</>
	);
}
