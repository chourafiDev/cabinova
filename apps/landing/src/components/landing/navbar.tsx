"use client";

import Link from "next/link";
import { useEffect, useRef, useState } from "react";
import {
	IconArrowRight,
	IconClose,
	IconLogin,
	IconMenu,
} from "@/components/icons";
import { clinicUrl, demoHref, NAV, TENANT_BASE_DOMAIN } from "@/lib/site";
import { cn } from "@/lib/utils";
import { Logo } from "./logo";

/**
 * Sticky top bar: sections, sign-in to one's cabinet, the demo request.
 * `overPhoto`: the page opens on the hero photo, so before scrolling the
 * actions sit in white over it. Other pages (legal pages) keep them plum.
 */
export function Navbar({ overPhoto = true }: { overPhoto?: boolean }) {
	const [scrolled, setScrolled] = useState(false);
	const [menu, setMenu] = useState(false);
	const [login, setLogin] = useState(false);
	// The floating pill once the page scrolls (or the menu opens); flat over the hero before.
	const floating = scrolled || menu;
	const onPhoto = overPhoto && !floating;

	useEffect(() => {
		const onScroll = () => setScrolled(window.scrollY > 8);
		onScroll();
		window.addEventListener("scroll", onScroll, { passive: true });
		return () => window.removeEventListener("scroll", onScroll);
	}, []);

	return (
		<header className="fixed inset-x-0 top-0 z-50 px-3 pt-1 sm:px-4">
			<nav
				className={cn(
					"mx-auto flex h-14 items-center gap-6 rounded-lg border border-foreground/5 px-3 transition-all duration-300 sm:px-2",
					floating
						? "bg-background/80 max-w-7xl shadow-lg shadow-black/5 backdrop-blur-xl"
						: // Over the hero: logo and sections above the white half, actions above the photo.
							"max-w-none border-transparent lg:grid lg:grid-cols-2 lg:px-11 xl:px-16",
				)}
				aria-label="Navigation principale"
			>
				<div className="flex min-w-0 items-center gap-20 lg:flex-1 2xl:gap-8">
					<a
						href="#"
						aria-label="Cabinova, retour en haut"
						className="shrink-0"
					>
						<Logo />
					</a>
					<ul
						className={cn(
							"text-foreground font-semibold hidden flex-1 items-center lg:flex",
							floating ? "justify-center" : "justify-start",
						)}
					>
						{NAV.map((item) => (
							<li key={item.href}>
								<Link
									href={item.href}
									className="hover:bg-muted hover:text-foreground rounded-full px-3 py-1.5 whitespace-nowrap transition-colors"
								>
									{item.label}
								</Link>
							</li>
						))}
					</ul>
				</div>
				<div className={cn("ms-auto flex items-center gap-2 mb-1", onPhoto && "lg:text-white")}>
					<a
						href={demoHref}
						className={cn(
							"btn-3d hidden h-10 items-center px-5 text-sm font-semibold whitespace-nowrap sm:flex",
							onPhoto
								? "bg-primary text-primary-foreground lg:text-ink lg:bg-white lg:[--btn-edge:color-mix(in_oklab,var(--brand)_35%,#be95c4_30%)]"
								: "bg-primary text-primary-foreground",
						)}
					>
						Demander une démo
					</a>
					<button
						type="button"
						className={cn(
							"hover:bg-muted flex size-9 items-center justify-center rounded-full lg:hidden",
							onPhoto && "lg:hover:bg-white/10",
						)}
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
				<div className="bg-background/95 mx-auto mt-2 max-w-6xl rounded-3xl border px-4 pb-4 shadow-lg backdrop-blur-xl lg:hidden">
					<ul className="grid gap-1 py-3">
						{NAV.map((item) => (
							<li key={item.href}>
								<Link
									href={item.href}
									onClick={() => setMenu(false)}
									className="hover:bg-muted block rounded-lg px-3 py-2 text-sm"
								>
									{item.label}
								</Link>
							</li>
						))}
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
