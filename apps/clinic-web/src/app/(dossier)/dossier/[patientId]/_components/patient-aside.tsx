"use client";

import { FRAME, FRAME_HEADER, SHEET } from "@/components/panel";
import { useQueryClient } from "@tanstack/react-query";
import { intervalToDuration, parseISO } from "date-fns";
import { useTranslations } from "next-intl";
import { parseAsString, useQueryState } from "nuqs";
import { useState } from "react";
import { MedicalProfile } from "@/app/(clinic)/patients/_components/medical-profile-card";
import {
	type AppIcon,
	IconCalendar,
	IconCall,
	IconCheck,
	IconChevronRight,
	IconCopy,
	IconHeartPulse, IconIdCard,
	IconLocation,
	IconMail,
	IconShieldCheck
} from "@/components/icons";
import { initials } from "@/lib/format";
import { formatFileNumber, formatPhone, fullName, type PatientFile, coverageLabel } from "@/lib/patients";
import { useFormat } from "@/lib/use-format";
import { cn } from "@/lib/utils";

/** The antécédents and current treatments, editable by the doctor. */
export function MedicalCard({ patient }: { patient: PatientFile }) {
	const t = useTranslations("dossier");
	const queryClient = useQueryClient();
	return (
		<Card icon={IconHeartPulse} title={t("aside.medical")}>
			<MedicalProfile
				patientId={patient.id}
				profile={patient.medicalProfile ?? null}
				readOnly={false}
				sex={patient.sex}
				onSaved={() => void queryClient.invalidateQueries({ queryKey: ["patient", patient.id] })}
			/>
		</Card>
	);
}

/** Left column: who the patient is and how to reach them; only what the file holds. */
export function PatientAside({ patient }: { patient: PatientFile }) {
	const t = useTranslations("dossier.aside");
	// The administrative file opens over the dossier (the patients page's sheet), never away from it.
	const [, openFile] = useQueryState("patient", parseAsString.withOptions({ history: "push", scroll: false }));
	const common = useTranslations("common");
	const format = useFormat();
	const age = exactAge(patient.birthDate);

	const insurance = [patient.coverage !== "none" && coverageLabel(patient.coverage, common), patient.insurer]
		.filter(Boolean)
		.join(" · ");

	// Short values two to a row, long ones across: label above value, as on a form read back.
	const details: { label: string; icon: AppIcon; value: React.ReactNode; full?: string; wide?: boolean }[] = [
		patient.birthDate && {
			label: t("birthDate"),
			icon: IconCalendar,
			value: (
				<span className="tabular-nums">
					{format.date(`${patient.birthDate}T12:00:00`, { day: "numeric", month: "short", year: "numeric" })}
				</span>
			),
		},
		patient.cin && { label: t("cin"), icon: IconIdCard, value: <span className="font-mono">{patient.cin}</span> },
		patient.phone && {
			label: t("phone"),
			icon: IconCall,
			value: (
				<a href={`tel:${patient.phone}`} className="tabular-nums hover:underline">
					{formatPhone(patient.phone)}
				</a>
			),
		},
		patient.email && {
			label: t("email"),
			icon: IconMail,
			full: patient.email,
			value: (
				<a href={`mailto:${patient.email}`} className="hover:underline">
					{patient.email}
				</a>
			),
		},
		patient.address && { label: t("address"), icon: IconLocation, value: patient.address, full: patient.address, wide: true },
	].filter((d) => !!d);
	// An odd last short value stretches across, so the grid never leaves a hole.
	const shortCount = details.filter((d) => !d.wide).length;

	return (
		<section className={FRAME} aria-label={t("contact")}>
			<SectionHeading
				title={t("contact")}
				action={
					<button
						type="button"
						onClick={() => void openFile(patient.id)}
						className="text-primary flex items-center gap-0.5 text-xs font-medium hover:underline"
					>
						{t("adminFile")} <IconChevronRight className="size-3.5 rtl:-scale-x-100" />
					</button>
				}
			/>
			<div className={SHEET}>
				{/* Who: initials, name, then the file number, age and mutuelle as chips. */}
				<div className="bg-sidebar grid gap-2.5 px-3 py-3">
					<div className="flex min-w-0 items-center gap-3">
						<span className="flex size-10 shrink-0 items-center justify-center rounded-full bg-white/12 text-sm font-semibold text-white">
							{initials(`${patient.firstName} ${patient.lastName}`)}
						</span>
						<p className="min-w-0 truncate text-base leading-tight font-semibold text-white" title={fullName(patient)}>
							<span className="font-normal text-white/60">{t(`civility.${patient.sex}`)} </span>
							{fullName(patient)}
						</p>
					</div>
					<div className="flex flex-wrap gap-1.5">
						<CopyChip value={formatFileNumber(patient.fileNumber)} label={t("copyFileNumber")} copied={t("copied")} />
						{age && (
							<HeaderChip>{t("exactAge", { years: age.years, months: age.months, days: age.days }).trim()}</HeaderChip>
						)}
						{insurance && (
							<HeaderChip title={`${t("coverage")} · ${insurance}`}>
								<IconShieldCheck className="size-3" />
								{insurance}
							</HeaderChip>
						)}
					</div>
				</div>
				{details.length > 0 && (
					<dl className="grid grid-cols-2 gap-x-3 gap-y-3 p-3">
						{details.map((d, i) => (
							<div
								key={d.label}
								className={cn(
									"grid min-w-0 gap-0.5",
									(d.wide || (shortCount % 2 === 1 && i === shortCount - 1)) && "col-span-2",
								)}
							>
								<dt className="text-muted-foreground flex items-center gap-1 text-[11px]">
									<d.icon className="size-3 shrink-0" />
									<span className="truncate">{d.label}</span>
								</dt>
								<dd className="truncate text-sm font-medium" title={d.full}>
									{d.value}
								</dd>
							</div>
						))}
					</dl>
				)}
			</div>
		</section>
	);
}

/** A light chip on the plum header. */
function HeaderChip({ title, children }: { title?: string; children: React.ReactNode }) {
	return (
		<span
			title={title}
			className="flex max-w-full min-w-0 items-center gap-1 truncate rounded-full bg-white/12 px-2 py-0.5 text-[11px] text-white/85 tabular-nums"
		>
			{children}
		</span>
	);
}

/** The file number, copied in one click (for a phone call or a form elsewhere). */
function CopyChip({ value, label, copied }: { value: string; label: string; copied: string }) {
	const [done, setDone] = useState(false);
	return (
		<button
			type="button"
			title={done ? copied : label}
			aria-label={done ? copied : label}
			onClick={() =>
				void navigator.clipboard.writeText(value).then(() => {
					setDone(true);
					setTimeout(() => setDone(false), 1500);
				})
			}
			className="flex items-center gap-1 rounded-full bg-white/12 px-2 py-0.5 text-[11px] text-white/85 tabular-nums hover:bg-white/20"
		>
			{value}
			{done ? <IconCheck className="size-3" /> : <IconCopy className="size-3 opacity-70" />}
		</button>
	);
}

/** The card's title in its frame, with a link at the end ("Historique ›"). */
export function SectionHeading({ title, action }: { title: string; action?: React.ReactNode }) {
	return (
		<header className={FRAME_HEADER}>
			<h2 className="text-sm font-medium">{title}</h2>
			{action}
		</header>
	);
}

/** Small capitals over a value, as on the KPI cards. */
export function Eyebrow({ className, children }: { className?: string; children: React.ReactNode }) {
	return (
		<p className={cn("text-muted-foreground text-[11px] font-medium tracking-wide uppercase", className)}>{children}</p>
	);
}

/** A small card: a round icon and its label in capitals, then the content. */
export function SmallCard({
	icon: Icon,
	label,
	wide,
	title,
	onBrand,
	className,
	children,
}: {
	icon: AppIcon;
	label: string;
	/** The full name, when the label is short. */
	title?: string;
	wide?: boolean;
	/** On the plum, like the patient's card above it: white text and icon. */
	onBrand?: boolean;
	className?: string;
	children: React.ReactNode;
}) {
	return (
		<div
			className={cn(
				"grid min-w-0 content-start gap-2 rounded-xl border p-3",
				onBrand ? "bg-brand border-transparent text-white" : "bg-card",
				wide && "col-span-2",
				className,
			)}
		>
			<dt className="flex min-w-0 items-center gap-2">
				<span
					className={cn(
						"flex size-7 shrink-0 items-center justify-center rounded-full",
						onBrand ? "bg-white/15 text-white" : "bg-muted text-muted-foreground",
					)}
				>
					<Icon className="size-3.5" />
				</span>
				<Eyebrow className={cn("truncate", onBrand && "text-white/70")}>
					<span title={title ?? label}>{label}</span>
				</Eyebrow>
			</dt>
			{children}
		</div>
	);
}

/** "37 ans 5 mois 17 jours": the age as the doctor reads it, down to the day. */
function exactAge(birthDate: string | null) {
	if (!birthDate) return null;
	const { years = 0, months = 0, days = 0 } = intervalToDuration({ start: parseISO(birthDate), end: new Date() });
	return { years, months, days };
}

export function Card({
	icon: Icon,
	title,
	aside,
	children,
}: {
	icon: React.ComponentType<{ className?: string }>;
	title: string;
	aside?: React.ReactNode;
	children: React.ReactNode;
}) {
	return (
		<section className={FRAME}>
			<header className={cn(FRAME_HEADER, "justify-start gap-2")}>
				<Icon className="text-muted-foreground size-4" />
				<h2 className="text-sm font-medium">{title}</h2>
				<span className="ms-auto">{aside}</span>
			</header>
			<div className={cn(SHEET, "grid grid-cols-1 gap-3 p-4")}>{children}</div>
		</section>
	);
}
