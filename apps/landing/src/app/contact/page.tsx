import type { Metadata } from "next";
import type { ComponentType } from "react";
import {
	IconArrowRight,
	IconCalendarCheck,
	IconFacebook,
	IconInstagram,
	IconLinkedin,
	IconMail,
	IconSparkles,
	IconSupport,
	IconX,
} from "@/components/icons";
import { ContactForm } from "@/components/landing/contact-form";
import { Footer } from "@/components/landing/footer";
import { Navbar } from "@/components/landing/navbar";
import { BorderBeam } from "@/components/ui/border-beam";
import { PlumBackdrop } from "@/components/ui/plum-backdrop";
import { SpotlightCard } from "@/components/ui/spotlight-card";
import { CONTACT_EMAIL, demoHref, SOCIAL } from "@/lib/site";

export const metadata: Metadata = {
	title: "Contact · Cabinova",
	description: "Une question sur Cabinova, une démo pour votre cabinet ? Écrivez-nous, nous vous répondons rapidement.",
	alternates: { canonical: "/contact" },
};

/*
 * « Contact »: a centred header on a faint grid, three spotlight cards (the
 * ways to reach us), then one large card: a violet panel on the left (what
 * happens next, the social links) and the form on the right, with a beam of
 * light running around its border. Borders only, no shadows.
 */

const accent = "text-primary font-serif font-normal tracking-normal italic";

const SOCIAL_LINKS = [
	{ href: SOCIAL.facebook, label: "Facebook", icon: IconFacebook },
	{ href: SOCIAL.linkedin, label: "LinkedIn", icon: IconLinkedin },
	{ href: SOCIAL.instagram, label: "Instagram", icon: IconInstagram },
	{ href: SOCIAL.x, label: "X", icon: IconX },
];

type Way = { icon: ComponentType<{ className?: string }>; title: string; text: string; cta: string; href: string };

const WAYS: Way[] = [
	{ icon: IconMail, title: "Écrivez-nous", text: "Pour toute question, à tout moment.", cta: CONTACT_EMAIL, href: `mailto:${CONTACT_EMAIL}` },
	{ icon: IconCalendarCheck, title: "Voir une démo", text: "Cabinova présenté avec votre façon de travailler.", cta: "Demander une démo", href: demoHref },
	{ icon: IconSupport, title: "Centre d’aide", text: "Des guides pas à pas pour chaque écran.", cta: "Voir les guides", href: "/docs" },
];

const STEPS = [
	{ title: "Vous nous écrivez", text: "Quelques mots sur votre cabinet et ce que vous cherchez." },
	{ title: "Nous vous répondons", text: "Une personne de l’équipe, en français ou en arabe." },
	{ title: "Vous démarrez", text: "Une démo, puis votre cabinet prêt avec vos médecins et vos actes." },
];

export default function ContactPage() {
	return (
		<>
			<Navbar overPhoto={false} />
			<main className="relative pt-24">
				{/* A faint grid behind the header, fading out. */}
				<div
					aria-hidden
					className="pointer-events-none absolute inset-x-0 top-0 h-[34rem] bg-[linear-gradient(to_right,rgb(0_0_0/0.045)_1px,transparent_1px),linear-gradient(to_bottom,rgb(0_0_0/0.045)_1px,transparent_1px)] [mask-image:radial-gradient(60%_70%_at_50%_0%,black,transparent)] bg-[size:44px_44px]"
				/>

				<header className="relative mx-auto max-w-3xl px-6 pt-12 pb-12 text-center sm:px-10 sm:pt-16">
					<span className="bg-card inline-flex items-center gap-1.5 rounded-full border px-3.5 py-1.5 text-xs font-medium">
						<IconSparkles className="text-warning size-3.5" /> Contact
					</span>
					<h1 className="mt-5 text-4xl leading-[1.05] font-semibold tracking-tight text-balance sm:text-6xl">
						Parlons de <span className={accent}>votre cabinet</span>
					</h1>
					<p className="text-muted-foreground mx-auto mt-4 max-w-xl text-base leading-relaxed text-pretty sm:text-lg">
						Une question sur le logiciel, les tarifs ou la mise en place ? Écrivez-nous, nous revenons vers vous
						rapidement.
					</p>
				</header>

				<div className="relative mx-auto grid max-w-6xl gap-5 px-6 pb-16 sm:px-10 sm:pb-20">
					<ul className="grid gap-4 md:grid-cols-3">
						{WAYS.map(({ icon: Icon, title, text, cta, href }) => (
							<li key={title}>
								<SpotlightCard className="h-full">
									<a href={href} className="group flex h-full flex-col p-6">
										<span className="bg-primary/8 text-primary ring-primary/10 grid size-11 place-items-center rounded-xl ring-1">
											<Icon className="size-5" />
										</span>
										<span className="mt-5 text-[17px] font-semibold">{title}</span>
										<span className="text-muted-foreground mt-1 text-sm leading-relaxed">{text}</span>
										<span className="text-primary mt-5 inline-flex items-center gap-1.5 text-sm font-semibold">
											{cta}
											<IconArrowRight className="size-3.5 transition-transform duration-300 group-hover:translate-x-1" />
										</span>
									</a>
								</SpotlightCard>
							</li>
						))}
					</ul>

					<section
						aria-labelledby="form-title"
						className="relative grid overflow-hidden rounded-xl border bg-white lg:grid-cols-[0.8fr_1.2fr]"
					>
						<BorderBeam />

						{/* What happens next */}
						<div className="bg-primary text-primary-foreground relative m-2 flex flex-col overflow-hidden rounded-lg p-8 sm:p-10">
							<PlumBackdrop />
							<div className="relative">
								<p className="text-sm font-medium text-white/70">Et ensuite ?</p>
								<p className="mt-2 text-3xl leading-tight font-semibold text-balance">
									Trois étapes, <span className="text-sun font-serif font-normal italic">rien de plus</span>
								</p>
							</div>
							<ol className="relative mt-10 grid gap-7">
								{STEPS.map((step, i) => (
									<li key={step.title} className="relative flex gap-4">
										{i < STEPS.length - 1 && (
											<span aria-hidden className="absolute start-4 top-10 bottom-[-1.25rem] border-s border-dashed border-white/25" />
										)}
										<span className="grid size-8 shrink-0 place-items-center rounded-full border border-white/25 bg-white/10 text-xs font-semibold tabular-nums">
											{String(i + 1).padStart(2, "0")}
										</span>
										<span className="pt-1">
											<span className="block font-semibold">{step.title}</span>
											<span className="mt-1 block text-sm leading-relaxed text-white/70">{step.text}</span>
										</span>
									</li>
								))}
							</ol>
							<div className="relative mt-auto flex items-center justify-between gap-4 border-t border-white/15 pt-6 max-lg:mt-10">
								<span className="text-sm text-white/70">Suivez-nous</span>
								<div className="flex gap-2">
									{SOCIAL_LINKS.map(({ href, label, icon: Icon }) => (
										<a
											key={label}
											href={href}
											aria-label={label}
											className="grid size-9 place-items-center rounded-full border border-white/20 bg-white/10 transition-colors hover:bg-white hover:text-primary"
										>
											<Icon className="size-3.5" />
										</a>
									))}
								</div>
							</div>
						</div>

						{/* The form */}
						<div className="relative p-6 sm:p-10">
							<h2 id="form-title" className="text-2xl font-semibold tracking-tight sm:text-3xl">
								Envoyez-nous un <span className={accent}>message</span>
							</h2>
							<p className="text-muted-foreground mt-2 mb-8 text-[15px] leading-relaxed">
								Il s’ouvre dans votre messagerie, prêt à partir vers {CONTACT_EMAIL}.
							</p>
							<ContactForm />
						</div>
					</section>
				</div>
			</main>
			<Footer />
		</>
	);
}
