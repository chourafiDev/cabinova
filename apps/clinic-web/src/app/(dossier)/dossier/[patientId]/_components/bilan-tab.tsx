"use client";

import { FRAME, FRAME_HEADER, SHEET } from "@/components/panel";
import { moroccoDay } from "@cabinova/morocco-time";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { useTranslations } from "next-intl";
import { useEffect, useRef, useState } from "react";
import { toast } from "sonner";
import { DatePicker } from "@/components/date-picker";
import {
	IconCheck,
	IconChevronLeft,
	IconChevronRight,
	IconChart,
	IconChevronsUpDown,
	IconLab,
	IconPlus,
	IconSearch,
	IconSpinner,
	IconTable,
	IconTrash,
} from "@/components/icons";
import { Button } from "@/components/ui/button";
import { Command, CommandEmpty, CommandGroup, CommandInput, CommandItem, CommandList } from "@/components/ui/command";
import { Input } from "@/components/ui/input";
import { Popover, PopoverContent, PopoverTrigger } from "@/components/ui/popover";
import { Skeleton } from "@/components/ui/skeleton";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { api } from "@/lib/api-client";
import { useCurrentUser } from "@/components/current-user";
import { can } from "@/lib/permissions";
import {
	byCatalogOrder,
	foldLab,
	LAB_CATALOG,
	labNumeric as numeric,
	type LabResult,
	labResultsKey,
	type LabTest,
} from "@/lib/lab-results";
import { useFormat } from "@/lib/use-format";
import { cn } from "@/lib/utils";
import { BilanCharts } from "./bilan-charts";

type View = "table" | "charts";

/**
 * Bilan: the analyses the patient had done elsewhere, kept across visits.
 * A test from the catalog, its value and the day of the analysis, then all of
 * them as a grid (a row per test, a column per date) or as a curve per test. (Bilan biologique,
 * the analyses the doctor asks for, is another tab.)
 */
export function BilanTab({ patientId, appointmentId }: { patientId: string; appointmentId: string | null }) {
	const t = useTranslations("dossier.bilan");
	const results = useQuery({
		queryKey: labResultsKey(patientId),
		queryFn: () => api<LabResult[]>(`/patients/${patientId}/lab-results`),
	});
	const [view, setView] = useState<View>("table");

	return (
		// grid-cols-1 (minmax(0,1fr)): a wide results table scrolls inside its box instead of widening the tab.
		<div className="grid grid-cols-1 gap-4">
			<section className={FRAME}>
				<header className={cn(FRAME_HEADER, "justify-start gap-2")}>
					<span className="bg-primary/10 text-primary flex size-6 items-center justify-center rounded-md">
						<IconLab className="size-3.5" />
					</span>
					<h2 className="text-sm font-medium">{t("add")}</h2>
				</header>
				<div className={cn(SHEET, "grid grid-cols-1 p-4")}>
					<AddResult patientId={patientId} appointmentId={appointmentId} />
				</div>
			</section>

			<section className={cn(FRAME, "grid grid-cols-1")} aria-label={t("title")}>
				<Tabs value={view} onValueChange={(v) => setView(v as View)} className="min-w-0 gap-1">
				<div className={FRAME_HEADER}>
					<h2 className="flex items-center gap-2 text-sm font-medium">
						{t("title")}
						{!!results.data?.length && (
							<span className="text-muted-foreground font-normal tabular-nums">{results.data.length}</span>
						)}
					</h2>
					<TabsList className="h-8">
						<TabsTrigger value="table" className="gap-1.5 px-3 text-xs">
							<IconTable className="size-3.5" /> {t("views.table")}
						</TabsTrigger>
						<TabsTrigger value="charts" className="gap-1.5 px-3 text-xs">
							<IconChart className="size-3.5" /> {t("views.charts")}
						</TabsTrigger>
					</TabsList>
				</div>
				{results.isPending ? (
					<Skeleton className="h-32 rounded-lg" />
				) : results.isError ? (
					<p className={cn(SHEET, "text-destructive p-4 text-sm")}>{t("loadError")}</p>
				) : results.data.length === 0 ? (
					<p className={cn(SHEET, "text-muted-foreground py-8 text-center text-sm")}>{t("empty")}</p>
				) : (
					<>
						<TabsContent value="table">
							<ResultsGrid patientId={patientId} appointmentId={appointmentId} results={results.data} />
						</TabsContent>
						<TabsContent value="charts">
							<BilanCharts results={results.data} />
						</TabsContent>
					</>
				)}
				</Tabs>
			</section>
		</div>
	);
}

type Row = { test: LabTest; value: string };

/**
 * A lab report at once: one day, the tests ticked in one list (it stays open
 * while ticking), then a value per test (with the catalog's unit). Enter goes
 * to the next value, and one button saves them all.
 */
/** Also in Salle d'attente › Bilan, where the desk enters the results the patient brought. */
export function AddResult({
	patientId,
	appointmentId,
	onAdded,
}: {
	patientId: string;
	appointmentId: string | null;
	onAdded?: (results: LabResult[]) => void;
}) {
	const t = useTranslations("dossier.bilan");
	const queryClient = useQueryClient();
	const today = moroccoDay();
	const [rows, setRows] = useState<Row[]>([]);
	const [takenOn, setTakenOn] = useState(today);
	const [error, setError] = useState<string | null>(null);
	const [saving, setSaving] = useState(false);
	const valueInputs = useRef(new Map<string, HTMLInputElement>());

	const selected = new Set(rows.map((r) => r.test.name));

	const toggle = (test: LabTest) => {
		setError(null);
		setRows((all) =>
			all.some((r) => r.test.name === test.name) ? all.filter((r) => r.test.name !== test.name) : [...all, { test, value: "" }],
		);
	};
	const setValue = (name: string, value: string) => {
		setError(null);
		setRows((all) => all.map((r) => (r.test.name === name ? { ...r, value } : r)));
	};
	// Once the list closes, straight to the first value still empty.
	const focusFirstEmpty = () =>
		requestAnimationFrame(() => {
			const first = rows.find((r) => !r.value.trim());
			if (first) valueInputs.current.get(first.test.name)?.focus();
		});

	const add = async (e: React.FormEvent) => {
		e.preventDefault();
		if (rows.length === 0) return setError(t("chooseTest"));
		if (rows.some((r) => !r.value.trim())) return setError(t("enterValues"));
		if (!takenOn || takenOn > today) return setError(t("dateError"));
		setSaving(true);
		setError(null);
		const outcomes = await Promise.allSettled(
			rows.map((r) =>
				api<LabResult>(`/patients/${patientId}/lab-results`, {
					method: "POST",
					body: JSON.stringify({
						name: r.test.name,
						unit: r.test.unit,
						value: r.value.trim(),
						takenOn,
						...(appointmentId && { appointmentId }),
					}),
				}),
			),
		);
		const saved = new Set(rows.filter((_, i) => outcomes[i].status === "fulfilled").map((r) => r.test.name));
		const failed = outcomes.find((o): o is PromiseRejectedResult => o.status === "rejected");
		if (saved.size) {
			toast.success(saved.size === 1 ? t("added", { name: [...saved][0] }) : t("addedMany", { count: saved.size }));
			void queryClient.invalidateQueries({ queryKey: labResultsKey(patientId) });
			onAdded?.(outcomes.flatMap((o) => (o.status === "fulfilled" ? [o.value] : [])));
		}
		// The saved lines go; a failed one stays to try again. The day is kept.
		setRows((all) => all.filter((r) => !saved.has(r.test.name)));
		if (failed) setError(failed.reason instanceof Error ? failed.reason.message : t("saveError"));
		setSaving(false);
	};

	return (
		<form onSubmit={add} className="grid gap-3">
			<div className="grid gap-2 sm:grid-cols-[minmax(0,1fr)_14rem]">
				<TestPicker selected={selected} onToggle={toggle} onClose={focusFirstEmpty} />
				<DatePicker value={takenOn} onChange={setTakenOn} max={today} years className="h-9" />
			</div>
			{rows.length > 0 && (
				<ul className="grid gap-2 sm:grid-cols-2">
					{rows.map((row, i) => (
						<li key={row.test.name} className="bg-muted/40 flex items-center gap-2 rounded-lg border py-1 ps-3 pe-1">
							<span className="min-w-0 flex-1 truncate text-sm font-medium" title={row.test.name}>
								{row.test.name}
							</span>
							<div className="relative w-36 shrink-0">
								<Input
									ref={(el) => {
										if (el) valueInputs.current.set(row.test.name, el);
										else valueInputs.current.delete(row.test.name);
									}}
									value={row.value}
									onChange={(e) => setValue(row.test.name, e.target.value)}
									onKeyDown={(e) => {
										// Enter goes to the next value; on the last one it saves.
										const next = rows[i + 1];
										if (e.key === "Enter" && next) {
											e.preventDefault();
											valueInputs.current.get(next.test.name)?.focus();
										}
									}}
									maxLength={60}
									placeholder={t("valuePlaceholder")}
									aria-label={t("valueOf", { name: row.test.name })}
									className={cn("bg-background h-8 tabular-nums", row.test.unit && "pe-14")}
								/>
								{row.test.unit && (
									<span className="text-muted-foreground pointer-events-none absolute end-2.5 top-1/2 max-w-12 -translate-y-1/2 truncate text-xs">
										{row.test.unit}
									</span>
								)}
							</div>
							<Button
								type="button"
								variant="ghost"
								size="icon-sm"
								aria-label={t("removeTest", { name: row.test.name })}
								onClick={() => toggle(row.test)}
								className="text-muted-foreground"
							>
								<IconTrash />
							</Button>
						</li>
					))}
				</ul>
			)}
			<div className="flex flex-wrap items-center justify-between gap-2">
				{error ? <p className="text-destructive text-xs">{error}</p> : <p className="text-muted-foreground text-xs">{t("rowsHint")}</p>}
				<Button type="submit" disabled={saving || rows.length === 0} className="ms-auto">
					{saving ? <IconSpinner className="animate-spin" /> : <IconPlus />}{" "}
					{rows.length > 1 ? t("addMany", { count: rows.length }) : t("addButton")}
				</Button>
			</div>
		</form>
	);
}

/** The cabinet's own analyses (GET /lab-tests), beside the built-in list. */
type CustomTest = LabTest & { id: string };
const LAB_TESTS_KEY = ["lab-tests"];

/**
 * The catalog, searched by name or other words ("nfs", "tgo"), grouped as on
 * a lab report, then the cabinet's own (« Mes bilans »). Several tests are
 * ticked in one go: the list stays open. A doctor adds a missing one from
 * the search (« Ajouter « … » »): its name and usual unit.
 */
function TestPicker({
	selected,
	onToggle,
	onClose,
}: {
	selected: Set<string>;
	onToggle: (test: LabTest) => void;
	onClose?: () => void;
}) {
	const t = useTranslations("dossier.bilan");
	const medical = can(useCurrentUser(), "medical");
	const queryClient = useQueryClient();
	const [open, setOpen] = useState(false);
	const [search, setSearch] = useState("");
	// The new test's form, in place of the list: its name and unit.
	const [draft, setDraft] = useState<{ name: string; unit: string } | null>(null);
	const [saving, setSaving] = useState(false);
	const custom = useQuery({ queryKey: LAB_TESTS_KEY, queryFn: () => api<CustomTest[]>("/lab-tests") });
	const mine = custom.data ?? [];

	const typed = search.trim().replace(/\s+/g, " ");
	// A name already in either list (accents and case aside) is picked, not added again.
	const known = [...LAB_CATALOG.flatMap((g) => g.tests), ...mine];
	const exact = typed ? known.find((test) => foldLab(test.name) === foldLab(typed)) : undefined;

	const close = () => {
		setOpen(false);
		setDraft(null);
		onClose?.();
	};
	const save = async () => {
		if (!draft || draft.name.trim().length < 2) return;
		const same = known.find((test) => foldLab(test.name) === foldLab(draft.name.trim()));
		if (same) {
			if (!selected.has(same.name)) onToggle(same);
			setDraft(null);
			setSearch("");
			return;
		}
		setSaving(true);
		try {
			const added = await api<CustomTest>("/lab-tests", {
				method: "POST",
				body: JSON.stringify({ name: draft.name, unit: draft.unit.trim() || null }),
			});
			queryClient.setQueryData<CustomTest[]>(LAB_TESTS_KEY, (list = []) =>
				[...list.filter((x) => x.id !== added.id), added].sort((a, b) => a.name.localeCompare(b.name)),
			);
			onToggle(added);
			setDraft(null);
			setSearch("");
			toast.success(t("testAdded"));
		} catch (err) {
			toast.error(err instanceof Error ? err.message : t("testAddFailed"));
		} finally {
			setSaving(false);
		}
	};
	const remove = async (test: CustomTest) => {
		try {
			await api(`/lab-tests/${test.id}`, { method: "DELETE" });
			queryClient.setQueryData<CustomTest[]>(LAB_TESTS_KEY, (list = []) => list.filter((x) => x.id !== test.id));
			toast.success(t("testRemoved"));
		} catch (err) {
			toast.error(err instanceof Error ? err.message : t("testAddFailed"));
		}
	};

	const item = (test: LabTest, group: string, removable?: CustomTest) => {
		const on = selected.has(test.name);
		return (
			<CommandItem
				key={test.name}
				value={test.name}
				keywords={[group, test.keywords ?? ""]}
				onSelect={() => onToggle(test)}
				aria-selected={on}
				className="group/test"
			>
				<span
					className={cn(
						"flex size-4 shrink-0 items-center justify-center rounded-[4px] border",
						on ? "bg-primary border-primary text-primary-foreground" : "border-input",
					)}
					aria-hidden
				>
					{on && <IconCheck className="size-3" />}
				</span>
				<span className="min-w-0 flex-1 truncate">{test.name}</span>
				{test.unit && <span className="text-muted-foreground text-xs">{test.unit}</span>}
				{removable && medical && (
					<button
						type="button"
						aria-label={t("removeCustom", { name: test.name })}
						title={t("removeCustom", { name: test.name })}
						className="text-muted-foreground hover:text-destructive -me-1 rounded p-0.5 opacity-0 group-hover/test:opacity-100 group-data-[selected=true]/test:opacity-100 focus-visible:opacity-100"
						onPointerDown={(e) => e.preventDefault()}
						onClick={(e) => {
							e.stopPropagation();
							void remove(removable);
						}}
					>
						<IconTrash className="size-3.5" />
					</button>
				)}
			</CommandItem>
		);
	};

	return (
		<Popover
			open={open}
			onOpenChange={(next) => {
				if (next) setOpen(true);
				else close();
			}}
		>
			<PopoverTrigger asChild>
				<Button
					type="button"
					variant="outline"
					role="combobox"
					aria-expanded={open}
					aria-label={t("test")}
					className={cn("w-full justify-between font-normal", !selected.size && "text-muted-foreground")}
				>
					<span className="truncate">{selected.size ? t("testsChosen", { count: selected.size }) : t("testPlaceholder")}</span>
					<IconChevronsUpDown className="size-4 shrink-0 opacity-50" />
				</Button>
			</PopoverTrigger>
			<PopoverContent
				className="w-(--radix-popover-trigger-width) min-w-72 p-0"
				align="start"
				// The value fields get the focus, not the button.
				onCloseAutoFocus={(e) => selected.size && e.preventDefault()}
			>
				{draft ? (
					<form
						className="grid gap-3 p-3"
						onSubmit={(e) => {
							e.preventDefault();
							e.stopPropagation();
							void save();
						}}
						onKeyDown={(e) => {
							// Escape goes back to the list, not out of the popover.
							if (e.key === "Escape") {
								e.preventDefault();
								e.stopPropagation();
								setDraft(null);
							}
						}}
					>
						<p className="text-sm font-medium">{t("newTest")}</p>
						<div className="grid grid-cols-[1fr_8rem] gap-2">
							<label className="grid gap-1.5 text-xs font-medium">
								{t("newTestName")}
								<Input
									autoFocus
									value={draft.name}
									maxLength={120}
									onChange={(e) => setDraft({ ...draft, name: e.target.value })}
								/>
							</label>
							<label className="grid gap-1.5 text-xs font-medium">
								{t("newTestUnit")}
								<Input
									value={draft.unit}
									maxLength={20}
									onChange={(e) => setDraft({ ...draft, unit: e.target.value })}
								/>
							</label>
						</div>
						<p className="text-muted-foreground text-xs">{t("newTestHint")}</p>
						<div className="flex justify-end gap-2">
							<Button type="button" variant="ghost" size="sm" onClick={() => setDraft(null)}>
								{t("cancel")}
							</Button>
							<Button type="submit" size="sm" disabled={saving || draft.name.trim().length < 2}>
								{saving ? <IconSpinner className="animate-spin" /> : <IconPlus />} {t("newTestSave")}
							</Button>
						</div>
					</form>
				) : (
					<>
						{/* Contains, accents aside: "lipase" shouldn't match "Glycémie postprandiale" letter by letter. */}
						<Command
							filter={(value, query, keywords) =>
								value.startsWith("__add__") ||
								foldLab(`${value} ${keywords?.join(" ") ?? ""}`).includes(foldLab(query.trim()))
									? 1
									: 0
							}
						>
							<CommandInput placeholder={t("search")} value={search} onValueChange={setSearch} />
							<CommandList className="max-h-72">
								{!(medical && typed.length >= 2 && !exact) && <CommandEmpty>{t("noTest")}</CommandEmpty>}
								{LAB_CATALOG.map(({ group, tests }) => (
									<CommandGroup key={group} heading={group}>
										{tests.map((test) => item(test, group))}
									</CommandGroup>
								))}
								{mine.length > 0 && (
									<CommandGroup heading={t("myTests")}>
										{mine.map((test) => item(test, t("myTests"), test))}
									</CommandGroup>
								)}
								{medical && typed.length >= 2 && !exact && (
									<CommandGroup forceMount>
										<CommandItem
											forceMount
											value={`__add__${typed}`}
											onSelect={() => setDraft({ name: typed, unit: "" })}
											className="text-primary"
										>
											<IconPlus className="text-primary" />
											<span className="truncate">{t("addTest", { name: typed })}</span>
										</CommandItem>
									</CommandGroup>
								)}
							</CommandList>
						</Command>
						{selected.size > 0 && (
							<div className="flex items-center justify-between gap-2 border-t p-2">
								<span className="text-muted-foreground ps-1 text-xs">{t("testsChosen", { count: selected.size })}</span>
								<Button type="button" size="sm" onClick={close}>
									{t("done")}
								</Button>
							</div>
						)}
					</>
				)}
			</PopoverContent>
		</Popover>
	);
}

/**
 * The patient's results as a grid: a row per test (searchable, the first
 * column stays put), a column per analysis date (newest first), the value in
 * each cell with how it moved since the test's previous date. An empty cell
 * adds a value for that test and day; a filled one shows it, to delete.
 */
function ResultsGrid({
	patientId,
	appointmentId,
	results,
}: {
	patientId: string;
	appointmentId: string | null;
	results: LabResult[];
}) {
	const t = useTranslations("dossier.bilan");
	const format = useFormat();
	const [search, setSearch] = useState("");
	// The date in focus (its tile filled, its column tinted): the latest until the doctor picks another.
	const [picked, setPicked] = useState<string | null>(null);
	const scroller = useRef<HTMLDivElement>(null);
	const [edge, setEdge] = useState({ start: true, end: true });
	const measure = () => {
		const el = scroller.current;
		if (!el) return;
		const left = Math.abs(el.scrollLeft);
		setEdge({ start: left < 4, end: left + el.clientWidth >= el.scrollWidth - 4 });
	};
	useEffect(() => {
		measure();
		window.addEventListener("resize", measure);
		return () => window.removeEventListener("resize", measure);
	}, [results.length]);
	/** One step through the dates: towards the older ones, or back. */
	const step = (towardsEnd: boolean) => {
		const el = scroller.current;
		if (!el) return;
		const rtl = getComputedStyle(el).direction === "rtl";
		el.scrollBy({ left: (towardsEnd ? 1 : -1) * (rtl ? -1 : 1) * 280, behavior: "smooth" });
	};

	const dates = [...new Set(results.map((r) => r.takenOn))].sort((a, b) => b.localeCompare(a));
	const focus = picked && dates.includes(picked) ? picked : dates[0];
	const cells = new Map<string, LabResult[]>();
	const units = new Map<string, string | null>();
	for (const r of results) {
		const key = `${r.name}|${r.takenOn}`;
		cells.set(key, [...(cells.get(key) ?? []), r]);
		if (!units.has(r.name)) units.set(r.name, r.unit);
	}
	const tests = [...units.keys()].filter((name) => foldLab(name).includes(foldLab(search.trim()))).sort(byCatalogOrder);

	const scrolls = !(edge.start && edge.end);
	return (
		<div className="bg-card overflow-hidden rounded-2xl border">
			{/* Scrolls both ways; the dates and the tests stay in view. */}
			<div ref={scroller} onScroll={measure} className="max-h-[70vh] overflow-auto">
				<table className="w-full border-separate border-spacing-0 text-sm">
					<thead>
						<tr>
							<th className="bg-card sticky start-0 top-0 z-30 w-60 min-w-60 border-b px-5 pt-4 pb-3 text-start align-bottom font-normal">
								<div className="relative">
									<IconSearch className="text-muted-foreground/70 pointer-events-none absolute start-0 top-1/2 size-4 -translate-y-1/2" />
									<input
										type="search"
										value={search}
										onChange={(e) => setSearch(e.target.value)}
										placeholder={t("gridSearch")}
										aria-label={t("gridSearch")}
										className="placeholder:text-muted-foreground/60 focus:border-highlight w-full border-b border-transparent bg-transparent py-1.5 ps-6 text-sm outline-none transition-colors"
									/>
								</div>
								<p className="text-muted-foreground/70 mt-1.5 text-[11px]">{t("gridTitle", { count: tests.length })}</p>
							</th>
							{/* The dates: the one in focus a teal pill, a click focuses another. */}
							{dates.map((date) => {
								const active = date === focus;
								return (
									<th key={date} scope="col" className="bg-card sticky top-0 z-20 min-w-28 border-b px-1 pt-4 pb-3 font-normal">
										<button
											type="button"
											aria-pressed={active}
											onClick={() => setPicked(date)}
											className={cn(
												"focus-visible:ring-highlight/50 mx-auto flex w-20 flex-col items-center rounded-2xl py-2 transition-all focus-visible:ring-2 focus-visible:outline-none",
												active ? "bg-highlight text-white " : "hover:bg-muted/60",
											)}
										>
											<span
												className={cn(
													"text-[10px] font-medium tracking-[0.12em] uppercase",
													active ? "text-white/80" : "text-muted-foreground/70",
												)}
											>
												{format.date(`${date}T12:00:00`, { weekday: "short", day: undefined, month: undefined, year: undefined })}
											</span>
											<span className="text-xl leading-tight font-semibold tabular-nums">
												{format.date(`${date}T12:00:00`, { day: "numeric", month: undefined, year: undefined })}
											</span>
											<span className={cn("text-[10px] tracking-wide", active ? "text-white/80" : "text-muted-foreground/70")}>
												{format.date(`${date}T12:00:00`, { day: undefined, month: "short", year: "2-digit" })}
											</span>
										</button>
									</th>
								);
							})}
							{/* More dates than fit: a quiet arrow to go through them. */}
							{scrolls && (
								<th className="bg-card sticky end-0 top-0 z-30 w-14 min-w-14 border-b px-2 font-normal">
									<button
										type="button"
										onClick={() => step(!edge.end)}
										aria-label={edge.end ? t("newerDates") : t("olderDates")}
										title={edge.end ? t("newerDates") : t("olderDates")}
										className="text-muted-foreground hover:text-foreground hover:bg-muted focus-visible:ring-highlight/50 mx-auto flex size-9 items-center justify-center rounded-full border transition-colors focus-visible:ring-2 focus-visible:outline-none"
									>
										{edge.end ? (
											<IconChevronLeft className="size-4 rtl:rotate-180" />
										) : (
											<IconChevronRight className="size-4 rtl:rotate-180" />
										)}
									</button>
								</th>
							)}
						</tr>
					</thead>
					<tbody>
						{tests.length === 0 && (
							<tr>
								<td colSpan={dates.length + (scrolls ? 2 : 1)} className="text-muted-foreground p-10 text-center">
									{t("noMatch")}
								</td>
							</tr>
						)}
						{tests.map((name) => (
							<tr key={name} className="group/row">
								<th
									scope="row"
									className="bg-card group-hover/row:bg-muted/40 sticky start-0 z-10 border-b border-border/60 px-5 py-3.5 text-start font-normal transition-colors"
								>
									{/* A thin accent on the row being read. */}
									<span className="bg-highlight absolute inset-y-2 start-0 w-0.5 rounded-full opacity-0 transition-opacity group-hover/row:opacity-100" />
									<span className="block truncate font-medium">{name}</span>
									{units.get(name) && <span className="text-muted-foreground/70 block text-[11px]">{units.get(name)}</span>}
								</th>
								{dates.map((date, i) => {
									const here = cells.get(`${name}|${date}`);
									// The test's previous value: the next older date that has one.
									const older = dates.slice(i + 1).map((d) => cells.get(`${name}|${d}`)?.[0]).find(Boolean);
									return (
										<td
											key={date}
											className={cn(
												"group-hover/row:bg-muted/40 border-b border-border/60 px-1 py-1 text-center transition-colors",
												date === focus && "bg-highlight/[0.06]",
											)}
										>
											{here ? (
												<FilledCell patientId={patientId} results={here} older={older} />
											) : (
												<EmptyCell
													patientId={patientId}
													appointmentId={appointmentId}
													name={name}
													unit={units.get(name) ?? null}
													date={date}
												/>
											)}
										</td>
									);
								})}
								{scrolls && <td className="bg-card sticky end-0 border-b border-border/60" />}
							</tr>
						))}
					</tbody>
				</table>
			</div>
		</div>
	);
}

/** A value: on a click, its details and the delete button. */
function FilledCell({
	patientId,
	results,
	older,
}: {
	patientId: string;
	results: LabResult[];
	older: LabResult | undefined;
}) {
	const t = useTranslations("dossier.bilan");
	const format = useFormat();
	const latest = results[0];
	const now = numeric(latest.value);
	const before = older ? numeric(older.value) : null;
	const trend = now !== null && before !== null && now !== before ? (now > before ? "up" : "down") : null;

	return (
		<Popover>
			<PopoverTrigger asChild>
				<button
					type="button"
					className="hover:bg-highlight/10 focus-visible:ring-highlight/50 inline-flex items-baseline justify-center gap-1 rounded-lg px-2.5 py-1.5 font-semibold tabular-nums transition-colors focus-visible:ring-2 focus-visible:outline-none"
				>
					<span dir="ltr">{results.map((r) => r.value).join(" / ")}</span>
					{trend && (
						<span
							className={cn("text-[11px] font-bold", trend === "up" ? "text-amber-600" : "text-sky-600")}
							title={t("trend", { value: older!.value })}
							aria-label={t("trend", { value: older!.value })}
						>
							{trend === "up" ? "↑" : "↓"}
						</span>
					)}
				</button>
			</PopoverTrigger>
			<PopoverContent align="center" className="grid w-64 gap-3 p-3 text-sm">
				{results.map((r) => (
					<div key={r.id} className="grid gap-1">
						<p className="text-muted-foreground text-xs">{r.name}</p>
						<p className="text-xl font-semibold tabular-nums" dir="ltr">
							{r.value}
							{r.unit && <span className="text-muted-foreground ms-1 text-sm font-normal">{r.unit}</span>}
						</p>
						<p className="text-muted-foreground text-xs">
							{format.date(`${r.takenOn}T12:00:00`, { weekday: "long", day: "numeric", month: "long" })}
							{r.createdBy && ` · ${r.createdBy}`}
						</p>
						{older && r === latest && (
							<p className="text-muted-foreground text-xs">
								{t("previous", {
									value: `${older.value}${older.unit ? ` ${older.unit}` : ""}`,
									date: format.date(`${older.takenOn}T12:00:00`, { day: "numeric", month: "short" }),
								})}
							</p>
						)}
						<div className="flex justify-end">
							<DeleteResult patientId={patientId} result={r} />
						</div>
					</div>
				))}
			</PopoverContent>
		</Popover>
	);
}

/** No value yet for this test and day: a click adds one, right here. */
function EmptyCell({
	patientId,
	appointmentId,
	name,
	unit,
	date,
}: {
	patientId: string;
	appointmentId: string | null;
	name: string;
	unit: string | null;
	date: string;
}) {
	const t = useTranslations("dossier.bilan");
	const format = useFormat();
	const queryClient = useQueryClient();
	const [open, setOpen] = useState(false);
	const [value, setValue] = useState("");
	const [saving, setSaving] = useState(false);

	const add = async (e: React.FormEvent) => {
		e.preventDefault();
		if (!value.trim()) return;
		setSaving(true);
		try {
			await api(`/patients/${patientId}/lab-results`, {
				method: "POST",
				body: JSON.stringify({ name, unit, value: value.trim(), takenOn: date, ...(appointmentId && { appointmentId }) }),
			});
			toast.success(t("added", { name }));
			setValue("");
			setOpen(false);
			void queryClient.invalidateQueries({ queryKey: labResultsKey(patientId) });
		} catch (err) {
			toast.error(err instanceof Error ? err.message : t("saveError"));
		} finally {
			setSaving(false);
		}
	};

	return (
		<Popover open={open} onOpenChange={setOpen}>
			<PopoverTrigger asChild>
				<button
					type="button"
					aria-label={t("addHere", { name, date: format.date(`${date}T12:00:00`) })}
					className="text-highlight/0 hover:text-highlight focus-visible:text-highlight hover:bg-highlight/10 focus-visible:ring-highlight/50 inline-flex h-8 w-full items-center justify-center rounded-lg transition-colors focus-visible:ring-2 focus-visible:outline-none"
				>
					<IconPlus className="size-4" />
				</button>
			</PopoverTrigger>
			<PopoverContent align="center" className="w-64 p-3">
				<form onSubmit={add} className="grid gap-2">
					<p className="text-xs">
						<span className="font-medium">{name}</span>
						<span className="text-muted-foreground"> · {format.date(`${date}T12:00:00`, { day: "numeric", month: "short" })}</span>
					</p>
					<div className="flex gap-2">
						<div className="relative flex-1">
							<Input
								autoFocus
								value={value}
								onChange={(e) => setValue(e.target.value)}
								maxLength={60}
								placeholder={t("valuePlaceholder")}
								aria-label={t("value")}
								className={cn("h-9 tabular-nums", unit && "pe-14")}
							/>
							{unit && (
								<span className="text-muted-foreground pointer-events-none absolute end-2.5 top-1/2 max-w-12 -translate-y-1/2 truncate text-xs">
									{unit}
								</span>
							)}
						</div>
						<Button type="submit" size="icon" className="size-9" disabled={saving || !value.trim()} aria-label={t("addButton")}>
							{saving ? <IconSpinner className="animate-spin" /> : <IconCheck />}
						</Button>
					</div>
				</form>
			</PopoverContent>
		</Popover>
	);
}

/** A first click asks, a second one deletes. */
function DeleteResult({ patientId, result }: { patientId: string; result: LabResult }) {
	const t = useTranslations("dossier.bilan");
	const queryClient = useQueryClient();
	const [confirming, setConfirming] = useState(false);
	const [pending, setPending] = useState(false);

	const remove = async () => {
		setPending(true);
		try {
			await api(`/patients/${patientId}/lab-results/${result.id}`, { method: "DELETE" });
			toast.success(t("deleted", { name: result.name }));
			void queryClient.invalidateQueries({ queryKey: labResultsKey(patientId) });
		} catch (err) {
			toast.error(err instanceof Error ? err.message : t("saveError"));
		} finally {
			setPending(false);
			setConfirming(false);
		}
	};

	return confirming ? (
		<Button
			variant="destructive"
			size="icon"
			className="size-8"
			disabled={pending}
			aria-label={t("confirmDelete", { name: result.name })}
			title={t("confirmDelete", { name: result.name })}
			onClick={() => void remove()}
			onBlur={() => setConfirming(false)}
		>
			{pending ? <IconSpinner className="animate-spin" /> : <IconTrash />}
		</Button>
	) : (
		<Button
			variant="ghost"
			size="icon"
			className="text-destructive hover:text-destructive size-8"
			aria-label={t("delete", { name: result.name })}
			title={t("delete", { name: result.name })}
			onClick={() => setConfirming(true)}
		>
			<IconTrash />
		</Button>
	);
}
