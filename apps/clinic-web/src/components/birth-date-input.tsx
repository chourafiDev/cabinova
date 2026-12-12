"use client";

import { useTranslations } from "next-intl";
import { useRef, useState } from "react";
import { IconCalendar } from "@/components/icons";
import { cn } from "@/lib/utils";

/** Typed but not a real day (31/02, half filled): the form's check refuses it. */
export const INVALID_DATE = "invalid";

type Parts = { day: string; month: string; year: string };

const partsOf = (value: string): Parts => {
	const m = /^(\d{4})-(\d{2})-(\d{2})$/.exec(value);
	return m ? { year: m[1], month: m[2], day: m[3] } : { day: "", month: "", year: "" };
};

/** "YYYY-MM-DD" for a real day, "" when empty, INVALID_DATE otherwise. */
function valueOf({ day, month, year }: Parts) {
	if (!day && !month && !year) return "";
	if (day.length === 0 || month.length === 0 || year.length !== 4) return INVALID_DATE;
	const d = Number(day);
	const m = Number(month);
	const y = Number(year);
	const date = new Date(Date.UTC(y, m - 1, d));
	if (date.getUTCFullYear() !== y || date.getUTCMonth() !== m - 1 || date.getUTCDate() !== d) return INVALID_DATE;
	return `${year}-${month.padStart(2, "0")}-${day.padStart(2, "0")}`;
}

const SEGMENTS = [
	{ key: "day", length: 2, max: 31 },
	{ key: "month", length: 2, max: 12 },
	{ key: "year", length: 4, max: 9999 },
] as const;

/**
 * A birth date typed, not picked: JJ / MM / AAAA, digits only, each part
 * moving on to the next when full (Backspace goes back). Same value as
 * DatePicker: "YYYY-MM-DD", "" when empty, INVALID_DATE when it isn't a day.
 */
export function BirthDateInput({
	id,
	value,
	onChange,
	onBlur,
	invalid,
	disabled,
	className,
}: {
	id?: string;
	value: string;
	onChange: (value: string) => void;
	onBlur?: () => void;
	invalid?: boolean;
	disabled?: boolean;
	className?: string;
}) {
	const t = useTranslations("common.birthDate");
	const [parts, setParts] = useState<Parts>(() => partsOf(value));
	const refs = useRef<(HTMLInputElement | null)[]>([]);

	// A new value from outside (a reset, another file): shown as it is
	// (adjusted while rendering, React's way, rather than in an effect).
	const [seen, setSeen] = useState(value);
	if (value !== seen) {
		setSeen(value);
		if (value !== INVALID_DATE && value !== valueOf(parts)) setParts(partsOf(value));
	}

	const update = (next: Parts) => {
		setParts(next);
		onChange(valueOf(next));
	};

	return (
		<div
			dir="ltr"
			className={cn(
				"border-input bg-background focus-within:border-ring focus-within:ring-ring/50 flex h-9 w-full items-center gap-1 rounded-md border px-3 text-sm shadow-xs transition-[color,box-shadow] focus-within:ring-3",
				invalid && "border-destructive ring-destructive/20",
				disabled && "pointer-events-none opacity-50",
				className,
			)}
			onBlur={(e) => {
				if (!e.currentTarget.contains(e.relatedTarget)) onBlur?.();
			}}
		>
			<IconCalendar className="text-muted-foreground me-1.5 size-4 shrink-0" />
			{SEGMENTS.map((segment, i) => (
				<span key={segment.key} className="flex items-center gap-1">
					{i > 0 && <span className="text-muted-foreground/60">/</span>}
					<input
						ref={(el) => {
							refs.current[i] = el;
						}}
						id={i === 0 ? id : undefined}
						inputMode="numeric"
						autoComplete={i === 0 ? "bday-day" : i === 1 ? "bday-month" : "bday-year"}
						aria-label={t(segment.key)}
						aria-invalid={invalid}
						disabled={disabled}
						placeholder={t(`${segment.key}Placeholder`)}
						maxLength={segment.length}
						value={parts[segment.key]}
						className={cn(
							"placeholder:text-muted-foreground/60 bg-transparent text-center tabular-nums outline-none",
							segment.length === 4 ? "w-11" : "w-6",
						)}
						onFocus={(e) => e.currentTarget.select()}
						onChange={(e) => {
							const digits = e.target.value.replace(/\D/g, "").slice(0, segment.length);
							update({ ...parts, [segment.key]: digits });
							// Full (or "4" for a day, "2" for a month: no second digit can follow): on to the next part.
							const done =
								digits.length === segment.length ||
								(segment.length === 2 && digits.length === 1 && Number(digits) * 10 > segment.max);
							if (done) refs.current[i + 1]?.focus();
						}}
						onKeyDown={(e) => {
							if (e.key === "Backspace" && !parts[segment.key] && i > 0) {
								e.preventDefault();
								refs.current[i - 1]?.focus();
							}
							if ((e.key === "/" || e.key === "." || e.key === "-") && i < SEGMENTS.length - 1) {
								e.preventDefault();
								refs.current[i + 1]?.focus();
							}
						}}
					/>
				</span>
			))}
		</div>
	);
}
