"use client";

import Link from "next/link";
import { useState } from "react";
import {
	IconFacebook,
	IconInstagram,
	IconLinkedin,
	IconX,
} from "@/components/icons";
import { newsletterHref, SOCIAL } from "@/lib/site";
import { Logo } from "./logo";
import { LoginDialog } from "./navbar";

const COLUMNS = [
	{
		title: "Produit",
		links: [
			{ href: "/#fonctionnalites", label: "Fonctionnalités" },
			{ href: "/#comment", label: "Comment ça marche" },
			{ href: "/#securite", label: "Sécurité" },
			{ href: "/#tarifs", label: "Tarifs" },
		],
	},
	{
		title: "Ressources",
		links: [
			{ href: "/docs", label: "Documentation" },
			{ href: "/docs/demarrer/premiers-pas", label: "Premiers pas" },
			{ href: "/docs/aide/faq", label: "Questions fréquentes" },
			{ href: "/docs/aide/support", label: "Support" },
		],
	},
	{
		title: "Cabinova",
		links: [
			{ href: "/docs/demarrer/introduction", label: "À propos" },
			{ href: "/docs/securite/donnees", label: "Vos données" },
			{ href: "/docs/demarrer/roles", label: "Médecin et secrétaire" },
			{ href: "/contact", label: "Contact" },
		],
	},
];

const SOCIAL_LINKS = [
	{ href: SOCIAL.facebook, label: "Facebook", icon: IconFacebook },
	{ href: SOCIAL.linkedin, label: "LinkedIn", icon: IconLinkedin },
	{ href: SOCIAL.instagram, label: "Instagram", icon: IconInstagram },
	{ href: SOCIAL.x, label: "X", icon: IconX },
];

/**
 * The end of the page, on the hero's dark plum: a last call to action and
 * the newsletter, the site's links, the way into one's cabinet. Behind the
 * last row, the brand name in huge letters, cut by the bottom edge, filled
 * with a faint tone and a fine grid, fading into a shadow that rises from
 * the bottom (decorative).
 */
export function Footer() {
	const [email, setEmail] = useState("");
	const [login, setLogin] = useState(false);

	const subscribe = (e: React.FormEvent) => {
		e.preventDefault();
		// No mailing tool yet: the request goes to the support inbox.
		window.location.href = newsletterHref(email.trim());
	};

	return (
		<footer className="relative overflow-hidden bg-[#100a14] pb-[13vw] text-white">
			{/* The brand name, huge and cut by the bottom edge. */}
			<div
				aria-hidden
				className="pointer-events-none absolute inset-x-0 bottom-0 flex translate-y-[30%] justify-center select-none"
			>
				<span
					className="bg-clip-text text-[21.5vw] leading-[0.8] font-semibold tracking-[-0.04em] whitespace-nowrap text-transparent [-webkit-text-stroke:1px_rgb(255_255_255/0.07)]"
					style={{
						backgroundImage:
							"linear-gradient(rgb(255 255 255 / 0.06) 1px, transparent 1px), linear-gradient(90deg, rgb(255 255 255 / 0.06) 1px, transparent 1px), linear-gradient(180deg, rgb(255 255 255 / 0.09), rgb(255 255 255 / 0.03))",
						backgroundSize: "9px 9px, 9px 9px, 100% 100%",
					}}
				>
					Cabinova
				</span>
			</div>
			{/* A shadow rising from the bottom edge, fading the letters out, with a faint violet light. */}
			<div
				aria-hidden
				className="pointer-events-none absolute inset-x-0 bottom-0 h-[16vw] bg-linear-to-t from-[#100a14] via-[#100a14]/70 to-transparent"
			/>
			<div
				aria-hidden
				className="pointer-events-none absolute inset-x-0 -bottom-[8vw] mx-auto h-[14vw] w-3/4 rounded-full bg-[radial-gradient(closest-side,color-mix(in_oklab,var(--brand)_40%,transparent),transparent)] blur-2xl"
			/>
			<div className="relative mx-auto max-w-7xl px-6 sm:px-10 lg:px-14">
				{/* Last call, and the newsletter. */}
				<div className="grid gap-12 py-16 sm:py-20 lg:grid-cols-[1.25fr_1fr] lg:items-start">
					<h2 className="text-4xl leading-[1.1] font-medium tracking-tight text-balance sm:text-5xl lg:text-[3.4rem]">
						Prêt à simplifier votre cabinet ?{" "}
						<span className="font-serif font-normal tracking-normal text-[color-mix(in_oklab,var(--brand)_45%,white)] italic">
							Essayez Cabinova aujourd’hui
						</span>
					</h2>

					<div>
						<p className="text-xl font-semibold sm:text-2xl">
							Recevez nos nouveautés
						</p>
						<form
							onSubmit={subscribe}
							className="mt-6 flex flex-col gap-3 sm:flex-row"
						>
							<label htmlFor="newsletter-email" className="sr-only">
								Votre adresse e-mail
							</label>
							<input
								id="newsletter-email"
								type="email"
								required
								value={email}
								onChange={(e) => setEmail(e.target.value)}
								placeholder="Votre adresse e-mail"
								autoComplete="email"
								className="h-12 min-w-0 flex-1 rounded-lg border border-white/10 bg-white/[0.06] px-6 text-base text-white outline-none placeholder:text-white/45 focus:border-white/30"
							/>
							<button
								type="submit"
								className="btn-3d bg-warning text-ink h-11 shrink-0 px-8 font-semibold [--btn-edge:color-mix(in_oklab,var(--warning)_65%,black)]"
							>
								S’abonner
							</button>
						</form>
						<p className="mt-4 text-sm text-white/60">
							En vous inscrivant, vous acceptez notre{" "}
							<Link
								href="/politique-de-confidentialite"
								className="text-white underline underline-offset-4"
							>
								politique de confidentialité
							</Link>
							.
						</p>
					</div>
				</div>

				<div className="h-px bg-white/10" />

				{/* The brand, the site's links, the way into one's cabinet. */}
				<div className="grid grid-cols-2 gap-x-6 gap-y-12 py-14 lg:grid-cols-[1.5fr_1fr_1fr_1fr]">
					<div className="col-span-2 lg:col-span-1">
						<Logo className="[&>span:last-child]:text-2xl" />
						<p className="mt-6 max-w-xs leading-relaxed text-white/65">
							Le logiciel des cabinets médicaux au Maroc, pour le médecin et la
							secrétaire.
						</p>
						<ul className="mt-8 flex gap-3">
							{SOCIAL_LINKS.map(({ href, label, icon: Icon }) => (
								<li key={label}>
									<a
										href={href}
										aria-label={label}
										title={label}
										target={href.startsWith("http") ? "_blank" : undefined}
										rel="noreferrer"
										className="btn-3d bg-warning flex size-12 items-center justify-center [--btn-edge:color-mix(in_oklab,var(--warning)_55%,black)] hover:brightness-105"
									>
										<Icon className="size-[18px]" />
									</a>
								</li>
							))}
						</ul>
					</div>

					{COLUMNS.map((col) => (
						<nav key={col.title} aria-label={col.title}>
							<p className="font-medium">{col.title}</p>
							<ul className="mt-6 grid gap-2">
								{col.links.map((l) => (
									<li key={l.label}>
										{l.href.startsWith("/") ? (
											<Link
												href={l.href}
												className="text-white/65 transition hover:text-white"
											>
												{l.label}
											</Link>
										) : (
											<a
												href={l.href}
												className="text-white/65 transition hover:text-white"
											>
												{l.label}
											</a>
										)}
									</li>
								))}
							</ul>
						</nav>
					))}
				</div>

				<div className="h-px bg-white/10" />

				<div className="flex flex-col gap-4 py-8 text-white/65 sm:flex-row sm:items-center sm:justify-between">
					<p>© {new Date().getFullYear()} Cabinova. Tous droits réservés.</p>
					<div className="flex flex-wrap gap-x-6 gap-y-2">
						<Link href="/politique-de-confidentialite" className="transition hover:text-white">
							Politique de confidentialité
						</Link>
						<Link href="/conditions-d-utilisation" className="transition hover:text-white">
							Conditions d’utilisation
						</Link>
					</div>
				</div>
			</div>

			{login && <LoginDialog onClose={() => setLogin(false)} />}
		</footer>
	);
}
