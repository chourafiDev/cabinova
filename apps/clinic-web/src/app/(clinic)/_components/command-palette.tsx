"use client";

import { ArchivedBadge } from "@/components/archived-badge";
import { HEADER_CONTROL } from "./header-style";
import { openQuickBooking } from "@/components/quick-booking";
import { keepPreviousData, useQuery } from "@tanstack/react-query";
import { usePatientHref } from "@/lib/use-patient-href";
import { useTranslations } from "next-intl";
import { useTheme } from "next-themes";
import { usePathname, useRouter } from "next/navigation";
import { useEffect, useState } from "react";
import {
	type AppIcon,
	IconCalendarAdd,
	IconCompass,
	IconKeyboard,
	IconLocation,
	IconLogout,
	IconMonitor,
	IconMoon,
	IconSearch,
	IconSpinner,
	IconSun,
	IconSupport,
	IconUsers,
} from "@/components/icons";
import { Kbd, SHORTCUTS_HELP_EVENT, useModifierLabel } from "@/components/keyboard-shortcuts";
import { Button } from "@/components/ui/button";
import { can } from "@/lib/permissions";
import { cn } from "@/lib/utils";
import {
	Command,
	CommandDialog,
	CommandEmpty,
	CommandGroup,
	CommandInput,
	CommandItem,
	CommandList,
	CommandShortcut,
} from "@/components/ui/command";
import { NoShowBadge } from "@/components/no-show-badge";
import { useDebouncedCallback } from "@/hooks/use-debounced-callback";
import { api } from "@/lib/api-client";
import { formatFileNumber, formatPhone, fullName, type PatientsPage } from "@/lib/patients";
import type { ClinicSession } from "@/lib/session";
import { spaceLabel, switchSpace } from "@/lib/spaces";
import { allNavItems, visibleNavItems } from "./nav";
import { TOUR_REPLAY_HREF } from "./tour/product-tour";
import { DOCK_SOLID } from "./dock-style";
import { useCurrentUser } from "@/components/current-user";

type Action = { id: string; label: string; icon: AppIcon; keywords?: string; run: () => void };

/** Accent- and case-insensitive: "parametres" finds "Paramètres". */
const fold = (text: string) =>
	text
		.normalize("NFD")
		.replace(/\p{Diacritic}/gu, "")
		.toLowerCase();

/**
 * Command palette of the clinic app (⌘K / Ctrl+K or "/"): find a patient
 * (name, phone, CIN or file number, from 2 characters), jump to a page or
 * run an action — theme, product tour, shortcuts, support, sign out.
 */
export function CommandPalette({
	spaces,
	variant = "bar",
}: {
	spaces: ClinicSession["spaces"];
	/** "bar": the search field of the header; "icon": a floating button like Inbox and Accueil (the dossier, which has no app header). */
	variant?: "bar" | "icon";
}) {
	const patientHref = usePatientHref();
	const router = useRouter();
	const user = useCurrentUser();
	const pathname = usePathname();
	const { setTheme } = useTheme();
	const modifier = useModifierLabel();
	const [open, setOpen] = useState(false);
	const [input, setInput] = useState("");
	// The patient search follows the input a moment later (server-side).
	const [search, setSearch] = useState("");
	const setSearchDebounced = useDebouncedCallback(setSearch, 250);
	const t = useTranslations("common.palette");
	const tn = useTranslations("nav.items");
	const tc = useTranslations("common");

	useEffect(() => {
		const onKey = (e: KeyboardEvent) => {
			if (e.key.toLowerCase() === "k" && (e.metaKey || e.ctrlKey)) {
				e.preventDefault();
				setOpen((o) => !o);
				return;
			}
			const target = e.target as HTMLElement | null;
			const typing = target?.closest("input, textarea, select, [contenteditable=true]");
			if (e.key === "/" && !typing && !e.metaKey && !e.ctrlKey && !e.altKey) {
				e.preventDefault();
				setOpen(true);
			}
		};
		document.addEventListener("keydown", onKey);
		return () => document.removeEventListener("keydown", onKey);
	}, []);

	function go(href: string) {
		setOpen(false);
		router.push(href);
	}
	function pick(run: () => void) {
		setOpen(false);
		run();
	}
	async function signOut() {
		await api("/auth/logout", { method: "POST" }).catch(() => {});
		router.replace("/login");
		router.refresh();
	}

	const spaceActions: Action[] = (spaces?.spaces ?? [])
		.filter((s) => s.id !== spaces?.current.id)
		.map((s) => ({
			id: `space-${s.id}`,
			label: t("goToSpace", { space: spaceLabel(s) }),
			icon: IconLocation,
			keywords: "changer espace site succursale",
			run: () =>
				pick(async () => {
					const href = await switchSpace(s.id, pathname);
					router.push(href);
					router.refresh();
				}),
		}));
	const actions: Action[] = [
		// A patient calls: the booking opens over this page.
		...(can(user, "agenda")
			? [{ id: "book", label: tc("quickBooking.palette"), icon: IconCalendarAdd, keywords: "rendez-vous rdv appel téléphone réserver ajouter", run: () => pick(() => openQuickBooking()) }]
			: []),
		...spaceActions,
		{ id: "tour", label: t("tour"), icon: IconCompass, keywords: "aide découvrir tutoriel", run: () => go(TOUR_REPLAY_HREF) },
		{ id: "theme-light", label: t("themeLight"), icon: IconSun, keywords: "apparence mode jour", run: () => pick(() => setTheme("light")) },
		{ id: "theme-dark", label: t("themeDark"), icon: IconMoon, keywords: "apparence mode nuit dark", run: () => pick(() => setTheme("dark")) },
		{ id: "theme-system", label: t("themeSystem"), icon: IconMonitor, keywords: "apparence automatique", run: () => pick(() => setTheme("system")) },
		{ id: "shortcuts", label: t("shortcuts"), icon: IconKeyboard, keywords: "aide touches clavier", run: () => pick(() => window.dispatchEvent(new Event(SHORTCUTS_HELP_EVENT))) },
		{ id: "support", label: tc("support"), icon: IconSupport, keywords: "aide question problème", run: () => pick(() => (window.location.href = "mailto:support@cabinova.ma")) },
		{ id: "sign-out", label: t("signOut"), icon: IconLogout, keywords: "déconnexion quitter", run: () => pick(signOut) },
	];
	const query = search.trim();
	const searching = open && query.length >= 2;
	const { data: found, isFetching } = useQuery({
		queryKey: ["palette-patients", query],
		queryFn: () => api<PatientsPage>(`/patients?${new URLSearchParams({ perPage: "6", search: query })}`),
		enabled: searching,
		placeholderData: keepPreviousData,
	});
	const patients = searching && input.trim().length >= 2 ? (found?.data ?? []) : [];
	const term = fold(input.trim());
	const pages = visibleNavItems(allNavItems, user).filter((item) => !term || fold(tn(item.key)).includes(term));
	const visibleActions = actions.filter((a) => !term || fold(`${a.label} ${a.keywords ?? ""}`).includes(term));

	return (
		<>
			{variant === "icon" ? (
				<Button
					onClick={() => setOpen(true)}
					className="bg-white hover:bg-white/90 px-4 [&_svg:not([class*='size-'])]:size-5"
					aria-label={t("open")}
					title={`${t("trigger")} (${modifier} K)`}
				>
					<IconSearch />
					<span>{t("label")}</span>
				</Button>
			) : (
				<button
					type="button"
					onClick={() => setOpen(true)}
					className={`flex h-9 shrink-0 items-center gap-2 px-3.5 text-sm sm:w-56 ${HEADER_CONTROL}`}
					aria-label={t("open")}
				>
					<IconSearch className="text-brand size-4 shrink-0" />
					<span className="text-muted-foreground hidden flex-1 truncate text-start sm:inline">{t("trigger")}</span>
					<kbd className="bg-muted text-muted-foreground pointer-events-none hidden h-5 items-center gap-0.5 rounded-full px-2 font-sans text-[10px] font-medium sm:inline-flex">
						{modifier} K
					</kbd>
				</button>
			)}

			<CommandDialog
				open={open}
				onOpenChange={(next) => {
					setOpen(next);
					if (!next) {
						setInput("");
						setSearch("");
					}
				}}
				title={t("title")}
				description={t("description")}
				// Near the top (like a search, not a dialog): the list grows downwards without moving the field.
				className="top-10 translate-y-0 sm:max-w-lg"
			>
				<Command shouldFilter={false}>
					<CommandInput
						value={input}
						onValueChange={(v) => {
							setInput(v);
							setSearchDebounced(v);
						}}
						placeholder={t("placeholder")}
					/>
					<CommandList className="max-h-[min(60vh,420px)]">
						<CommandEmpty>
							{searching && isFetching ? (
								<IconSpinner className="text-muted-foreground mx-auto size-4 animate-spin" />
							) : (
								t("empty", { term: input.trim() })
							)}
						</CommandEmpty>
						{patients.length > 0 && (
							<CommandGroup heading={t("patients")}>
								{patients.map((p) => (
									<CommandItem key={p.id} value={`patient-${p.id}`} onSelect={() => go(patientHref(p.id))}>
										<IconUsers className="text-muted-foreground" />
										<span className="flex min-w-0 flex-1 items-center gap-2">
											<span dir="auto" className="truncate font-medium">
												{fullName(p)}
											</span>
											<NoShowBadge count={p.noShows} />
											<ArchivedBadge archivedAt={p.archivedAt} />
										</span>
										<span className="text-muted-foreground flex shrink-0 items-center gap-2 text-xs tabular-nums">
											{p.phone && <span dir="ltr">{formatPhone(p.phone)}</span>}
											<span>{formatFileNumber(p.fileNumber)}</span>
										</span>
									</CommandItem>
								))}
							</CommandGroup>
						)}
						{pages.length > 0 && (
							<CommandGroup heading={t("pages")}>
								{pages.map((item) => (
									<CommandItem key={item.href} value={`page-${item.href}`} onSelect={() => go(item.href)}>
										<item.icon className="text-muted-foreground" />
										{tn(item.key)}
										{item.shortcut && (
											<CommandShortcut className="flex gap-1">
												<Kbd>G</Kbd>
												<Kbd>{item.shortcut.toUpperCase()}</Kbd>
											</CommandShortcut>
										)}
									</CommandItem>
								))}
							</CommandGroup>
						)}
						{visibleActions.length > 0 && (
							<CommandGroup heading={t("actions")}>
								{visibleActions.map((a) => (
									<CommandItem key={a.id} value={`action-${a.id}`} onSelect={a.run}>
										<a.icon className="text-muted-foreground" />
										{a.label}
									</CommandItem>
								))}
							</CommandGroup>
						)}
					</CommandList>
					<div className="text-muted-foreground flex items-center gap-3 border-t px-3 py-2 text-[11px]">
						<span>
							<kbd className="font-mono">↑↓</kbd> {t("navigate")}
						</span>
						<span>
							<kbd className="font-mono">↵</kbd> {t("select")}
						</span>
						<span>
							<kbd className="font-mono">{t("escape")}</kbd> {t("dismiss")}
						</span>
					</div>
				</Command>
			</CommandDialog>
		</>
	);
}
