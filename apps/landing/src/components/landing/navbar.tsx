"use client";

import { AnimatePresence } from "motion/react";
import Link from "next/link";
import { useEffect, useRef, useState } from "react";
import {
	IconArrowRight,
	IconChevronDown,
	IconClose,
	IconLogin,
	IconMenu,
} from "@/components/icons";
import {
	clinicUrl,
	demoHref,
	FEATURE_MENU,
	featureHref,
	NAV,
	TENANT_BASE_DOMAIN,
} from "@/lib/site";
import { cn } from "@/lib/utils";
import { FeaturesMenu } from "./features-menu";
import { Logo } from "./logo";

/**
 * The top bar, after SimplePractice's: full width, white, fixed at the top.
 * Logo and sections on the left (« Fonctionnalités » opens the mega menu),
 * sign-in and the demo request on the right. A hairline appears under it
 * once the page scrolls.
 */
export function Navbar({ split = false }: { split?: boolean }) {
	const [scrolled, setScrolled] = useState(false);
	const [menu, setMenu] = useState(false);
	const [login, setLogin] = useState(false);
	const [features, setFeatures] = useState(false);
	const header = useRef<HTMLElement>(null);

	useEffect(() => {
		const onScroll = () => setScrolled(window.scrollY > 8);
		onScroll();
		window.addEventListener("scroll", onScroll, { passive: true });
		return () => window.removeEventListener("scroll", onScroll);
	}, []);

	// The features menu closes on Escape and on a click outside the bar.
	useEffect(() => {
		if (!features) return;
		const onKey = (e: KeyboardEvent) =>
			e.key === "Escape" && setFeatures(false);
		const onDown = (e: PointerEvent) =>
			!header.current?.contains(e.target as Node) && setFeatures(false);
		window.addEventListener("keydown", onKey);
		window.addEventListener("pointerdown", onDown);
		return () => {
			window.removeEventListener("keydown", onKey);
			window.removeEventListener("pointerdown", onDown);
		};
	}, [features]);

	// On the homepage, before any scroll, the bar keeps to the hero's white
	// half (from xl up) so the stage on the right runs the full height. The
	// first scroll (or opening the menu) stretches it to the full width.
	const half = split && !scrolled && !features;

	return (
		<header
			ref={header}
			onMouseLeave={() => setFeatures(false)}
			className={cn(
				"bg-background fixed inset-x-0 top-0 z-50 border-b transition-[right,border-color] duration-300",
				scrolled || features || menu ? "border-border shadow-2xl shadow-ink/5" : "border-transparent",
				half && "xl:right-1/2",
			)}
		>
			<nav
				className={cn(
					"mx-auto flex h-18 max-w-7xl items-center gap-10 px-6 sm:px-10",
					half && "xl:gap-4 xl:px-8 2xl:gap-8 2xl:px-20",
				)}
				aria-label="Navigation principale"
			>
				<Link href="/" aria-label="Cabinova, accueil" className="shrink-0">
					<Logo />
				</Link>
				<ul className="text-foreground hidden items-center gap-0.5 text-[15px] font-semibold lg:flex">
					{NAV.map((item) =>
						item.href === "/fonctionnalites" ? (
							<li key={item.href}>
								<button
									type="button"
									aria-expanded={features}
									aria-controls="features-menu"
									onMouseEnter={() => setFeatures(true)}
									onClick={() => setFeatures((f) => !f)}
									className={cn(
										"hover:bg-muted flex items-center gap-1 rounded-full px-2 py-1.5 whitespace-nowrap transition-colors",
										features && "bg-muted",
									)}
								>
									{item.label}
									<IconChevronDown
										className={cn(
											"size-3.5 transition-transform duration-200",
											features && "rotate-180",
										)}
									/>
								</button>
							</li>
						) : (
							<li key={item.href} onMouseEnter={() => setFeatures(false)}>
								<Link
									href={item.href}
									className="hover:bg-muted hover:text-foreground rounded-full px-2 py-1.5 whitespace-nowrap transition-colors"
								>
									{item.label}
								</Link>
							</li>
						),
					)}
				</ul>
				<div className="ms-auto flex items-center gap-5">
					<a
						href={demoHref}
						className="btn-3d bg-primary text-primary-foreground hidden h-10 items-center px-4 text-sm font-semibold whitespace-nowrap sm:flex 2xl:px-5"
					>
						Démo gratuite
					</a>
					<button
						type="button"
						className="hover:bg-muted flex size-9 items-center justify-center rounded-full lg:hidden"
						aria-label={menu ? "Fermer le menu" : "Ouvrir le menu"}
						aria-expanded={menu}
						onClick={() => setMenu((m) => !m)}
					>
						{menu ? (
							<IconClose className="size-5" />
						) : (
							<IconMenu className="size-5" />
						)}
					</button>
				</div>
			</nav>
			{menu && (
				<div className="bg-background max-h-[calc(100dvh-4rem)] overflow-y-auto overscroll-contain border-t px-6 pb-5 sm:px-10 lg:hidden">
					<ul className="grid gap-1 py-3">
						{NAV.map((item) =>
							item.href === "/fonctionnalites" ? (
								<li key={item.href}>
									<details className="group">
										<summary className="hover:bg-muted flex cursor-pointer list-none items-center justify-between rounded-lg px-3 py-2 text-sm [&::-webkit-details-marker]:hidden">
											{item.label}
											<IconChevronDown className="size-3.5 transition-transform group-open:rotate-180" />
										</summary>
										<div className="grid gap-4 px-3 pt-2 pb-3">
											{FEATURE_MENU.map((group) => (
												<div key={group.title}>
													<p className="text-muted-foreground text-[11px] font-semibold tracking-[0.08em] uppercase">
														{group.title}
													</p>
													<ul className="mt-1.5 grid">
														{group.links.map((link) => (
															<li key={link.slug}>
																<Link
																	href={featureHref(link.slug)}
																	onClick={() => setMenu(false)}
																	className="hover:text-primary block py-1.5 text-sm"
																>
																	{link.label}
																</Link>
															</li>
														))}
													</ul>
												</div>
											))}
										</div>
									</details>
								</li>
							) : (
								<li key={item.href}>
									<Link
										href={item.href}
										onClick={() => setMenu(false)}
										className="hover:bg-muted block rounded-lg px-3 py-2 text-sm"
									>
										{item.label}
									</Link>
								</li>
							),
						)}
					</ul>
					<div className="grid gap-2 sm:hidden">
						<button
							type="button"
							onClick={() => {
								setMenu(false);
								setLogin(true);
							}}
							className="btn-line flex h-10 items-center justify-center gap-1.5 text-sm font-semibold"
						>
							<IconLogin className="size-4" /> Se connecter
						</button>
						<a
							href={demoHref}
							className="btn-3d bg-primary text-primary-foreground flex h-10 items-center justify-center gap-1.5 text-sm font-semibold"
						>
							Demander une démo <IconArrowRight className="size-4" />
						</a>
					</div>
				</div>
			)}
			<AnimatePresence>
				{features && <FeaturesMenu onNavigate={() => setFeatures(false)} />}
			</AnimatePresence>
			{login && <LoginDialog onClose={() => setLogin(false)} />}
		</header>
	);
}

/** Each cabinet has its own address: ask for it, then go there. */
export function LoginDialog({ onClose }: { onClose: () => void }) {
	const [value, setValue] = useState("");
	const [error, setError] = useState<string | null>(null);
	const input = useRef<HTMLInputElement>(null);

	useEffect(() => {
		input.current?.focus();
		const onKey = (e: KeyboardEvent) => e.key === "Escape" && onClose();
		window.addEventListener("keydown", onKey);
		return () => window.removeEventListener("keydown", onKey);
	}, [onClose]);

	const go = (e: React.FormEvent) => {
		e.preventDefault();
		const subdomain = value
			.trim()
			.toLowerCase()
			.replace(/^https?:\/\//, "")
			.split(".")[0];
		if (!/^[a-z0-9](?:[a-z0-9-]{0,61}[a-z0-9])?$/.test(subdomain)) {
			return setError(
				"Saisissez l’adresse de votre cabinet, par exemple « atlas ».",
			);
		}
		// Another site (the cabinet's own address), not a page of this app.
		// eslint-disable-next-line @next/next/no-location-assign-relative-destination
		window.location.href = `${clinicUrl(subdomain)}/login`;
	};

	return (
		<div
			className="fixed inset-0 z-50 flex items-start justify-center bg-black/40 px-4 pt-[18vh] backdrop-blur-sm"
			onClick={onClose}
		>
			<div
				role="dialog"
				aria-modal="true"
				aria-labelledby="login-title"
				className="bg-card text-foreground w-full max-w-md rounded-2xl border p-6 shadow-2xl"
				onClick={(e) => e.stopPropagation()}
			>
				<div className="mb-4 flex items-start justify-between gap-3">
					<div>
						<h2 id="login-title" className="text-lg font-semibold">
							Accéder à mon cabinet
						</h2>
						<p className="text-muted-foreground mt-1 text-sm">
							Chaque cabinet a sa propre adresse Cabinova.
						</p>
					</div>
					<button
						type="button"
						onClick={onClose}
						className="hover:bg-muted rounded-full p-1.5"
						aria-label="Fermer"
					>
						<IconClose className="size-4" />
					</button>
				</div>
				<form onSubmit={go} className="grid gap-3">
					<label htmlFor="cabinet-address" className="text-sm font-medium">
						Adresse du cabinet
					</label>
					<div
						className={cn(
							"focus-within:ring-primary/30 flex items-center overflow-hidden rounded-xl border focus-within:ring-4",
							error && "border-red-500",
						)}
					>
						<input
							ref={input}
							id="cabinet-address"
							value={value}
							onChange={(e) => {
								setValue(e.target.value);
								setError(null);
							}}
							placeholder="atlas"
							autoComplete="off"
							autoCapitalize="none"
							spellCheck={false}
							className="h-11 min-w-0 flex-1 bg-transparent px-3 outline-none"
						/>
						<span className="text-muted-foreground bg-muted flex h-11 items-center border-s px-3 text-sm">
							.{TENANT_BASE_DOMAIN}
						</span>
					</div>
					{error && (
						<p className="text-sm text-red-600 dark:text-red-400">{error}</p>
					)}
					<button
						type="submit"
						className="btn-3d bg-primary text-primary-foreground mt-1 flex h-11 items-center justify-center gap-1.5 font-semibold"
					>
						Continuer <IconArrowRight className="size-4" />
					</button>
				</form>
			</div>
		</div>
	);
}
